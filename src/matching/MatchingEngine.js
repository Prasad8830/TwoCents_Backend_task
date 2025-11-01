const EventEmitter = require('events');
const { v4: uuidv4 } = require('uuid');
const OrderBook = require('./OrderBook');
const logger = require('../utils/logger');

/**
 * MatchingEngine - Handles order matching with price-time priority
 * Runs in a single-threaded event loop to avoid race conditions
 */
class MatchingEngine extends EventEmitter {
  constructor() {
    super();
    this.orderBooks = new Map(); // instrument -> OrderBook
    this.pendingQueue = []; // Queue for processing orders sequentially
    this.processing = false;
  }

  /**
   * Get or create orderbook for instrument
   */
  getOrderBook(instrument) {
    if (!this.orderBooks.has(instrument)) {
      this.orderBooks.set(instrument, new OrderBook(instrument));
    }
    return this.orderBooks.get(instrument);
  }

  /**
   * Submit order for processing
   */
  async submitOrder(order) {
    return new Promise((resolve, reject) => {
      this.pendingQueue.push({ order, resolve, reject });
      this.processQueue();
    });
  }

  /**
   * Process orders sequentially to avoid race conditions
   */
  async processQueue() {
    if (this.processing || this.pendingQueue.length === 0) {
      return;
    }

    this.processing = true;

    while (this.pendingQueue.length > 0) {
      const { order, resolve, reject } = this.pendingQueue.shift();

      try {
        const result = await this.processOrder(order);
        resolve(result);
      } catch (error) {
        logger.error('Order processing error', {
          order_id: order.order_id,
          error: error.message,
        });
        reject(error);
      }
    }

    this.processing = false;
  }

  /**
   * Process a single order
   */
  async processOrder(order) {
    const orderBook = this.getOrderBook(order.instrument);
    const trades = [];
    let remainingQuantity = parseFloat(order.quantity);

    logger.info('Processing order', {
      order_id: order.order_id,
      type: order.type,
      side: order.side,
      price: order.price,
      quantity: order.quantity,
    });

    if (order.type === 'market') {
      // Market order: match immediately at best available prices
      const result = this.matchMarketOrder(order, orderBook, remainingQuantity);
      trades.push(...result.trades);
      remainingQuantity = result.remainingQuantity;
    } else if (order.type === 'limit') {
      // Limit order: try to match, then add to book if not fully filled
      const result = this.matchLimitOrder(order, orderBook, remainingQuantity);
      trades.push(...result.trades);
      remainingQuantity = result.remainingQuantity;

      // Add remaining quantity to orderbook
      if (remainingQuantity > 0) {
        const bookOrder = {
          ...order,
          quantity: remainingQuantity,
          filled_quantity: parseFloat(order.quantity) - remainingQuantity,
        };
        orderBook.addOrder(bookOrder);
      }
    }

    // Emit trades
    trades.forEach((trade) => {
      this.emit('trade', trade);
      logger.info('Trade executed', trade);
    });

    // Emit orderbook update
    this.emit('orderbookUpdate', {
      instrument: order.instrument,
      snapshot: orderBook.getSnapshot(20),
    });

    const status = this.determineOrderStatus(
      parseFloat(order.quantity),
      remainingQuantity
    );

    return {
      order_id: order.order_id,
      status,
      filled_quantity: parseFloat(order.quantity) - remainingQuantity,
      remaining_quantity: remainingQuantity,
      trades,
    };
  }

  /**
   * Match market order against orderbook
   */
  matchMarketOrder(order, orderBook, remainingQuantity) {
    const trades = [];
    const isBuy = order.side === 'buy';

    while (remainingQuantity > 0) {
      const bestLevel = isBuy ? orderBook.getBestAsk() : orderBook.getBestBid();

      if (!bestLevel) {
        // No more orders to match
        break;
      }

      const { price, orders } = bestLevel;
      const matchOrder = orders[0]; // Price-time priority: first in queue

      const matchQuantity = Math.min(
        remainingQuantity,
        parseFloat(matchOrder.quantity)
      );

      // Create trade
      const trade = {
        trade_id: uuidv4(),
        buy_order_id: isBuy ? order.order_id : matchOrder.order_id,
        sell_order_id: isBuy ? matchOrder.order_id : order.order_id,
        instrument: order.instrument,
        price: price,
        quantity: matchQuantity,
        timestamp: new Date().toISOString(),
      };

      trades.push(trade);
      remainingQuantity -= matchQuantity;

      // Update or remove matched order
      const newQuantity = parseFloat(matchOrder.quantity) - matchQuantity;
      if (newQuantity > 0) {
        orderBook.updateOrderQuantity(matchOrder.order_id, newQuantity);
      } else {
        orderBook.removeOrder(matchOrder.order_id);
      }

      // Emit order update for matched order
      this.emit('orderUpdate', {
        order_id: matchOrder.order_id,
        filled_quantity: matchQuantity,
        remaining_quantity: newQuantity,
        status: newQuantity > 0 ? 'partially_filled' : 'filled',
      });
    }

    return { trades, remainingQuantity };
  }

