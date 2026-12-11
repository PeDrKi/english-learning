# Bật "Xác nhận email khi đăng ký": app gửi email thật qua Gmail của bạn (SMTP), người đăng ký
# bằng email phải bấm link trong email mới dùng được tài khoản. Chạy lại để đổi Gmail / mật khẩu
# ứng dụng. Mật khẩu chỉ gõ ở cửa sổ này, được gửi thẳng vào kho bí mật của Fly — không lưu vào file.
. "$PSScriptRoot\common.ps1"

Use-Fly
Need 'fly' 'Hãy chạy lan-dau.bat trước.'
$cfg = Read-Config

Step '1/4 — Gmail dùng để gửi'
Write-Host 'Cần 1 tài khoản Gmail đã bật Xác minh 2 bước, và 1 "Mật khẩu ứng dụng" (16 chữ cái) tạo tại:'
Write-Host '  https://myaccount.google.com/apppasswords' -ForegroundColor Yellow
Write-Host 'Xem hướng dẫn mục "Xác nhận email khi đăng ký" trong DEPLOY.md. KHÔNG dùng mật khẩu Gmail thường.'

$smtpOk = $false
while (-not $smtpOk) {
  while ($true) {
    $gmail = (Read-Host 'Địa chỉ Gmail gửi đi (VD tuvung.app@gmail.com)').Trim().ToLower()
    if ($gmail -match '^[a-z0-9._%+-]+@(gmail|googlemail)\.com$') { break }
    Write-Host 'Chưa đúng dạng địa chỉ Gmail.' -ForegroundColor Yellow
  }
  while ($true) {
    $secure = Read-Host 'Mật khẩu ứng dụng (16 chữ cái, gõ không hiện ra)' -AsSecureString
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    try { $appPass = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) } finally {
      [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    }
    $appPass = ($appPass -replace '\s', '')
    if ($appPass -match '^[a-zA-Z]{16}$') { break }
    Write-Host 'Mật khẩu ứng dụng gồm đúng 16 chữ cái (Google hiển thị thành 4 nhóm, có hay không dấu cách đều được).' -ForegroundColor Yellow
  }

  Step '2/4 — Thử gửi 1 email tới chính Gmail đó'
  $smtp = New-Object System.Net.Mail.SmtpClient('smtp.gmail.com', 587)
  $smtp.EnableSsl = $true
  $smtp.Credentials = New-Object System.Net.NetworkCredential($gmail, $appPass)
  $msg = New-Object System.Net.Mail.MailMessage($gmail, $gmail)
  $msg.Subject = 'Từ Vựng — thử gửi email'
  $msg.Body = "Nếu bạn đọc được email này, app Từ Vựng đã gửi được email qua $gmail."
  $msg.SubjectEncoding = [Text.Encoding]::UTF8
  $msg.BodyEncoding = [Text.Encoding]::UTF8
  try {
    $smtp.Send($msg)
    $smtpOk = $true
    Write-Host "Đã gửi thử tới $gmail — mở hộp thư sẽ thấy." -ForegroundColor Green
  } catch {
    $detail = if ($_.Exception.InnerException) { $_.Exception.InnerException.Message } else { $_.Exception.Message }
    Write-Host "Gmail từ chối: $detail" -ForegroundColor Red
    Write-Host 'Thường là sai mật khẩu ứng dụng, hoặc tài khoản chưa bật Xác minh 2 bước.' -ForegroundColor Yellow
    # Một số mạng (công ty, trường học) chặn cổng gửi mail từ máy tính — khi đó bỏ qua bước thử.
    if ((Read-Host 'Enter để nhập lại; gõ B để bỏ qua bước thử và lưu luôn').Trim().ToUpper() -eq 'B') { $smtpOk = $true }
  } finally { $msg.Dispose(); $smtp.Dispose() }
}

Step '3/4 — Lưu cấu hình gửi email vào Fly (bí mật)'
$smtpUrl = 'smtps://' + [Uri]::EscapeDataString($gmail) + ':' + [Uri]::EscapeDataString($appPass) + '@smtp.gmail.com:465'
$secrets = @(
  'MAIL_DRIVER=smtp',
  "SMTP_URL=$smtpUrl",
  "MAIL_FROM=Từ Vựng <$gmail>",
  'EMAIL_VERIFICATION=required'
) -join "`n"
# Đưa qua stdin (fly secrets import) thay vì dòng lệnh: mật khẩu không hiện trong danh sách tiến
# trình. Ghi từng byte UTF-8 vào stdin. BOM: .NET Framework tạo stdin của tiến trình con theo
# [Console]::InputEncoding và ghi ngay "dấu BOM" của encoding đó nếu có (chcp 65001 → UTF-8 có BOM)
# → Fly báo "\ufeffMAIL_DRIVER is not a valid secret name". Tạm đặt UTF-8 không BOM rồi trả lại.
$oldInputEncoding = [Console]::InputEncoding
$flyExe = (Get-Command fly -CommandType Application -ErrorAction Stop | Select-Object -First 1).Source
$psi = New-Object System.Diagnostics.ProcessStartInfo $flyExe
$psi.Arguments = 'secrets import --stage'
$psi.WorkingDirectory = $ApiDir
$psi.UseShellExecute = $false
$psi.RedirectStandardInput = $true
try {
  [Console]::InputEncoding = New-Object System.Text.UTF8Encoding($false)
  $proc = [System.Diagnostics.Process]::Start($psi)
  $bytes = (New-Object System.Text.UTF8Encoding($false)).GetBytes($secrets + "`n")
  $proc.StandardInput.BaseStream.Write($bytes, 0, $bytes.Length)
  $proc.StandardInput.Close()
  $proc.WaitForExit()
  if ($proc.ExitCode -ne 0) { throw "Lệnh lỗi (mã $($proc.ExitCode)): fly secrets import" }
} finally {
  [Console]::InputEncoding = $oldInputEncoding
  $appPass = $null; $smtpUrl = $null; $secrets = $null; $bytes = $null
}
$cfg | Add-Member -NotePropertyName mailFrom -NotePropertyValue $gmail -Force
Save-Config $cfg

Step '4/4 — Deploy lại frontend rồi backend'
# Frontend trước: bản web mới hiểu màn "kiểm tra hộp thư"; backend bật xác nhận sau.
Deploy-Web $cfg
Deploy-Api
if (Test-Live $cfg) {
  Write-Host 'Xong. Thử đăng ký bằng 1 email khác: sẽ nhận email "Xác nhận email đăng ký", bấm link là vào app.' -ForegroundColor Green
  Write-Host 'Muốn tắt: fly secrets set EMAIL_VERIFICATION=off (chạy trong thư mục tuvung-api).'
} else {
  Write-Host "Có bước chưa ổn. Xem log backend: fly logs -a $($cfg.flyApp)" -ForegroundColor Red
}
