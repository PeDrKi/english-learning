# Hàm dùng chung cho lan-dau.ps1 và cap-nhat.ps1. Chạy được trên Windows PowerShell 5.1 trở lên.
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
$ApiDir = Join-Path $Root 'tuvung-api'
$WebDir = Join-Path $Root 'tuvung-react'
$ConfigFile = Join-Path $PSScriptRoot 'cau-hinh.json'
# Giữ cố định phiên bản chính của wrangler: bản mới đổi cú pháp lệnh thì script không vỡ.
$Wrangler = 'wrangler@4'

function Step([string]$text) {
  Write-Host ''
  Write-Host "== $text" -ForegroundColor Cyan
}

# Chạy 1 lệnh ngoài; lỗi thì dừng hẳn script với thông báo rõ ràng.
function Run([string]$exe, [string[]]$argList) {
  & $exe @argList
  if ($LASTEXITCODE -ne 0) { throw "Lệnh lỗi (mã $LASTEXITCODE): $exe $($argList -join ' ')" }
}

# Chạy 1 lệnh ngoài mà lỗi là chuyện bình thường (VD tên app đã có người dùng): không dừng script,
# trả về mã thoát. Windows PowerShell 5.1 coi chữ in ra stderr là lỗi khi ErrorActionPreference=Stop.
function Try-Run([string]$exe, [string[]]$argList) {
  $old = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try { & $exe @argList | Out-Host } finally { $ErrorActionPreference = $old }
  return $LASTEXITCODE
}

function Need([string]$cmd, [string]$hint) {
  if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) { throw "Chưa có '$cmd'. $hint" }
}

# flyctl cài vào %USERPROFILE%\.fly\bin; cửa sổ đang mở chưa nhận PATH mới nên thêm tay.
function Use-Fly {
  $flyBin = Join-Path $HOME '.fly\bin'
  if ((Test-Path $flyBin) -and ($env:Path -notlike "*$flyBin*")) { $env:Path = "$flyBin;$env:Path" }
}

function Read-Config {
  if (-not (Test-Path $ConfigFile)) { throw "Chưa có $ConfigFile. Hãy chạy lan-dau.bat trước." }
  return Get-Content $ConfigFile -Raw -Encoding UTF8 | ConvertFrom-Json
}

function Save-Config($cfg) {
  $cfg | ConvertTo-Json | Set-Content $ConfigFile -Encoding UTF8
}

function Deploy-Api {
  Step 'Deploy backend lên Fly.io (migration chạy trước, lỗi thì giữ bản cũ)'
  Push-Location $ApiDir
  try { Run 'fly' @('deploy', '--ha=false') } finally { Pop-Location }
}

# ---------------- Render (backend) ----------------
# Code backend được chép sang 1 thư mục RIÊNG ngoài WProject rồi đẩy lên repo private; Render tự
# build mỗi khi repo có commit mới. Thư mục làm việc của bạn không bị `git init`.
$RenderRepoDir = Join-Path $env:LOCALAPPDATA 'TuVung\render-repo'

# Đọc 1 bí mật từ bàn phím (không hiện chữ) → chuỗi thường.
function Read-Secret([string]$prompt) {
  $secure = Read-Host $prompt -AsSecureString
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { return ([Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)).Trim() } finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  }
}

# Khoá API Render lưu trong cau-hinh.json dạng MÃ HOÁ bằng tài khoản Windows của bạn (DPAPI):
# copy file sang máy/tài khoản khác thì không giải mã được.
function Protect-Text([string]$text) { ConvertTo-SecureString $text -AsPlainText -Force | ConvertFrom-SecureString }
function Unprotect-Text([string]$blob) {
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR((ConvertTo-SecureString $blob))
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) } finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  }
}

