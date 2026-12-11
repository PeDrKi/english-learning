# Chuyển backend từ Fly.io sang Render (gói MIỄN PHÍ, không cần thẻ). Chạy bằng chuyen-render.bat.
# Làm 1 lần: đẩy code backend lên repo private, tạo service trên Render, gửi email qua Brevo (gói free
# của Render chặn SMTP nên không gửi qua Gmail trực tiếp được), rồi trỏ frontend sang địa chỉ mới.
# Chạy lại an toàn: dùng lại service đã tạo, chỉ cập nhật cấu hình. Các bí mật chỉ gõ ở cửa sổ này.
. "$PSScriptRoot\common.ps1"

Need 'node' 'Cài Node.js 22 tại https://nodejs.org rồi mở lại cửa sổ này.'
Need 'git' 'Cài Git: https://git-scm.com/download/win (hoặc: winget install Git.Git), rồi mở lại cửa sổ này.'
$cfg = Read-Config

Step '1/6 — Repo private trên GitHub'
Write-Host 'Vào https://github.com/new → đặt tên (VD tuvung-api) → chọn PRIVATE → KHÔNG tick "Add a README" → Create.'
Write-Host 'Copy địa chỉ repo, dạng https://github.com/<tên-bạn>/tuvung-api'
$repoUrl = $cfg.repoUrl
if ($repoUrl) {
  $answer = Read-Host "Repo (Enter để dùng $repoUrl)"
  if ($answer) { $repoUrl = $answer.Trim() }
}
while ($true) {
  if (-not $repoUrl) { $repoUrl = (Read-Host 'Địa chỉ repo').Trim() }
  $repoUrl = $repoUrl -replace '\.git$', '' -replace '/+$', ''
  if ($repoUrl -match '^https://github\.com/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$') { break }
  Write-Host 'Chưa đúng dạng https://github.com/<tên-bạn>/<tên-repo>' -ForegroundColor Yellow
  $repoUrl = $null
}
$cfg | Add-Member -NotePropertyName repoUrl -NotePropertyValue $repoUrl -Force
Save-Config $cfg
[void](Sync-RenderRepo $repoUrl)

Step '2/6 — Database: tài khoản app riêng (chỉ đọc/ghi dữ liệu)'
Write-Host 'Vào https://console.neon.tech, mở project, bấm Connect:'
Write-Host '  - Role: neondb_owner (mặc định)   - TẮT "Connection pooling"   - copy chuỗi postgresql://...'
while ($true) {
  $ownerUrl = (Read-Host 'Dán chuỗi kết nối').Trim()
  if ($ownerUrl -notmatch '^postgres(ql)?://') { Write-Host 'Chuỗi phải bắt đầu bằng postgresql://' -ForegroundColor Yellow; continue }
  if ($ownerUrl -match '-pooler') { Write-Host 'Đây là chuỗi qua pooler. Tắt "Connection pooling" rồi copy lại.' -ForegroundColor Yellow; continue }
  if ($ownerUrl -match '://tuvung_app[:@]') { Write-Host 'Đây là tài khoản app, cần chuỗi của neondb_owner.' -ForegroundColor Yellow; continue }
  break
}
Push-Location $ApiDir
try {
  if (-not (Test-Path (Join-Path $ApiDir 'node_modules\pg'))) { Run 'npm' @('ci', '--omit=dev') }
  $env:DATABASE_URL_DIRECT = $ownerUrl
  try {
    # Đặt mật khẩu MỚI cho tuvung_app (mật khẩu cũ nằm trong kho bí mật của Fly, không lấy ra được).
    $out = & node 'src/db/createAppRole.js'
    if ($LASTEXITCODE -ne 0) { throw 'Không tạo được tài khoản app (xem lỗi ở trên).' }
  } finally { Remove-Item Env:DATABASE_URL_DIRECT -ErrorAction SilentlyContinue }
} finally { Pop-Location }
$appUrl = ($out | Where-Object { $_ -like 'APP_DATABASE_URL=*' } | Select-Object -First 1)
if (-not $appUrl) { throw 'Không đọc được chuỗi kết nối của tài khoản app.' }
$appUrl = $appUrl.Substring('APP_DATABASE_URL='.Length)

