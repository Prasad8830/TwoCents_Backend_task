const http = require('http');
const { performance } = require('perf_hooks');

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const CONCURRENT_REQUESTS = parseInt(process.env.CONCURRENT_REQUESTS, 10) || 200;
const DURATION_SECONDS = parseInt(process.env.DURATION_SECONDS, 10) || 60;

const stats = {
  total: 0,
  success: 0,
  errors: 0,
  latencies: [],
};

function generateOrder() {
  const side = Math.random() > 0.5 ? 'buy' : 'sell';
  const type = Math.random() > 0.3 ? 'limit' : 'market';
  const price = type === 'limit' ? 70000 + (Math.random() - 0.5) * 5000 : undefined;
  const quantity = Math.random() * 2;

  return {
    client_id: `client-${Math.floor(Math.random() * 100)}`,
    instrument: 'BTC-USD',
    side,
    type,
    price: price ? Number(price.toFixed(2)) : undefined,
    quantity: Number(quantity.toFixed(8)),
    idempotency_key: `key-${Date.now()}-${Math.random()}`,
  };
}

async function sendOrder() {
  const order = generateOrder();
  const payload = JSON.stringify(order);

  return new Promise((resolve) => {
    const startTime = performance.now();

    const req = http.request(
      `${BASE_URL}/orders`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
        },
      },
      (res) => {
        let data = '';

        res.on('data', (chunk) => {
          data += chunk;
        });

        res.on('end', () => {
          const latency = performance.now() - startTime;
          stats.total++;
          stats.latencies.push(latency);

          if (res.statusCode === 201) {
            stats.success++;
          } else {
            stats.errors++;
          }

          resolve();
        });
      }
    );

    req.on('error', (error) => {
      stats.total++;
      stats.errors++;
      console.error('Request error:', error.message);
      resolve();
    });

    req.write(payload);
    req.end();
  });
}

async function runLoadTest() {
  console.log('Starting load test...');
  console.log(`Target: ${BASE_URL}`);
  console.log(`Concurrent requests: ${CONCURRENT_REQUESTS}`);
  console.log(`Duration: ${DURATION_SECONDS} seconds\n`);

  const startTime = Date.now();
  const endTime = startTime + DURATION_SECONDS * 1000;

  const workers = [];
  for (let i = 0; i < CONCURRENT_REQUESTS; i++) {
    workers.push(runWorker(endTime));
  }

  await Promise.all(workers);

  printStats();
}

async function runWorker(endTime) {
  while (Date.now() < endTime) {
    await sendOrder();
  }
}

function printStats() {
  console.log('\n=== Load Test Results ===\n');

  const duration = stats.latencies.length > 0 ? DURATION_SECONDS : 0;
  const throughput = duration > 0 ? stats.total / duration : 0;

  console.log(`Total requests: ${stats.total}`);
  console.log(`Successful: ${stats.success}`);
  console.log(`Errors: ${stats.errors}`);
  console.log(`Error rate: ${((stats.errors / stats.total) * 100).toFixed(2)}%`);
  console.log(`Throughput: ${throughput.toFixed(2)} req/sec\n`);

  if (stats.latencies.length > 0) {
    stats.latencies.sort((a, b) => a - b);

    const p50 = stats.latencies[Math.floor(stats.latencies.length * 0.5)];
    const p95 = stats.latencies[Math.floor(stats.latencies.length * 0.95)];
    const p99 = stats.latencies[Math.floor(stats.latencies.length * 0.99)];
    const avg = stats.latencies.reduce((a, b) => a + b, 0) / stats.latencies.length;
    const min = stats.latencies[0];
    const max = stats.latencies[stats.latencies.length - 1];

    console.log('Latency (ms):');
    console.log(`  Min: ${min.toFixed(2)}`);
    console.log(`  Max: ${max.toFixed(2)}`);
    console.log(`  Avg: ${avg.toFixed(2)}`);
    console.log(`  p50: ${p50.toFixed(2)}`);
    console.log(`  p95: ${p95.toFixed(2)}`);
    console.log(`  p99: ${p99.toFixed(2)}`);
  }
}

if (require.main === module) {
  runLoadTest().catch(console.error);
}

module.exports = { runLoadTest };
