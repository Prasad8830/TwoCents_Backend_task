import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

// Custom metrics
const errorRate = new Rate('errors');
const orderLatency = new Trend('order_latency');

// Test configuration
export const options = {
  stages: [
    { duration: '30s', target: 50 },   // Ramp up to 50 VUs
    { duration: '1m', target: 100 },   // Ramp up to 100 VUs
    { duration: '2m', target: 200 },   // Sustained load at 200 VUs
    { duration: '30s', target: 0 },    // Ramp down
  ],
  thresholds: {
    'http_req_duration': ['p(95)<100', 'p(99)<200'], // 95% < 100ms, 99% < 200ms
    'errors': ['rate<0.1'], // Error rate < 10%
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

// Sample client IDs
const clients = Array.from({ length: 100 }, (_, i) => `client-${i}`);

// Generate random order
function generateOrder() {
  const side = Math.random() > 0.5 ? 'buy' : 'sell';
  const type = Math.random() > 0.3 ? 'limit' : 'market';
  const price = type === 'limit' ? 70000 + (Math.random() - 0.5) * 5000 : undefined;
  const quantity = Math.random() * 2;
  const clientId = clients[Math.floor(Math.random() * clients.length)];

  return {
    client_id: clientId,
    instrument: 'BTC-USD',
    side,
    type,
    price: price ? Number(price.toFixed(2)) : undefined,
    quantity: Number(quantity.toFixed(8)),
    idempotency_key: `${clientId}-${Date.now()}-${Math.random()}`,
  };
}

export default function () {
  // Create order
  const order = generateOrder();
  const startTime = Date.now();
  
  const createResponse = http.post(
    `${BASE_URL}/orders`,
    JSON.stringify(order),
    {
      headers: { 'Content-Type': 'application/json' },
    }
  );

  const latency = Date.now() - startTime;
  orderLatency.add(latency);

  const success = check(createResponse, {
    'order created': (r) => r.status === 201,
    'response has order_id': (r) => {
      try {
        const body = JSON.parse(r.body);
        return body.data && body.data.order_id;
      } catch {
        return false;
      }
    },
  });

  errorRate.add(!success);

  // 10% chance to query orderbook
  if (Math.random() < 0.1) {
    http.get(`${BASE_URL}/orderbook?instrument=BTC-USD&levels=10`);
  }

  // 5% chance to query trades
  if (Math.random() < 0.05) {
    http.get(`${BASE_URL}/trades?limit=20`);
  }

  sleep(0.1); // Small delay between iterations
}

// Test lifecycle hooks
export function setup() {
  console.log('Starting load test...');
  console.log(`Target: ${BASE_URL}`);
}

export function teardown(data) {
  console.log('Load test completed');
}
