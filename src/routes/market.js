const express = require('express');
const router = express.Router();
const { orderbookQuerySchema, tradesQuerySchema } = require('../validators/schemas');
const logger = require('../utils/logger');

module.exports = (orderService) => {
  /**
   * GET /orderbook - Get orderbook snapshot
   */
  router.get('/', async (req, res) => {
    try {
      const { error, value } = orderbookQuerySchema.validate(req.query);
      if (error) {
        return res.status(400).json({
          error: 'Validation error',
          details: error.details.map((d) => d.message),
        });
      }

      const { instrument, levels } = value;
      const orderbook = orderService.getOrderBook(instrument, levels);

      res.json({
        success: true,
        data: {
          instrument,
          timestamp: new Date().toISOString(),
          ...orderbook,
        },
      });
    } catch (error) {
      logger.error('Error fetching orderbook', { error: error.message });
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  });

  /**
   * GET /trades - Get recent trades
   */
  router.get('/', async (req, res) => {
    try {
      const { error, value } = tradesQuerySchema.validate(req.query);
      if (error) {
        return res.status(400).json({
          error: 'Validation error',
          details: error.details.map((d) => d.message),
        });
      }

      const { instrument, limit } = value;
      const trades = await orderService.getRecentTrades(instrument, limit);

      res.json({
        success: true,
        data: trades,
      });
    } catch (error) {
      logger.error('Error fetching trades', { error: error.message });
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  });

  return router;
};
