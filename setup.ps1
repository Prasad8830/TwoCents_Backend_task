# Setup Script for Windows (PowerShell)
# Run this script to set up the project for the first time

Write-Host "=== Trading Engine Setup ===" -ForegroundColor Green

# Check if Node.js is installed
Write-Host "`nChecking Node.js installation..." -ForegroundColor Yellow
try {
    $nodeVersion = node --version
    Write-Host "✓ Node.js version: $nodeVersion" -ForegroundColor Green
} catch {
    Write-Host "✗ Node.js is not installed. Please install from https://nodejs.org" -ForegroundColor Red
    exit 1
}

# Check if Docker is installed
Write-Host "`nChecking Docker installation..." -ForegroundColor Yellow
try {
    $dockerVersion = docker --version
    Write-Host "✓ Docker version: $dockerVersion" -ForegroundColor Green
} catch {
    Write-Host "⚠ Docker is not installed. You'll need Docker for containerized deployment." -ForegroundColor Yellow
    Write-Host "  Download from: https://www.docker.com/products/docker-desktop" -ForegroundColor Yellow
}

# Install dependencies
Write-Host "`nInstalling Node.js dependencies..." -ForegroundColor Yellow
npm install
if ($LASTEXITCODE -eq 0) {
    Write-Host "✓ Dependencies installed successfully" -ForegroundColor Green
} else {
    Write-Host "✗ Failed to install dependencies" -ForegroundColor Red
    exit 1
}

# Copy environment file
Write-Host "`nSetting up environment variables..." -ForegroundColor Yellow
if (!(Test-Path ".env")) {
    Copy-Item ".env.example" ".env"
    Write-Host "✓ Created .env file from .env.example" -ForegroundColor Green
} else {
    Write-Host "⚠ .env file already exists, skipping..." -ForegroundColor Yellow
}

# Create logs directory
Write-Host "`nCreating logs directory..." -ForegroundColor Yellow
if (!(Test-Path "logs")) {
    New-Item -ItemType Directory -Path "logs" | Out-Null
    Write-Host "✓ Created logs directory" -ForegroundColor Green
} else {
    Write-Host "⚠ logs directory already exists" -ForegroundColor Yellow
}

Write-Host "`n=== Setup Complete! ===" -ForegroundColor Green
Write-Host "`nNext steps:" -ForegroundColor Cyan
Write-Host "1. Start services with Docker:" -ForegroundColor White
Write-Host "   docker-compose up --build" -ForegroundColor Gray
Write-Host "`n2. Or start locally:" -ForegroundColor White
Write-Host "   npm run migrate   # Run database migrations" -ForegroundColor Gray
Write-Host "   npm start         # Start the application" -ForegroundColor Gray
Write-Host "`n3. Test the API:" -ForegroundColor White
Write-Host "   curl http://localhost:3000/healthz" -ForegroundColor Gray
Write-Host "`n4. Run tests:" -ForegroundColor White
Write-Host "   npm test" -ForegroundColor Gray
Write-Host "`nFor more details, see README.md and QUICKSTART.md" -ForegroundColor Cyan
