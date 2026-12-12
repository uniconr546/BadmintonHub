$ErrorActionPreference = "Stop"
$projectRoot = $PSScriptRoot
$beScript = Join-Path $projectRoot "start_backend.ps1"
$feScript = Join-Path $projectRoot "start_frontend.ps1"

Write-Host "=========================================================" -ForegroundColor Cyan
Write-Host "  KHOI CHAY TOAN BO HE THONG BADMINTON HUB" -ForegroundColor Cyan
Write-Host "=========================================================" -ForegroundColor Cyan

if (-not (Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue)) {
    Write-Host "[1/2] Mo cua so Backend Django (http://127.0.0.1:8000)..." -ForegroundColor Yellow
    Start-Process powershell -ArgumentList "-NoExit", "-ExecutionPolicy", "Bypass", "-File", "`"$beScript`""
} else {
    Write-Host "[1/2] Backend da chay san tai cong 8000." -ForegroundColor Green
}

$beReady = $false
for ($i = 1; $i -le 15; $i++) {
    Start-Sleep -Seconds 1
    try {
        $h = Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/v1/health/" -Method GET -TimeoutSec 2
        if ($h.success -eq $true) { $beReady = $true; break }
    } catch { }
}
if ($beReady) {
    Write-Host "  [OK] Backend API san sang (DB=$($h.data.database), Tables=$($h.data.table_count))." -ForegroundColor Green
} else {
    Write-Host "  [CANH BAO] Backend dang khoi dong cham, vui long kiem tra cua so Backend." -ForegroundColor Yellow
}

if (-not (Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue)) {
    Write-Host "[2/2] Mo cua so Frontend Next.js (http://localhost:3000)..." -ForegroundColor Yellow
    Start-Process powershell -ArgumentList "-NoExit", "-ExecutionPolicy", "Bypass", "-File", "`"$feScript`""
} else {
    Write-Host "[2/2] Frontend da chay san tai cong 3000." -ForegroundColor Green
}

Write-Host "`n=========================================================" -ForegroundColor Green
Write-Host "  DIA CHI TRUY CAP HE THONG BADMINTON HUB:" -ForegroundColor Green
Write-Host "  - Trang khach hang : http://localhost:3000" -ForegroundColor White
Write-Host "  - Admin Dashboard  : http://localhost:3000/admin" -ForegroundColor White
Write-Host "  - Backend API      : http://127.0.0.1:8000/api/v1/health/" -ForegroundColor White
Write-Host "  Tai khoan mau:" -ForegroundColor Cyan
Write-Host "    Admin    : admin@badmintonhub.vn / Admin@123" -ForegroundColor White
Write-Host "    Staff    : staff@badmintonhub.vn / Staff@123" -ForegroundColor White
Write-Host "    Customer : nguyenvana@gmail.com  / User@123" -ForegroundColor White
Write-Host "=========================================================" -ForegroundColor Green