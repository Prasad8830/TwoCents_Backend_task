# API Testing Examples (curl)

## Health Check

curl http://localhost:3000/healthz

## Prometheus Metrics

curl http://localhost:3000/metrics

## Create Limit Buy Order

curl -X POST http://localhost:3000/orders \
  -H "Content-Type: application/json" \
  -d '{
    "idempotency_key": "test-buy-1",
    "client_id": "client-A",
    "instrument": "BTC-USD",
    "side": "buy",
    "type": "limit",
    "price": 70000,
    "quantity": 1.5
  }'

## Create Limit Sell Order

curl -X POST http://localhost:3000/orders \
  -H "Content-Type: application/json" \
  -d '{
    "idempotency_key": "test-sell-1",
    "client_id": "client-B",
    "instrument": "BTC-USD",
    "side": "sell",
    "type": "limit",
    "price": 70200,
    "quantity": 1.0
  }'

## Create Market Order

curl -X POST http://localhost:3000/orders \
  -H "Content-Type: application/json" \
  -d '{
    "idempotency_key": "test-market-1",
    "client_id": "client-C",
    "instrument": "BTC-USD",
    "side": "buy",
    "type": "market",
    "quantity": 0.5
  }'

## Get Order by ID

# Replace {ORDER_ID} with actual order ID from create response
curl http://localhost:3000/orders/{ORDER_ID}

## Cancel Order

# Replace {ORDER_ID} with actual order ID
curl -X POST http://localhost:3000/orders/{ORDER_ID}/cancel

## Get OrderBook

curl "http://localhost:3000/orderbook?instrument=BTC-USD&levels=20"

## Get Recent Trades

curl "http://localhost:3000/trades?limit=50"

## Get Trades for Specific Instrument

curl "http://localhost:3000/trades?instrument=BTC-USD&limit=20"

## Test Idempotency (duplicate request)

# This should return the same order as the first buy request
curl -X POST http://localhost:3000/orders \
  -H "Content-Type: application/json" \
  -d '{
    "idempotency_key": "test-buy-1",
    "client_id": "client-A",
    "instrument": "BTC-USD",
    "side": "buy",
    "type": "limit",
    "price": 70000,
    "quantity": 1.5
  }'

## Scenario: Create Crossing Orders (should match)

# Step 1: Create sell order at 70100
curl -X POST http://localhost:3000/orders \
  -H "Content-Type: application/json" \
  -d '{
    "client_id": "seller-1",
    "instrument": "BTC-USD",
    "side": "sell",
    "type": "limit",
    "price": 70100,
    "quantity": 2.0
  }'

# Step 2: Create buy order at 70200 (crosses with sell)
curl -X POST http://localhost:3000/orders \
  -H "Content-Type: application/json" \
  -d '{
    "client_id": "buyer-1",
    "instrument": "BTC-USD",
    "side": "buy",
    "type": "limit",
    "price": 70200,
    "quantity": 1.5
  }'

# Step 3: Check trades
curl "http://localhost:3000/trades?limit=10"

# Step 4: Check orderbook (should show remaining 0.5 on sell side)
curl "http://localhost:3000/orderbook?instrument=BTC-USD"
