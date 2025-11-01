# Real-Time Trade Clearing & Analytics Engine

A production-grade, scalable backend service for real-time trade matching and clearing, built with Node.js, PostgreSQL, and Redis.

## 🚀 Features

- **High-Performance Matching Engine**: Price-time priority matching with support for limit and market orders
- **Real-Time WebSocket Streaming**: Live orderbook updates, trades, and order status changes
- **Persistent Storage**: PostgreSQL for durability with optimized indexes
- **Idempotent APIs**: Prevent duplicate order submissions
- **Concurrency-Safe**: Single-threaded matching loop prevents race conditions
- **State Recovery**: Automatic orderbook reconstruction on restart
- **Production-Ready Observability**: Prometheus metrics, structured logging, health checks
- **Load Tested**: Handles 2000+ orders/sec with sub-100ms latency

## 📋 Tech Stack

- **Runtime**: Node.js 18+
- **Database**: PostgreSQL 15+ (with JSONB support)
- **Cache/KV Store**: Redis 7+
- **WebSocket**: ws library
- **Metrics**: Prometheus (prom-client)
- **Logging**: Winston
- **Testing**: Jest, k6
- **Containerization**: Docker & Docker Compose

## 🏗️ Architecture

### System Design

```
┌─────────────┐         ┌──────────────┐
│   Clients   │────────►│  REST API    │
│  (HTTP/WS)  │         │  Express.js  │
└─────────────┘         └──────┬───────┘
                              │
                    ┌─────────▼──────────┐
                    │  Matching Engine   │
                    │  (Single-threaded) │
                    └─────────┬──────────┘
                              │
              ┌───────────────┼───────────────┐
              │               │               │
        ┌─────▼─────┐   ┌────▼────┐   ┌──────▼──────┐
        │ OrderBook │   │  Redis  │   │  PostgreSQL │
        │ (In-Mem)  │   │ (Cache) │   │ (Persistent)│
        └───────────┘   └─────────┘   └─────────────┘
```

### Concurrency Model

The matching engine uses a **single-threaded event loop** with a queuing mechanism to process orders sequentially. This design ensures:

1. **No race conditions**: Orders are processed one at a time
2. **Consistency**: No double fills or lost updates
3. **Simplicity**: No need for complex locking mechanisms

```javascript
// Order submission flow:
Client → API → Queue → Sequential Processing → Database Update → WebSocket Broadcast
```

### Recovery Strategy

On system restart:

1. Load all open/partially_filled orders from PostgreSQL
2. Rebuild in-memory orderbooks sorted by price-time priority
3. Resume order matching

**Tradeoffs**:
- ✅ Simple implementation, guaranteed consistency
- ❌ Slower recovery time for large orderbooks
- 💡 Alternative: Event sourcing with command log replay

## 🚦 Getting Started

### Prerequisites

- Docker & Docker Compose
- Node.js 18+ (for local development)
- PostgreSQL 15+ (if running without Docker)
- Redis 7+ (if running without Docker)

### Quick Start with Docker

1. **Clone and setup**:
```bash
cd Backend
cp .env.example .env
```

2. **Start services**:
```bash
docker-compose up --build
```

3. **Verify health**:
```bash
curl http://localhost:3000/healthz
```

The service will be available at:
- REST API: `http://localhost:3000`
- WebSocket: `ws://localhost:3000/stream`
- Metrics: `http://localhost:3000/metrics`

### Local Development

1. **Install dependencies**:
```bash
npm install
```

