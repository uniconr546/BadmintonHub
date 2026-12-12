$ErrorActionPreference = "Stop"
$projectRoot = $PSScriptRoot
$frontendDir = Join-Path $projectRoot "frontend"

if (-not (Test-Path (Join-Path $frontendDir "node_modules"))) {
    Write-Host "[LOI] Chua cai node_modules. Vui long chay 'npm install' trong thu muc frontend." -ForegroundColor Red
    exit 1
}

$portInUse = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
if ($portInUse) {
    Write-Host "[CANH BAO] Cong 3000 dang duoc su dung boi PID: $($portInUse.OwningProcess)" -ForegroundColor Yellow
    Write-Host "  Truy cap thu: http://localhost:3000" -ForegroundColor Cyan
    exit 0
}

Write-Host "=========================================================" -ForegroundColor Cyan
Write-Host "  KHOI CHAY FRONTEND BADMINTON HUB (http://localhost:3000)" -ForegroundColor Cyan
Write-Host "  Nhan Ctrl + C de dung may chu." -ForegroundColor Cyan
Write-Host "=========================================================" -ForegroundColor Cyan

Set-Location $frontendDir
npm run dev