# Gọi REST API của Render; lỗi thì ném kèm nội dung Render trả về (thường nói rõ thiếu gì).
function Render-Api([string]$key, [string]$method, [string]$path, $body = $null) {
  $params = @{
    Method = $method
    Uri = "https://api.render.com/v1$path"
    Headers = @{ Authorization = "Bearer $key"; Accept = 'application/json' }
    TimeoutSec = 60
  }
  if ($null -ne $body) {
    $params.ContentType = 'application/json; charset=utf-8'
    $params.Body = [Text.Encoding]::UTF8.GetBytes(($body | ConvertTo-Json -Depth 10 -Compress))
  }
  try { return Invoke-RestMethod @params } catch {
    $detail = if ($_.ErrorDetails -and $_.ErrorDetails.Message) { $_.ErrorDetails.Message } else { $_.Exception.Message }
    throw "Render API $method $path lỗi: $detail"
  }
}

# Chép tuvung-api sang thư mục repo (bỏ node_modules, .env) rồi commit + đẩy lên. Trả về $true nếu
# có thay đổi được đẩy lên (Render sẽ tự deploy bản mới).
function Sync-RenderRepo([string]$repoUrl) {
  return Sync-Repo $ApiDir $RenderRepoDir $repoUrl @('node_modules', 'coverage') @('.env') 'Tu Vung' 'deploy@tuvung.local'
}

# ---------------- Repo mã nguồn (public) ----------------
# Toàn bộ WProject (trừ bí mật, node_modules, bản build, sao lưu) được chép sang thư mục riêng cạnh
# WProject rồi đẩy lên repo public. WProject không bị gắn remote; lịch sử commit thật ở lại máy.
$SrcRepoUrl = 'https://github.com/PeDrKi/english-learning'
$SrcRepoDir = Join-Path (Split-Path -Parent $Root) 'english-learning'

function Sync-SrcRepo {
  # .gitignore được chép theo nên git trong thư mục copy vẫn chặn .env, cau-hinh.json... lần nữa.
  $xd = @('node_modules', 'dist', 'coverage', '.wrangler', 'ban-xuat', 'test-results', 'playwright-report', '.runtime')
  $xf = @('.env', '.env.local', '*.log', 'cau-hinh.json')
  # Email noreply: repo public, không để lộ email cá nhân trong commit.
  return Sync-Repo $Root $SrcRepoDir $SrcRepoUrl $xd $xf 'PeDrKi' 'PeDrKi@users.noreply.github.com'
}

# Chép $src sang $dest (bỏ thư mục $xd, file $xf) rồi commit + đẩy lên $repoUrl. Trả về $true nếu có
# thay đổi được đẩy lên.
function Sync-Repo([string]$src, [string]$dest, [string]$repoUrl, [string[]]$xd, [string[]]$xf, [string]$name, [string]$email) {
  Need 'git' 'Cài Git: https://git-scm.com/download/win (hoặc: winget install Git.Git), rồi mở lại cửa sổ này.'
  New-Item -ItemType Directory -Force -Path $dest | Out-Null
  # /MIR: thư mục đích giống hệt nguồn (file đã xoá ở nguồn cũng bị xoá); /XD .git giữ lại lịch sử git.
  & robocopy $src $dest /MIR /XD .git @xd /XF @xf /NFL /NDL /NJH /NJS /NP | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "Chép code sang $dest lỗi (robocopy mã $LASTEXITCODE)" }
  Push-Location $dest
  try {
    if (-not (Test-Path '.git')) {
      Run 'git' @('init', '-q', '-b', 'main') | Out-Host
      Run 'git' @('config', 'user.name', $name) | Out-Host
      Run 'git' @('config', 'user.email', $email) | Out-Host
    }
    $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    $remotes = (& git remote 2>$null) -join ' '
    $ErrorActionPreference = $old
    if ($remotes -match '\borigin\b') { Run 'git' @('remote', 'set-url', 'origin', $repoUrl) | Out-Host }
    else { Run 'git' @('remote', 'add', 'origin', $repoUrl) | Out-Host }
    Run 'git' @('add', '-A') | Out-Host
    $changes = (& git status --porcelain | Out-String).Trim()
    if ($changes) { Run 'git' @('commit', '-q', '-m', "Cập nhật $(Get-Date -Format 'yyyy-MM-dd HH:mm')") | Out-Host }
    # Lần đầu chưa có nhánh trên repo (rev-list lỗi) hoặc còn commit chưa đẩy → đẩy lên.
    $ErrorActionPreference = 'Continue'
    $ahead = (& git rev-list --count '@{u}..HEAD' 2>$null | Out-String).Trim()
    $noUpstream = $LASTEXITCODE -ne 0
    $ErrorActionPreference = $old
    if ($changes -or $noUpstream -or $ahead -ne '0') {
      Write-Host 'Đẩy code lên repo (lần đầu có thể mở trình duyệt để đăng nhập GitHub)...'
      Run 'git' @('push', '-q', '-u', 'origin', 'main') | Out-Host
      return $true
    }
    Write-Host "Code không đổi so với lần trước ($repoUrl)."
    return $false
  } finally { Pop-Location }
}

