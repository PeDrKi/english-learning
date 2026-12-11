# Triển khai LẦN ĐẦU, không cần GitHub: database Neon + backend Fly.io + frontend Cloudflare Pages.
# Chạy bằng lan-dau.bat. Chạy lại an toàn: bước nào đã xong thì bỏ qua hoặc chỉ ghi đè cùng giá trị.
. (Join-Path $PSScriptRoot 'common.ps1')

Need 'node' 'Cài Node.js 22 tại https://nodejs.org rồi mở lại cửa sổ này.'
Need 'npm' 'Cài Node.js 22 tại https://nodejs.org rồi mở lại cửa sổ này.'

Step '1/6 — Công cụ Fly.io (flyctl)'
Use-Fly
if (-not (Get-Command 'fly' -ErrorAction SilentlyContinue)) {
  Write-Host 'Đang cài flyctl từ fly.io...'
  Invoke-RestMethod 'https://fly.io/install.ps1' | Invoke-Expression
  Use-Fly
}
Need 'fly' 'Cài thủ công: https://fly.io/docs/flyctl/install/'
if ((Try-Run 'fly' @('auth', 'whoami')) -ne 0) {
  Write-Host 'Trình duyệt sẽ mở để đăng nhập / đăng ký Fly.io (cần thẻ thanh toán; dùng ít gần như 0 đồng).'
  Run 'fly' @('auth', 'login')
}

Step '2/6 — Tên app backend'
$tomlPath = Join-Path $ApiDir 'fly.toml'
$toml = Get-Content $tomlPath -Raw -Encoding UTF8
$current = [regex]::Match($toml, '(?m)^app = "([^"]+)"').Groups[1].Value
while ($true) {
  $name = Read-Host "Tên app (Enter để dùng '$current'; chỉ chữ thường, số, dấu -)"
  if (-not $name) { $name = $current }
  if ((Try-Run 'fly' @('apps', 'create', $name)) -eq 0) { break }
  $mine = $null
  try { $mine = (& fly apps list --json | ConvertFrom-Json) | Where-Object { $_.Name -eq $name } } catch { }
  if ($mine) { Write-Host "App '$name' đã là của bạn, dùng tiếp."; break }
  Write-Host 'Tên này đã có người dùng, chọn tên khác.' -ForegroundColor Yellow
}
if ($name -ne $current) {
  $toml = $toml -replace '(?m)^app = "[^"]+"', "app = `"$name`""
  [IO.File]::WriteAllText($tomlPath, $toml, (New-Object Text.UTF8Encoding $false))
}
$apiUrl = "https://$name.fly.dev"

Step '3/6 — Database Neon'
Write-Host '1. Vào https://neon.tech, tạo project, vùng AWS Asia Pacific (Singapore).'
Write-Host '2. Ở nút Connect: TẮT "Connection pooling", copy chuỗi kết nối (bắt đầu bằng postgresql://).'
while ($true) {
  $dbUrl = (Read-Host 'Dán chuỗi kết nối Neon').Trim()
  if ($dbUrl -notmatch '^postgres(ql)?://') { Write-Host 'Chuỗi phải bắt đầu bằng postgresql://' -ForegroundColor Yellow; continue }
  if ($dbUrl -match '-pooler') { Write-Host 'Đây là chuỗi qua pooler. Tắt "Connection pooling" rồi copy lại.' -ForegroundColor Yellow; continue }
  break
}

Step '4/6 — Frontend Cloudflare Pages'
$pagesProject = Read-Host "Tên project Pages (Enter để dùng 'tuvung-web')"
if (-not $pagesProject) { $pagesProject = 'tuvung-web' }
# Đã đăng nhập sẵn (VD bằng `npx wrangler@4 login --browser=false` ở trình duyệt khác) thì bỏ qua.
$old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
$who = (& npx --yes $Wrangler whoami 2>&1 | Out-String)
$ErrorActionPreference = $old
if ($who -match 'You are logged in') {
  Write-Host 'Đã đăng nhập Cloudflare.'
} else {
  Write-Host 'Trình duyệt sẽ mở để đăng nhập / đăng ký Cloudflare (miễn phí). Bấm Allow ngay khi trang hiện ra.'
  Write-Host 'Muốn dùng trình duyệt khác: đóng cửa sổ này, chạy  npx wrangler@4 login --browser=false  rồi chạy lại script.'
  Run 'npx' @('--yes', $Wrangler, 'login')
}
[void](Try-Run 'npx' @('--yes', $Wrangler, 'pages', 'project', 'create', $pagesProject, '--production-branch', 'main'))
Write-Host 'Nếu dòng trên báo project đã tồn tại thì không sao, dùng tiếp.'
$webUrl = Read-Host "Địa chỉ frontend (Enter để dùng 'https://$pagesProject.pages.dev'; nếu Cloudflare in ra địa chỉ khác thì dán vào đây)"
if (-not $webUrl) { $webUrl = "https://$pagesProject.pages.dev" }
$webUrl = $webUrl.TrimEnd('/')

$cfg = [pscustomobject]@{ flyApp = $name; apiUrl = $apiUrl; pagesProject = $pagesProject; webUrl = $webUrl }
Save-Config $cfg

Step '5/6 — Biến bí mật của backend (lưu trên Fly, không nằm trong code)'
$jwt = & node -e "process.stdout.write(require('crypto').randomBytes(48).toString('base64url'))"
Push-Location $ApiDir
try {
  Run 'fly' @('secrets', 'set', '--stage', "DATABASE_URL=$dbUrl", "JWT_ACCESS_SECRET=$jwt", "CORS_ORIGINS=$webUrl", "APP_URL=$webUrl")
} finally { Pop-Location }

Step '6/6 — Deploy'
Deploy-Api
Deploy-Web $cfg
if (Test-Live $cfg) {
  Write-Host 'Xong! Lần sau sửa code thì chạy cap-nhat.bat.' -ForegroundColor Green
} else {
  Write-Host "Có bước chưa ổn. Xem log backend bằng lệnh: fly logs -a $name" -ForegroundColor Red
}
