@echo off
echo ===================================
echo Trading Engine Startup Script
echo ===================================
echo.

echo Checking Docker...
docker --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Docker is not installed!
    echo Please install Docker Desktop from: https://www.docker.com/products/docker-desktop
    pause
    exit /b 1
)

echo Docker found! Starting services...
echo.

echo Step 1: Starting Docker Compose (PostgreSQL + Redis + App)...
docker-compose up -d

echo.
echo Step 2: Waiting for services to be healthy...
timeout /t 10 /nobreak

echo.
echo Step 3: Checking service health...
curl -s http://localhost:3000/healthz

echo.
echo ===================================
echo Trading Engine Started!
echo ===================================
echo.
echo REST API:    http://localhost:3000
echo WebSocket:   ws://localhost:3000/stream
echo Health:      http://localhost:3000/healthz
echo Metrics:     http://localhost:3000/metrics
echo.
echo View logs: docker-compose logs -f trading-engine
echo Stop:      docker-compose down
echo.
pause
