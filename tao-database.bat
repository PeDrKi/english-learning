@echo off
rem Tao database cho app Tu Vung tren PostgreSQL cai o may (cong 5433).
setlocal
set "PSQL="
for /d %%D in ("C:\Program Files\PostgreSQL\*") do if exist "%%D\bin\psql.exe" set "PSQL=%%D\bin\psql.exe"
if not defined PSQL (
  echo Khong tim thay psql.exe trong C:\Program Files\PostgreSQL. PostgreSQL da cai xong chua?
  pause
  exit /b 1
)
echo Dung: %PSQL%
echo.
echo Nhap mat khau tai khoan postgres (mat khau ban dat luc cai PostgreSQL).
echo Khi go se KHONG hien ky tu nao, cu go roi bam Enter.
echo.
"%PSQL%" -h localhost -p 5433 -U postgres -d postgres -v ON_ERROR_STOP=1 -f "%~dp0tuvung-api\scripts\tao-database.sql"
if errorlevel 1 (
  echo.
  echo That bai. Neu bao "password authentication failed" la sai mat khau, chay lai file nay.
) else (
  echo.
  echo Xong. Thay tuvung_dev va tuvung_test o tren la dung.
)
echo.
echo Tao file .env cho backend va frontend...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tuvung-api\scripts\tao-env.ps1" -Port 5433
pause