  /**
   * Match limit order against orderbook
   */
  matchLimitOrder(order, orderBook, remainingQuantity) {
    const trades = [];
    const isBuy = order.side === 'buy';
    const limitPrice = parseFloat(order.price);

    while (remainingQuantity > 0) {
      const bestLevel = isBuy ? orderBook.getBestAsk() : orderBook.getBestBid();

      if (!bestLevel) {
        // No more orders to match
        break;
      }

      const { price, orders } = bestLevel;

      // Check if price crosses
      const crosses = isBuy ? price <= limitPrice : price >= limitPrice;
      if (!crosses) {
        break;
      }

      const matchOrder = orders[0];
      const matchQuantity = Math.min(
        remainingQuantity,
        parseFloat(matchOrder.quantity)
      );

      // Create trade
      const trade = {
        trade_id: uuidv4(),
        buy_order_id: isBuy ? order.order_id : matchOrder.order_id,
        sell_order_id: isBuy ? matchOrder.order_id : order.order_id,
        instrument: order.instrument,
        price: price, // Trade at resting order price
        quantity: matchQuantity,
        timestamp: new Date().toISOString(),
      };

      trades.push(trade);
      remainingQuantity -= matchQuantity;

      // Update or remove matched order
      const newQuantity = parseFloat(matchOrder.quantity) - matchQuantity;
      if (newQuantity > 0) {
        orderBook.updateOrderQuantity(matchOrder.order_id, newQuantity);
      } else {
        orderBook.removeOrder(matchOrder.order_id);
      }

      // Emit order update
      this.emit('orderUpdate', {
        order_id: matchOrder.order_id,
        filled_quantity: matchQuantity,
        remaining_quantity: newQuantity,
        status: newQuantity > 0 ? 'partially_filled' : 'filled',
      });
    }

    return { trades, remainingQuantity };
  }

  /**
   * Cancel an order
   */
  async cancelOrder(orderId, instrument) {
    const orderBook = this.getOrderBook(instrument);
    const removed = orderBook.removeOrder(orderId);

    if (removed) {
      this.emit('orderbookUpdate', {
        instrument,
        snapshot: orderBook.getSnapshot(20),
      });

      return {
        order_id: orderId,
        status: 'cancelled',
        cancelled: true,
      };
    }

    return {
      order_id: orderId,
      cancelled: false,
      error: 'Order not found in orderbook',
    };
  }

  /**
   * Get orderbook snapshot
   */
  getOrderBookSnapshot(instrument, levels = 20) {
    const orderBook = this.getOrderBook(instrument);
    return orderBook.getSnapshot(levels);
  }

  /**
   * Determine order status based on fill
   */
  determineOrderStatus(originalQuantity, remainingQuantity) {
    if (remainingQuantity === 0) {
      return 'filled';
    } else if (remainingQuantity < originalQuantity) {
      return 'partially_filled';
    } else {
      return 'open';
    }
  }

  /**
   * Rebuild orderbook from persisted orders
   */
  async rebuildOrderBook(instrument, orders) {
    const orderBook = this.getOrderBook(instrument);
    orderBook.clear();

    orders.forEach((order) => {
      if (order.status === 'open' || order.status === 'partially_filled') {
        const remainingQuantity =
          parseFloat(order.quantity) - parseFloat(order.filled_quantity);
        orderBook.addOrder({
          ...order,
          quantity: remainingQuantity,
        });
      }
    });

    logger.info('OrderBook rebuilt', {
      instrument,
      orders: orders.length,
    });
  }
}

module.exports = MatchingEngine;
