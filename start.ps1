# Trading Engine Startup Script (PowerShell)

Write-Host "===================================" -ForegroundColor Green
Write-Host "Trading Engine Startup Script" -ForegroundColor Green
Write-Host "===================================" -ForegroundColor Green
Write-Host ""

# Check Docker
Write-Host "Checking Docker..." -ForegroundColor Yellow
try {
    $dockerVersion = docker --version
    Write-Host "✓ Docker found: $dockerVersion" -ForegroundColor Green
} catch {
    Write-Host "✗ ERROR: Docker is not installed or not running!" -ForegroundColor Red
    Write-Host "Please install Docker Desktop from: https://www.docker.com/products/docker-desktop" -ForegroundColor Yellow
    Write-Host "Or start Docker Desktop if already installed." -ForegroundColor Yellow
    exit 1
}

Write-Host ""
Write-Host "Step 1: Starting Docker Compose (PostgreSQL + Redis + App)..." -ForegroundColor Cyan
docker-compose up -d

if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Host "✗ Failed to start Docker services!" -ForegroundColor Red
    Write-Host "Make sure Docker Desktop is running." -ForegroundColor Yellow
    Write-Host "You can start it from the Windows Start menu." -ForegroundColor Yellow
    exit 1
}

Write-Host ""
Write-Host "Step 2: Waiting for services to be healthy (15 seconds)..." -ForegroundColor Cyan
Start-Sleep -Seconds 15

Write-Host ""
Write-Host "Step 3: Checking service health..." -ForegroundColor Cyan
try {
    $response = Invoke-WebRequest -Uri http://localhost:3000/healthz -UseBasicParsing -TimeoutSec 5
    Write-Host "✓ Service is healthy!" -ForegroundColor Green
} catch {
    Write-Host "⚠ Service might still be starting up..." -ForegroundColor Yellow
    Write-Host "Try accessing http://localhost:3000/healthz in a moment" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "===================================" -ForegroundColor Green
Write-Host "Trading Engine Started!" -ForegroundColor Green
Write-Host "===================================" -ForegroundColor Green
Write-Host ""
Write-Host "📡 Endpoints:" -ForegroundColor Cyan
Write-Host "   REST API:    http://localhost:3000" -ForegroundColor White
Write-Host "   WebSocket:   ws://localhost:3000/stream" -ForegroundColor White
Write-Host "   Health:      http://localhost:3000/healthz" -ForegroundColor White
Write-Host "   Metrics:     http://localhost:3000/metrics" -ForegroundColor White
Write-Host ""
Write-Host "📋 Useful Commands:" -ForegroundColor Cyan
Write-Host "   View logs:   docker-compose logs -f trading-engine" -ForegroundColor Gray
Write-Host "   View all:    docker-compose logs -f" -ForegroundColor Gray
Write-Host "   Stop all:    docker-compose down" -ForegroundColor Gray
Write-Host "   Restart:     docker-compose restart trading-engine" -ForegroundColor Gray
Write-Host ""
Write-Host "🧪 Test the API:" -ForegroundColor Cyan
Write-Host '   curl http://localhost:3000/healthz' -ForegroundColor Gray
Write-Host ""
