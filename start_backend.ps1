$ErrorActionPreference = "Stop"
$projectRoot = $PSScriptRoot
$backendDir  = Join-Path $projectRoot "backend"
$venvPython  = Join-Path $backendDir ".venv\Scripts\python.exe"

if (-not (Test-Path $venvPython)) {
    Write-Host "[LOI] Khong tim thay moi truong ao tai $venvPython" -ForegroundColor Red
    exit 1
}

$portInUse = Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue
if ($portInUse) {
    Write-Host "[CANH BAO] Cong 8000 dang duoc su dung boi PID: $($portInUse.OwningProcess)" -ForegroundColor Yellow
    Write-Host "  Truy cap thu: http://127.0.0.1:8000/api/v1/health/" -ForegroundColor Cyan
    exit 0
}

Write-Host "=========================================================" -ForegroundColor Cyan
Write-Host "  KHOI CHAY BACKEND BADMINTON HUB (http://127.0.0.1:8000)" -ForegroundColor Cyan
Write-Host "  Nhan Ctrl + C de dung may chu." -ForegroundColor Cyan
Write-Host "=========================================================" -ForegroundColor Cyan

Set-Location $backendDir
& $venvPython manage.py check
if ($LASTEXITCODE -ne 0) { exit 1 }
& $venvPython manage.py runserver 127.0.0.1:8000