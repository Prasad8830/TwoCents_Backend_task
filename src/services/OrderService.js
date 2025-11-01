const OrderRepository = require('../repositories/OrderRepository');
const TradeRepository = require('../repositories/TradeRepository');
const logger = require('../utils/logger');

class OrderService {
  constructor(matchingEngine) {
    this.matchingEngine = matchingEngine;
    this.setupEventListeners();
  }

  setupEventListeners() {
    // Listen to trade events from matching engine
    this.matchingEngine.on('trade', async (trade) => {
      try {
        await TradeRepository.createTrade(trade);
      } catch (error) {
        logger.error('Failed to persist trade', {
          trade_id: trade.trade_id,
          error: error.message,
        });
      }
    });

    // Listen to order updates from matching engine
    this.matchingEngine.on('orderUpdate', async (update) => {
      try {
        const totalFilled = parseFloat(update.filled_quantity || 0);
        await OrderRepository.updateOrder(update.order_id, {
          status: update.status,
          filled_quantity: totalFilled,
        });
      } catch (error) {
        logger.error('Failed to update order', {
          order_id: update.order_id,
          error: error.message,
        });
      }
    });
  }

  /**
   * Create and submit a new order
   */
  async createOrder(orderData) {
    try {
      // Persist order to database
      const order = await OrderRepository.createOrder(orderData);

      // Submit to matching engine
      const result = await this.matchingEngine.submitOrder(order);

      // Update order status in database
      if (result.status !== 'open') {
        await OrderRepository.updateOrder(order.order_id, {
          status: result.status,
          filled_quantity: result.filled_quantity,
        });
      }

      return {
        ...order,
        status: result.status,
        filled_quantity: result.filled_quantity,
        trades: result.trades,
      };
    } catch (error) {
      logger.error('Error creating order', {
        client_id: orderData.client_id,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Cancel an order
   */
  async cancelOrder(orderId) {
    try {
      // Get order from database
      const order = await OrderRepository.findById(orderId);

      if (!order) {
        throw new Error('Order not found');
      }

      // Check if order can be cancelled
      if (order.status === 'filled' || order.status === 'cancelled') {
        throw new Error(`Cannot cancel order with status: ${order.status}`);
      }

      // Remove from matching engine
      await this.matchingEngine.cancelOrder(orderId, order.instrument);

      // Update in database
      const cancelled = await OrderRepository.cancelOrder(orderId);

      return cancelled;
    } catch (error) {
      logger.error('Error cancelling order', {
        order_id: orderId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Get order by ID
   */
  async getOrder(orderId) {
    return await OrderRepository.findById(orderId);
  }

  /**
   * Get orderbook snapshot
   */
  getOrderBook(instrument, levels = 20) {
    return this.matchingEngine.getOrderBookSnapshot(instrument, levels);
  }

  /**
   * Get recent trades
   */
  async getRecentTrades(instrument = null, limit = 50) {
    return await TradeRepository.getRecentTrades(instrument, limit);
  }

  /**
   * Get trade statistics
   */
  async getTradeStats(instrument) {
    return await TradeRepository.getTradeStats(instrument);
  }

  /**
   * Rebuild orderbook from database (for recovery)
   */
  async recoverOrderBook(instrument) {
    try {
      const openOrders = await OrderRepository.getOpenOrders(instrument);
      await this.matchingEngine.rebuildOrderBook(instrument, openOrders);
      logger.info('OrderBook recovered', { instrument, orders: openOrders.length });
    } catch (error) {
      logger.error('Failed to recover orderbook', {
        instrument,
        error: error.message,
      });
      throw error;
    }
  }
}

module.exports = OrderService;