# Chờ lần deploy mới nhất của service xong (build trên gói free mất vài phút).
function Wait-RenderDeploy([string]$key, [string]$serviceId) {
  Write-Host 'Chờ Render build và chạy bản mới (thường 3–8 phút)...'
  $last = ''
  $deadline = (Get-Date).AddMinutes(25)
  while ((Get-Date) -lt $deadline) {
    Start-Sleep -Seconds 10
    $d = (Render-Api $key 'GET' "/services/$serviceId/deploys?limit=1") | Select-Object -First 1
    $status = $d.deploy.status
    if ($status -ne $last) { Write-Host "  trạng thái: $status"; $last = $status }
    if ($status -eq 'live') { return $true }
    if ($status -in @('build_failed', 'update_failed', 'pre_deploy_failed', 'canceled', 'deactivated')) {
      Write-Host "Deploy lỗi. Xem log: https://dashboard.render.com/web/$serviceId/logs" -ForegroundColor Red
      return $false
    }
  }
  Write-Host 'Quá lâu chưa xong. Xem tiến trình trên https://dashboard.render.com' -ForegroundColor Yellow
  return $false
}

function Deploy-Web($cfg) {
  Step 'Build và đưa frontend lên Cloudflare Pages'
  # Vite đọc .env.production khi build → app gọi đúng địa chỉ backend thật.
  $envLines = @("VITE_API_URL=$($cfg.apiUrl)")
  Set-Content (Join-Path $WebDir '.env.production') $envLines -Encoding ASCII
  Push-Location $WebDir
  try {
    Run 'npm' @('ci')
    Run 'npm' @('run', 'build')
    Run 'npx' @('--yes', $Wrangler, 'pages', 'deploy', 'dist', '--project-name', $cfg.pagesProject, '--branch', 'main', '--commit-dirty=true')
  } finally { Pop-Location }
}

function Test-Live($cfg) {
  Step 'Kiểm tra bản đang chạy'
  $ok = $true
  try {
    $db = Invoke-RestMethod "$($cfg.apiUrl)/health/db" -TimeoutSec 60
    Write-Host "Backend + database: $($db.database)" -ForegroundColor Green
    if ($db.database -ne 'ok') { $ok = $false }
  } catch { Write-Host "Backend chưa trả lời: $_" -ForegroundColor Red; $ok = $false }
  try {
    $web = Invoke-WebRequest $cfg.webUrl -UseBasicParsing -TimeoutSec 60
    Write-Host "Frontend: HTTP $($web.StatusCode)" -ForegroundColor Green
  } catch { Write-Host "Frontend chưa trả lời: $_" -ForegroundColor Red; $ok = $false }
  Write-Host ''
  Write-Host "Mở app: $($cfg.webUrl)" -ForegroundColor Yellow
  return $ok
}
