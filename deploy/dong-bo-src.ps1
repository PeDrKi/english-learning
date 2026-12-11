# Chép toàn bộ mã nguồn WProject sang thư mục english-learning (cạnh WProject) rồi đẩy lên repo public.
# Chạy bằng dong-bo-src.bat. cap-nhat.bat cũng tự gọi bước này sau khi deploy.
. (Join-Path $PSScriptRoot 'common.ps1')
Step "Đẩy mã nguồn lên $SrcRepoUrl"
[void](Sync-SrcRepo)
