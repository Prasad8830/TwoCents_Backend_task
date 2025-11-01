# Quick Start Guide

## Local Setup (Windows)

### 1. Install Dependencies

Make sure you have installed:
- Node.js 18+ from https://nodejs.org
- Docker Desktop from https://www.docker.com/products/docker-desktop

### 2. Setup Project

```powershell
# Navigate to the Backend directory
cd Backend

# Install Node.js dependencies
npm install

# Copy environment variables
copy .env.example .env
```

### 3. Start Services with Docker

```powershell
# Start PostgreSQL and Redis containers
docker-compose up -d postgres redis

# Wait a few seconds for services to be ready
timeout /t 10

# Run database migrations
npm run migrate

# Start the application
npm start
```

### 4. Test the API

Open a new PowerShell window:

```powershell
# Check health
curl http://localhost:3000/healthz

# Create a buy order
curl -X POST http://localhost:3000/orders `
  -H "Content-Type: application/json" `
  -d '{\"client_id\":\"client-A\",\"instrument\":\"BTC-USD\",\"side\":\"buy\",\"type\":\"limit\",\"price\":70000,\"quantity\":1}'

# Check orderbook
curl http://localhost:3000/orderbook?instrument=BTC-USD
```

### 5. Run Tests

```powershell
# Run unit tests
npm test

# Generate test orders
npm run fixtures

# Run load test
node load-test/simple-load-test.js
```

## Using Docker Compose (Easiest)

```powershell
# Start everything
docker-compose up --build

# In another terminal, test
curl http://localhost:3000/healthz
```

## WebSocket Testing

Create a file `test-ws.js`:

```javascript
const WebSocket = require('ws');

const ws = new WebSocket('ws://localhost:3000/stream');

ws.on('open', () => {
  console.log('Connected to WebSocket');
  ws.send(JSON.stringify({ type: 'subscribe', data: { channels: ['trades', 'orderbook'] } }));
});

ws.on('message', (data) => {
  console.log('Received:', JSON.parse(data));
});
```

Run: `node test-ws.js`

## Common Issues

### Database Connection Error
- Make sure PostgreSQL container is running: `docker-compose ps`
- Check logs: `docker-compose logs postgres`

### Port Already in Use
- Change PORT in .env file
- Or stop the conflicting service

### Permission Denied
- Run PowerShell as Administrator
- Or use WSL2 for better Docker experience

## Next Steps

1. Import `postman_collection.json` into Postman
2. Review the API documentation in README.md
3. Check Prometheus metrics at http://localhost:3000/metrics
4. View logs in the `logs/` directory
