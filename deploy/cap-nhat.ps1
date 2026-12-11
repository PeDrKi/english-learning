# Đưa bản code mới nhất lên (sau khi đã chạy lan-dau.bat hoặc chuyen-render.bat). Chạy bằng cap-nhat.bat.
. (Join-Path $PSScriptRoot 'common.ps1')
$cfg = Read-Config
if ($cfg.backend -eq 'render') {
  # Render tự build khi repo có commit mới → chỉ cần đẩy code rồi chờ.
  Step 'Đẩy code backend lên repo (Render tự deploy)'
  if (Sync-RenderRepo $cfg.repoUrl) {
    $renderKey = Unprotect-Text $cfg.renderKey
    Start-Sleep -Seconds 15 # chờ Render nhận commit và tạo lần deploy mới
    if (-not (Wait-RenderDeploy $renderKey $cfg.renderServiceId)) { throw 'Backend trên Render deploy lỗi.' }
  }
  Deploy-Web $cfg
  if (-not (Test-Live $cfg)) {
    Write-Host "Có bước chưa ổn. Log backend: https://dashboard.render.com/web/$($cfg.renderServiceId)/logs" -ForegroundColor Red
  }
} else {
  Use-Fly
  Need 'fly' 'Hãy chạy lan-dau.bat trước.'
  Deploy-Api
  Deploy-Web $cfg
  if (-not (Test-Live $cfg)) { Write-Host "Có bước chưa ổn. Xem log backend: fly logs -a $($cfg.flyApp)" -ForegroundColor Red }
}
# Sau deploy: đẩy toàn bộ mã nguồn lên repo public. Lỗi ở đây không ảnh hưởng bản đã deploy.
Step "Đẩy mã nguồn lên $SrcRepoUrl"
try { [void](Sync-SrcRepo) } catch { Write-Host "Chưa đẩy được mã nguồn: $_ (chạy lại dong-bo-src.bat)" -ForegroundColor Yellow }
