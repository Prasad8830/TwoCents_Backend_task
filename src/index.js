const express = require('express');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const config = require('./config/config');
const logger = require('./utils/logger');
const db = require('./database/db');
const { register } = require('./utils/metrics');

const MatchingEngine = require('./matching/MatchingEngine');
const OrderService = require('./services/OrderService');
const WebSocketServer = require('./websocket/WebSocketServer');

// Import routes
const ordersRoutes = require('./routes/orders');
const marketRoutes = require('./routes/market');

class TradingEngineApp {
  constructor() {
    this.app = express();
    this.server = http.createServer(this.app);
    this.matchingEngine = new MatchingEngine();
    this.orderService = new OrderService(this.matchingEngine);
    this.wsServer = null;
  }

  setupMiddleware() {
    // Security middleware
    this.app.use(helmet());
    this.app.use(cors());

    // Rate limiting
    const limiter = rateLimit({
      windowMs: 1 * 60 * 1000, // 1 minute
      max: 1000, // limit each IP to 1000 requests per windowMs
      message: 'Too many requests from this IP',
    });
    this.app.use('/orders', limiter);

    // Body parser
    this.app.use(express.json());
    this.app.use(express.urlencoded({ extended: true }));

    // Request logging
    this.app.use((req, res, next) => {
      logger.info('Incoming request', {
        method: req.method,
        path: req.path,
        ip: req.ip,
      });
      next();
    });
  }

  setupRoutes() {
    // Health check
    this.app.get('/healthz', async (req, res) => {
      try {
        const dbHealthy = await db.healthCheck();

        if (!dbHealthy) {
          return res.status(503).json({
            status: 'unhealthy',
            checks: {
              database: 'down',
            },
          });
        }

        res.json({
          status: 'healthy',
          timestamp: new Date().toISOString(),
          uptime: process.uptime(),
          checks: {
            database: 'up',
          },
        });
      } catch (error) {
        res.status(503).json({
          status: 'unhealthy',
          error: error.message,
        });
      }
    });

    // Metrics endpoint
    this.app.get('/metrics', async (req, res) => {
      try {
        res.set('Content-Type', register.contentType);
        res.end(await register.metrics());
      } catch (error) {
        res.status(500).end(error);
      }
    });

    // API routes
    this.app.use('/orders', ordersRoutes(this.orderService));
    this.app.use('/orderbook', marketRoutes(this.orderService));
    this.app.use('/trades', marketRoutes(this.orderService));

    // 404 handler
    this.app.use((req, res) => {
      res.status(404).json({
        error: 'Not found',
        path: req.path,
      });
    });

    // Error handler
    this.app.use((err, req, res, next) => {
      logger.error('Unhandled error', {
        error: err.message,
        stack: err.stack,
      });

      res.status(500).json({
        error: 'Internal server error',
        message: config.server.env === 'development' ? err.message : undefined,
      });
    });
  }

  async setupWebSocket() {
    this.wsServer = new WebSocketServer(this.server, this.matchingEngine);
    logger.info('WebSocket server initialized');
  }

  async recoverState() {
    try {
      logger.info('Recovering orderbooks from database...');
      
      for (const instrument of config.instruments) {
        await this.orderService.recoverOrderBook(instrument);
      }
      
      logger.info('State recovery completed');
    } catch (error) {
      logger.error('State recovery failed', { error: error.message });
      throw error;
    }
  }

  async start() {
    try {
      // Setup middleware and routes
      this.setupMiddleware();
      this.setupRoutes();

      // Setup WebSocket
      await this.setupWebSocket();

      // Recover state
      await this.recoverState();

      // Start server
      this.server.listen(config.server.port, () => {
        logger.info(`Trading Engine started`, {
          port: config.server.port,
          env: config.server.env,
        });
        logger.info(`REST API: http://localhost:${config.server.port}`);
        logger.info(`WebSocket: ws://localhost:${config.server.port}/stream`);
        logger.info(`Metrics: http://localhost:${config.server.port}/metrics`);
        logger.info(`Health: http://localhost:${config.server.port}/healthz`);
      });

      // Graceful shutdown
      this.setupGracefulShutdown();
    } catch (error) {
      logger.error('Failed to start server', { error: error.message });
      process.exit(1);
    }
  }

  setupGracefulShutdown() {
    const shutdown = async (signal) => {
      logger.info(`${signal} received, starting graceful shutdown...`);

      // Close WebSocket server
      if (this.wsServer) {
        this.wsServer.close();
      }

      // Close HTTP server
      this.server.close(() => {
        logger.info('HTTP server closed');
      });

      // Close database connection
      await db.close();

      logger.info('Graceful shutdown completed');
      process.exit(0);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    process.on('unhandledRejection', (reason, promise) => {
      logger.error('Unhandled Rejection', {
        reason,
        promise,
      });
    });

    process.on('uncaughtException', (error) => {
      logger.error('Uncaught Exception', {
        error: error.message,
        stack: error.stack,
      });
      process.exit(1);
    });
  }
}

// Start the application
if (require.main === module) {
  const app = new TradingEngineApp();
  app.start();
}

module.exports = TradingEngineApp;
