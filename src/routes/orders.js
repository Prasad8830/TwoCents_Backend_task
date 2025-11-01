const express = require('express');
const router = express.Router();
const { orderSchema } = require('../validators/schemas');
const logger = require('../utils/logger');
const { incrementCounter, observeHistogram } = require('../utils/metrics');

module.exports = (orderService) => {
  /**
   * POST /orders - Create a new order
   */
  router.post('/', async (req, res) => {
    const startTime = Date.now();

    try {
      // Validate request
      const { error, value } = orderSchema.validate(req.body);
      if (error) {
        incrementCounter('orders_rejected_total', { reason: 'validation' });
        return res.status(400).json({
          error: 'Validation error',
          details: error.details.map((d) => d.message),
        });
      }

      // Create order
      const order = await orderService.createOrder(value);

      incrementCounter('orders_received_total', {
        instrument: order.instrument,
        side: order.side,
        type: order.type,
      });

      incrementCounter('orders_matched_total', {
        instrument: order.instrument,
        status: order.status,
      });

      const latency = (Date.now() - startTime) / 1000;
      observeHistogram('order_latency_seconds', latency, {
        type: order.type,
      });

      logger.info('Order created successfully', {
        order_id: order.order_id,
        status: order.status,
      });

      res.status(201).json({
        success: true,
        data: order,
      });
    } catch (error) {
      incrementCounter('orders_rejected_total', { reason: 'error' });
      logger.error('Error creating order', { error: error.message });

      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  });

  /**
   * GET /orders/:order_id - Get order by ID
   */
  router.get('/:order_id', async (req, res) => {
    try {
      const { order_id } = req.params;
      const order = await orderService.getOrder(order_id);

      if (!order) {
        return res.status(404).json({
          success: false,
          error: 'Order not found',
        });
      }

      res.json({
        success: true,
        data: order,
      });
    } catch (error) {
      logger.error('Error fetching order', { error: error.message });
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  });

  /**
   * POST /orders/:order_id/cancel - Cancel an order
   */
  router.post('/:order_id/cancel', async (req, res) => {
    try {
      const { order_id } = req.params;
      const order = await orderService.cancelOrder(order_id);

      incrementCounter('orders_cancelled_total', {
        instrument: order.instrument,
      });

      logger.info('Order cancelled', { order_id });

      res.json({
        success: true,
        data: order,
      });
    } catch (error) {
      logger.error('Error cancelling order', { error: error.message });
      res.status(400).json({
        success: false,
        error: error.message,
      });
    }
  });

  return router;
};
