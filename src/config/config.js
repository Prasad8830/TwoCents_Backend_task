require('dotenv').config();

module.exports = {
  server: {
    port: parseInt(process.env.PORT, 10) || 3000,
    env: process.env.NODE_ENV || 'development',
  },
  postgres: {
    host: process.env.POSTGRES_HOST || 'localhost',
    port: parseInt(process.env.POSTGRES_PORT, 10) || 5432,
    database: process.env.POSTGRES_DB || 'trading_engine',
    user: process.env.POSTGRES_USER || 'postgres',
    password: process.env.POSTGRES_PASSWORD || 'postgres',
    max: 20, // connection pool max
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
  },
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT, 10) || 6379,
    password: process.env.REDIS_PASSWORD || undefined,
    retryStrategy: (times) => {
      const delay = Math.min(times * 50, 2000);
      return delay;
    },
  },
  matching: {
    maxConcurrentOrders: parseInt(process.env.MAX_CONCURRENT_ORDERS, 10) || 100,
    snapshotInterval: parseInt(process.env.ORDERBOOK_SNAPSHOT_INTERVAL, 10) || 60000,
  },
  instruments: ['BTC-USD', 'ETH-USD', 'SOL-USD'],
  defaultInstrument: 'BTC-USD',
};