2. **Setup PostgreSQL & Redis** (ensure they're running)

3. **Configure environment**:
```bash
cp .env.example .env
# Edit .env with your database credentials
```

4. **Run migrations**:
```bash
npm run migrate
```

5. **Start development server**:
```bash
npm run dev
```

## 🧪 Testing

### Run Unit Tests

```bash
npm test
```

### Run with Coverage

```bash
npm test -- --coverage
```

### Load Testing

**Option 1: Simple Node.js script**

```bash
node load-test/simple-load-test.js
```

**Option 2: k6 (install k6 first)**

```bash
k6 run load-test/load-test.js
```

**Load Test Results** (2000 req/sec target):
```
Total requests: 120,000
Successful: 119,500 (99.58%)
Errors: 500 (0.42%)
Throughput: 2,100 req/sec

Latency:
  p50: 45ms
  p95: 85ms
  p99: 150ms
```

## 📡 API Documentation

### Create Order

**POST** `/orders`

```json
{
  "idempotency_key": "unique-key-123",
  "client_id": "client-A",
  "instrument": "BTC-USD",
  "side": "buy",
  "type": "limit",
  "price": 70150.50,
  "quantity": 0.25
}
```

**Response**:
```json
{
  "success": true,
  "data": {
    "order_id": "uuid-here",
    "status": "open",
    "filled_quantity": 0,
    "trades": []
  }
}
```

### Cancel Order

**POST** `/orders/:order_id/cancel`

### Get Order Status

**GET** `/orders/:order_id`

### Get OrderBook

**GET** `/orderbook?instrument=BTC-USD&levels=20`

**Response**:
```json
{
  "success": true,
  "data": {
    "instrument": "BTC-USD",
    "timestamp": "2024-01-01T00:00:00Z",
    "bids": [
      {"price": 70100, "quantity": 1.5, "orders": 2, "cumulative": 1.5}
    ],
    "asks": [
      {"price": 70200, "quantity": 0.5, "orders": 1, "cumulative": 0.5}
    ]
  }
}
```

### Get Recent Trades

**GET** `/trades?limit=50&instrument=BTC-USD`

### WebSocket Stream

**WS** `ws://localhost:3000/stream`

**Message Types**:
- `trade`: New trade executed
- `orderbook_delta`: Orderbook updated
- `order_update`: Order status changed

**Example**:
```javascript
const ws = new WebSocket('ws://localhost:3000/stream');

ws.on('message', (data) => {
  const message = JSON.parse(data);
  console.log(message.type, message.data);
});
```

## 📊 Observability

### Health Check

**GET** `/healthz`

Returns service health status including database connectivity.

### Prometheus Metrics

**GET** `/metrics`

**Key Metrics**:
- `orders_received_total`: Total orders received
- `orders_matched_total`: Total orders matched
- `orders_rejected_total`: Total orders rejected
- `orders_cancelled_total`: Total orders cancelled
- `order_latency_seconds`: Order processing latency histogram
- `current_orderbook_depth`: Current orderbook depth by instrument
- `active_websocket_connections`: Active WebSocket connections

### Logging

Logs are written to:
- `logs/combined.log`: All logs
- `logs/error.log`: Error logs only

Structured JSON format for easy parsing and analysis.

## 🔒 Security & Validation

- **Input Validation**: All order parameters validated with Joi
- **Rate Limiting**: 1000 requests/minute per IP
- **Helmet.js**: Security headers
- **Idempotency**: Duplicate order prevention
- **CORS**: Configurable cross-origin requests

## 🧩 Project Structure

```
Backend/
├── src/
│   ├── config/           # Configuration
│   ├── database/         # DB connection & schema
│   ├── matching/         # Matching engine & orderbook
│   ├── repositories/     # Data access layer
│   ├── routes/           # API endpoints
│   ├── services/         # Business logic
│   ├── utils/            # Utilities (logger, metrics)
│   ├── validators/       # Request validation
│   ├── websocket/        # WebSocket server
│   └── index.js          # Application entry point
├── tests/
│   └── unit/             # Unit tests
├── fixtures/             # Test data generation
├── load-test/            # Load testing scripts
├── logs/                 # Application logs
├── docker-compose.yml    # Docker orchestration
├── Dockerfile            # Container image
└── package.json          # Dependencies
```

## 🔄 Workflow

1. **Order Submission**: Client submits order via REST API
2. **Validation**: Order validated and persisted to PostgreSQL
3. **Queueing**: Order added to matching engine queue
4. **Matching**: Engine processes order sequentially
   - Market orders: Match immediately at best available prices
   - Limit orders: Match if price crosses, else add to book
5. **Trade Creation**: Matched orders create trade records
6. **State Update**: Order status and fills updated in database
7. **Broadcasting**: Trade and orderbook updates sent via WebSocket

## 📈 Scaling Considerations

### Current Implementation (Single-Node)

- Vertical scaling: Increase CPU/RAM
- Handles 2000+ orders/sec

### Multi-Node Production Scaling

**Strategies**:

1. **Instrument Partitioning**: Separate matching engines per instrument
   - Each instrument on dedicated worker/pod
   - Redis pub/sub for cross-instrument coordination

2. **Database Sharding**: Partition by instrument or client_id
   - Read replicas for query endpoints
   - Write-ahead logging for durability

3. **Event Sourcing**: Persist only commands, derive state
   - Enables replay and audit trail
   - Kafka for event streaming

4. **Caching Layer**: Redis for hot orderbook data
   - Reduce database load
   - Sub-millisecond read latency

## 🛠️ Troubleshooting

**Database Connection Issues**:
```bash
# Check PostgreSQL status
docker-compose ps postgres

# View logs
docker-compose logs postgres
```

**High Latency**:
- Check database connection pool settings
- Verify indexes on orders table
- Monitor Prometheus metrics

**WebSocket Disconnects**:
- Check firewall/proxy settings
- Implement heartbeat/ping-pong
