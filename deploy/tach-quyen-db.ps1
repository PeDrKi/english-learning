# Tách quyền database: app chạy bằng tài khoản DB riêng chỉ đọc/ghi dữ liệu; tài khoản chủ
# (tạo/xoá bảng) chỉ dùng cho migration lúc deploy. Chạy 1 lần; chạy lại = đổi mật khẩu tài khoản app.
. "$PSScriptRoot\common.ps1"

Use-Fly
Need 'fly' 'Hãy chạy lan-dau.bat trước.'
Need 'node' 'Cài Node.js LTS từ https://nodejs.org rồi mở lại cửa sổ này.'
$cfg = Read-Config

Step '1/4 — Chuỗi kết nối của tài khoản CHỦ database'
Write-Host 'Vào https://console.neon.tech, mở project, bấm Connect:'
Write-Host '  - Role: chọn neondb_owner (tài khoản chủ, mặc định)'
Write-Host '  - TẮT "Connection pooling", copy chuỗi (bắt đầu bằng postgresql://)'
while ($true) {
  $ownerUrl = (Read-Host 'Dán chuỗi kết nối').Trim()
  if ($ownerUrl -notmatch '^postgres(ql)?://') { Write-Host 'Chuỗi phải bắt đầu bằng postgresql://' -ForegroundColor Yellow; continue }
  if ($ownerUrl -match '-pooler') { Write-Host 'Đây là chuỗi qua pooler. Tắt "Connection pooling" rồi copy lại.' -ForegroundColor Yellow; continue }
  if ($ownerUrl -match '://tuvung_app[:@]') { Write-Host 'Đây là tài khoản app, cần chuỗi của neondb_owner.' -ForegroundColor Yellow; continue }
  break
}

Step '2/4 — Tạo tài khoản app (tuvung_app) trên database'
Push-Location $ApiDir
try {
  if (-not (Test-Path (Join-Path $ApiDir 'node_modules\pg'))) { Run 'npm' @('ci', '--omit=dev') }
  $env:DATABASE_URL_DIRECT = $ownerUrl
  try {
    # stdout chỉ có 1 dòng APP_DATABASE_URL=...; thông báo khác in ra stderr nên vẫn hiện trên màn hình.
    $out = & node 'src/db/createAppRole.js'
    if ($LASTEXITCODE -ne 0) { throw 'Không tạo được tài khoản app (xem lỗi ở trên).' }
  } finally { Remove-Item Env:DATABASE_URL_DIRECT -ErrorAction SilentlyContinue }
} finally { Pop-Location }
$appUrl = ($out | Where-Object { $_ -like 'APP_DATABASE_URL=*' } | Select-Object -First 1)
if (-not $appUrl) { throw 'Không đọc được chuỗi kết nối của tài khoản app.' }
$appUrl = $appUrl.Substring('APP_DATABASE_URL='.Length)

Step '3/4 — Lưu lên Fly: app dùng tài khoản mới, migration dùng tài khoản chủ'
Push-Location $ApiDir
try {
  Run 'fly' @('secrets', 'set', '--stage', "DATABASE_URL=$appUrl", "DATABASE_URL_DIRECT=$ownerUrl")
} finally { Pop-Location }

Step '4/4 — Deploy lại backend để dùng tài khoản mới'
Deploy-Api
if (Test-Live $cfg) {
  Write-Host ''
  Write-Host 'Xong: app giờ chỉ đọc/ghi được dữ liệu, không tạo/xoá bảng được.' -ForegroundColor Green
} else {
  Write-Host ''
  Write-Host 'Có lỗi. Muốn quay lại như cũ: trong thư mục tuvung-api chạy' -ForegroundColor Red
  Write-Host '  fly secrets set DATABASE_URL=<chuỗi neondb_owner>' -ForegroundColor Red
}
