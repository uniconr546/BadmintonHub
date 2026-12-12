param(
    [switch]$NoLaunch,
    [switch]$SkipTests
)
$ErrorActionPreference = "Stop"
$projectRoot = $PSScriptRoot
$scriptsDir  = Join-Path $projectRoot "scripts"
$logFile     = Join-Path $projectRoot "logs\setup_badminton_hub.log"

New-Item -ItemType Directory -Path (Join-Path $projectRoot "logs") -Force | Out-Null
Start-Transcript -Path $logFile -Force | Out-Null

function Invoke-StepScript {
    param([string]$ScriptName, [string]$Title)
    $path = Join-Path $scriptsDir $ScriptName
    if (-not (Test-Path $path)) { throw "Khong tim thay script phu: $path" }
    Write-Host "`n>>> $Title ($ScriptName)" -ForegroundColor Cyan
    & powershell -ExecutionPolicy Bypass -File $path
    if ($LASTEXITCODE -ne 0) {
        throw "Buoc '$Title' ($ScriptName) that bai voi ma loi $LASTEXITCODE."
    }
}

try {
    Write-Host "=========================================================" -ForegroundColor Cyan
    Write-Host "  SETUP & KIEM TRA TOAN HE THONG BADMINTON HUB" -ForegroundColor Cyan
    Write-Host "  Thu muc du an: $projectRoot" -ForegroundColor Cyan
    Write-Host "=========================================================" -ForegroundColor Cyan

    # 1. Kiem tra moi truong Backend & SQL Server (READ-ONLY)
    Invoke-StepScript "01_check_env.ps1" "Kiem tra Python, ODBC, SQL Server & 17 bang"

    # 2. Kiem tra moi truong ao & thu vien Backend (neu chua co se tu cai)
    if (-not (Test-Path (Join-Path $projectRoot "backend\.venv\Scripts\python.exe"))) {
        Invoke-StepScript "02_setup_backend_env.ps1" "Khoi tao .venv & cai thu vien Backend"
    } else {
        Write-Host "`n>>> [OK] Moi truong ao Backend (.venv) va .env da san sang." -ForegroundColor Green
    }

    # 3. Chuan hoa du lieu an toan (khung 12:00-13:00, hash tai khoan mau, Carts 1-1)
    Invoke-StepScript "04_prepare_db_data.ps1" "Dong bo an toan du lieu mau (khong xoa DB)"

    # 4. Chay kiem thu Backend API (48 test)
    if (-not $SkipTests) {
        Invoke-StepScript "05_run_backend_tests.ps1" "Kiem thu tu dong toan bo Backend API & SQL Trigger"
    }

    # 5. Kiem tra moi truong Frontend (Node.js, npm)
    Invoke-StepScript "07_check_frontend_env.ps1" "Kiem tra moi truong Frontend (Node.js, npm)"

    # 6. Dam bao node_modules & .env.local da cai dat
    $feDir = Join-Path $projectRoot "frontend"
    if (-not (Test-Path (Join-Path $feDir "node_modules"))) {
        Write-Host "`n>>> Cai dat thu vien Frontend (npm install)..." -ForegroundColor Cyan
        Push-Location $feDir
        npm install --no-audit --no-fund
        if ($LASTEXITCODE -ne 0) { throw "npm install that bai!" }
        Pop-Location
    }

    # 7. Build production & kiem thu tich hop live (Frontend <-> Backend <-> SQL Server)
    if (-not $SkipTests) {
        Invoke-StepScript "12_verify_full_integration.ps1" "Build Production & Kiem thu tich hop toan he thong"
    }

    Write-Host "`n=========================================================" -ForegroundColor Green
    Write-Host "  TOAN BO HE THONG BADMINTON HUB DA SAN SANG!" -ForegroundColor Green
    Write-Host "=========================================================" -ForegroundColor Green

    if (-not $NoLaunch) {
        & powershell -ExecutionPolicy Bypass -File (Join-Path $projectRoot "start_all.ps1")
    }
}
catch {
    Write-Host "`n[LOI SETUP] $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
finally {
    Stop-Transcript | Out-Null
}