Step '3/6 — Gửi email qua Brevo (miễn phí 300 thư/ngày)'
Write-Host '1. Đăng ký miễn phí tại https://www.brevo.com'
Write-Host '2. https://app.brevo.com/senders → Add a sender → tên "Từ Vựng", email = Gmail của bạn → nhập mã Brevo gửi về Gmail.'
Write-Host '3. https://app.brevo.com/settings/keys/api → Generate a new API key → copy (bắt đầu bằng xkeysib-).'
$sender = $cfg.mailFrom
while ($true) {
  $prompt = if ($sender) { "Email người gửi đã xác minh trên Brevo (Enter để dùng $sender)" } else { 'Email người gửi đã xác minh trên Brevo' }
  $answer = (Read-Host $prompt).Trim().ToLower()
  if ($answer) { $sender = $answer }
  if ($sender -match '^[^@\s]+@[^@\s]+\.[^@\s]+$') { break }
  Write-Host 'Chưa đúng dạng email.' -ForegroundColor Yellow
  $sender = $null
}
$mailFrom = "Từ Vựng <$sender>"
while ($true) {
  $brevoKey = Read-Secret 'API key Brevo (gõ/dán không hiện ra)'
  if ($brevoKey -notmatch '^xkeysib-') { Write-Host 'API key Brevo bắt đầu bằng xkeysib-' -ForegroundColor Yellow; continue }
  # Brevo vẫn NHẬN thư từ người gửi chưa xác minh (trả 201) rồi mới từ chối giao → phải tự kiểm tra
  # trước, nếu không lần gửi thử trông như thành công mà thư không bao giờ tới.
  try {
    $senders = (Invoke-RestMethod -Uri 'https://api.brevo.com/v3/senders' -TimeoutSec 60 `
        -Headers @{ 'api-key' = $brevoKey; Accept = 'application/json' }).senders
    $found = $senders | Where-Object { $_.email -eq $sender } | Select-Object -First 1
    if (-not $found -or -not $found.active) {
      Write-Host "Người gửi $sender chưa được xác minh trên Brevo." -ForegroundColor Yellow
      Write-Host '  https://app.brevo.com/senders → Add sender (hoặc Verify ở dòng đó) → nhập mã Brevo gửi về hộp thư.' -ForegroundColor Yellow
      Read-Host 'Xác minh xong (trạng thái Verified) thì Enter để kiểm tra lại' | Out-Null
      continue
    }
  } catch {
    Write-Host "Không đọc được danh sách người gửi: $($_.Exception.Message)" -ForegroundColor Yellow
  }
  $mail = @{
    sender = @{ name = 'Từ Vựng'; email = $sender }
    to = @(@{ email = $sender })
    subject = 'Từ Vựng — thử gửi email qua Brevo'
    textContent = 'Nếu bạn đọc được thư này thì app đã gửi email được (xác nhận đăng ký, quên mật khẩu).'
  }
  try {
    Invoke-RestMethod -Method Post -Uri 'https://api.brevo.com/v3/smtp/email' -TimeoutSec 60 `
      -Headers @{ 'api-key' = $brevoKey; Accept = 'application/json' } -ContentType 'application/json; charset=utf-8' `
      -Body ([Text.Encoding]::UTF8.GetBytes(($mail | ConvertTo-Json -Depth 5 -Compress))) | Out-Null
    Write-Host "Đã gửi thử tới $sender — mở hộp thư (cả mục Spam) sẽ thấy." -ForegroundColor Green
    break
  } catch {
    $detail = if ($_.ErrorDetails -and $_.ErrorDetails.Message) { $_.ErrorDetails.Message } else { $_.Exception.Message }
    Write-Host "Brevo từ chối: $detail" -ForegroundColor Red
    if ($detail -match 'IP') {
      Write-Host 'Brevo đang chặn địa chỉ IP lạ. Vào https://app.brevo.com/security/authorised_ips → tắt chặn (Deactivate),' -ForegroundColor Yellow
      Write-Host 'vì máy chủ Render không có IP cố định.' -ForegroundColor Yellow
    } elseif ($detail -match 'sender') {
      Write-Host 'Email người gửi chưa được xác minh trên Brevo (bước 2 ở trên).' -ForegroundColor Yellow
    }
    Read-Host 'Sửa xong thì Enter để thử lại' | Out-Null
  }
}

Step '4/6 — Khoá API Render'
Write-Host '1. Đăng ký https://dashboard.render.com bằng tài khoản GitHub (miễn phí).'
Write-Host '2. Cho Render đọc repo private: New → Web Service → Configure account (GitHub) → chọn repo vừa tạo → Save.'
Write-Host '   (Chỉ cần cấp quyền, KHÔNG cần bấm tạo service — script tạo giúp.)'
Write-Host '3. Account Settings → API Keys → Create API Key → copy (bắt đầu bằng rnd_).'
$renderKey = $null
if ($cfg.renderKey) { try { $renderKey = Unprotect-Text $cfg.renderKey } catch { $renderKey = $null } }
while ($true) {
  if (-not $renderKey) { $renderKey = Read-Secret 'API key Render (gõ/dán không hiện ra)' }
  try {
    $owner = (Render-Api $renderKey 'GET' '/owners?limit=20' | Select-Object -First 1).owner
    if ($owner) { break }
    Write-Host 'Không thấy tài khoản Render nào gắn với khoá này.' -ForegroundColor Yellow
  } catch { Write-Host $_ -ForegroundColor Red }
  $renderKey = $null
}
Write-Host "Tài khoản Render: $($owner.name)"
$cfg | Add-Member -NotePropertyName renderKey -NotePropertyValue (Protect-Text $renderKey) -Force
Save-Config $cfg

Step '5/6 — Tạo / cập nhật service backend trên Render'
$serviceName = 'tuvung-api'
$envVars = [ordered]@{
  NODE_ENV = 'production'
  DATABASE_URL = $appUrl
  DATABASE_URL_DIRECT = $ownerUrl # chỉ migration (lúc khởi động) dùng
  CORS_ORIGINS = $cfg.webUrl
  APP_URL = $cfg.webUrl
  # FE (*.pages.dev) và BE (*.onrender.com) là 2 site khác nhau → cookie đăng nhập phải SameSite=None.
  COOKIE_SAMESITE = 'none'
  MAIL_DRIVER = 'brevo'
  BREVO_API_KEY = $brevoKey
  MAIL_FROM = $mailFrom
  EMAIL_VERIFICATION = 'required'
}
$existing = (Render-Api $renderKey 'GET' "/services?name=$serviceName&ownerId=$($owner.id)&limit=20") |
  Where-Object { $_.service.name -eq $serviceName } | Select-Object -First 1
if ($existing) {
  $service = $existing.service
  Write-Host "Đã có service $serviceName, cập nhật cấu hình..."
  foreach ($k in $envVars.Keys) {
    [void](Render-Api $renderKey 'PUT' "/services/$($service.id)/env-vars/$k" @{ value = $envVars[$k] })
  }
  [void](Render-Api $renderKey 'POST' "/services/$($service.id)/deploys" @{})
} else {
  $vars = @($envVars.Keys | ForEach-Object { @{ key = $_; value = $envVars[$_] } })
  $vars += @{ key = 'JWT_ACCESS_SECRET'; generateValue = $true }
  $body = @{
    type = 'web_service'
    name = $serviceName
    ownerId = $owner.id
    repo = $repoUrl
    branch = 'main'
    autoDeployTrigger = 'commit'
    envVars = $vars
    serviceDetails = @{
      runtime = 'node'
      plan = 'free'
      region = 'singapore'
      healthCheckPath = '/health'
      envSpecificDetails = @{
        buildCommand = 'npm ci --omit=dev'
        # Gói free không có pre-deploy command → migrate ngay lúc khởi động (có khoá, chạy lại an toàn).
        startCommand = 'npm run start:render'
      }
    }
  }
  while ($true) {
    try { $service = (Render-Api $renderKey 'POST' '/services' $body).service; break } catch {
      Write-Host $_ -ForegroundColor Red
      Write-Host 'Thường là Render chưa được cấp quyền đọc repo (bước 4.2 ở trên).' -ForegroundColor Yellow
      Read-Host 'Sửa xong thì Enter để thử lại' | Out-Null
    }
  }
}
$brevoKey = $null; $ownerUrl = $null; $appUrl = $null; $envVars = $null
$cfg | Add-Member -NotePropertyName renderServiceId -NotePropertyValue $service.id -Force
$cfg | Add-Member -NotePropertyName backend -NotePropertyValue 'render' -Force
$cfg | Add-Member -NotePropertyName mailFrom -NotePropertyValue $sender -Force
Save-Config $cfg
if (-not (Wait-RenderDeploy $renderKey $service.id)) { throw 'Backend trên Render chưa chạy được — gửi ảnh log cho Claude.' }
$service = Render-Api $renderKey 'GET' "/services/$($service.id)"
$cfg.apiUrl = $service.serviceDetails.url
Save-Config $cfg
Write-Host "Backend: $($cfg.apiUrl)" -ForegroundColor Green

Step '6/6 — Trỏ frontend sang backend mới'
Deploy-Web $cfg
if (Test-Live $cfg) {
  Write-Host 'Xong. Backend giờ chạy trên Render (miễn phí). Sau 15 phút không ai dùng nó sẽ "ngủ";' -ForegroundColor Green
  Write-Host 'lần mở đầu tiên sau đó chờ khoảng 30–60 giây. Cập nhật code về sau: chạy cap-nhat.bat.' -ForegroundColor Green
} else {
  Write-Host "Có bước chưa ổn. Log backend: https://dashboard.render.com/web/$($cfg.renderServiceId)/logs" -ForegroundColor Red
}
