const client = require('prom-client');

// Create a Registry
const register = new client.Registry();

// Add default metrics
client.collectDefaultMetrics({ register });

// Custom metrics
const ordersReceivedTotal = new client.Counter({
  name: 'orders_received_total',
  help: 'Total number of orders received',
  labelNames: ['instrument', 'side', 'type'],
  registers: [register],
});

const ordersMatchedTotal = new client.Counter({
  name: 'orders_matched_total',
  help: 'Total number of orders matched',
  labelNames: ['instrument', 'status'],
  registers: [register],
});

const ordersRejectedTotal = new client.Counter({
  name: 'orders_rejected_total',
  help: 'Total number of orders rejected',
  labelNames: ['reason'],
  registers: [register],
});

const ordersCancelledTotal = new client.Counter({
  name: 'orders_cancelled_total',
  help: 'Total number of orders cancelled',
  labelNames: ['instrument'],
  registers: [register],
});

const orderLatencyHistogram = new client.Histogram({
  name: 'order_latency_seconds',
  help: 'Order processing latency in seconds',
  labelNames: ['type'],
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1],
  registers: [register],
});

const currentOrderbookDepth = new client.Gauge({
  name: 'current_orderbook_depth',
  help: 'Current depth of the orderbook',
  labelNames: ['instrument', 'side'],
  registers: [register],
});

const activeWebsocketConnections = new client.Gauge({
  name: 'active_websocket_connections',
  help: 'Number of active WebSocket connections',
  registers: [register],
});

// Helper functions
const incrementCounter = (metricName, labels = {}) => {
  switch (metricName) {
    case 'orders_received_total':
      ordersReceivedTotal.inc(labels);
      break;
    case 'orders_matched_total':
      ordersMatchedTotal.inc(labels);
      break;
    case 'orders_rejected_total':
      ordersRejectedTotal.inc(labels);
      break;
    case 'orders_cancelled_total':
      ordersCancelledTotal.inc(labels);
      break;
  }
};

const observeHistogram = (metricName, value, labels = {}) => {
  if (metricName === 'order_latency_seconds') {
    orderLatencyHistogram.observe(labels, value);
  }
};

const setGauge = (metricName, value, labels = {}) => {
  switch (metricName) {
    case 'current_orderbook_depth':
      currentOrderbookDepth.set(labels, value);
      break;
    case 'active_websocket_connections':
      activeWebsocketConnections.set(value);
      break;
  }
};

module.exports = {
  register,
  incrementCounter,
  observeHistogram,
  setGauge,
};
