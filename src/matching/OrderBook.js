const EventEmitter = require('events');
const logger = require('../utils/logger');
const { v4: uuidv4 } = require('uuid');

/**
 * OrderBook - Maintains buy and sell order queues with price-time priority
 */
class OrderBook extends EventEmitter {
  constructor(instrument) {
    super();
    this.instrument = instrument;
    this.bids = new Map(); // price -> [{order}, ...]
    this.asks = new Map(); // price -> [{order}, ...]
    this.orderIndex = new Map(); // order_id -> {price, side, order}
  }

  /**
   * Add order to the book
   */
  addOrder(order) {
    const price = parseFloat(order.price);
    const side = order.side === 'buy' ? this.bids : this.asks;

    if (!side.has(price)) {
      side.set(price, []);
    }

    const orders = side.get(price);
    orders.push(order);

    this.orderIndex.set(order.order_id, {
      price,
      side: order.side,
      order,
    });

    logger.debug('Order added to book', {
      order_id: order.order_id,
      side: order.side,
      price,
      quantity: order.quantity,
    });
  }

  /**
   * Remove order from the book
   */
  removeOrder(orderId) {
    const indexed = this.orderIndex.get(orderId);
    if (!indexed) return null;

    const { price, side } = indexed;
    const sideMap = side === 'buy' ? this.bids : this.asks;
    const orders = sideMap.get(price);

    if (orders) {
      const index = orders.findIndex((o) => o.order_id === orderId);
      if (index !== -1) {
        const [removed] = orders.splice(index, 1);
        
        // Remove price level if empty
        if (orders.length === 0) {
          sideMap.delete(price);
        }
        
        this.orderIndex.delete(orderId);
        logger.debug('Order removed from book', { order_id: orderId });
        return removed;
      }
    }

    return null;
  }

  /**
   * Update order quantity (for partial fills)
   */
  updateOrderQuantity(orderId, newQuantity) {
    const indexed = this.orderIndex.get(orderId);
    if (indexed) {
      indexed.order.quantity = newQuantity;
      if (newQuantity === 0) {
        this.removeOrder(orderId);
      }
    }
  }

  /**
   * Get best bid (highest buy price)
   */
  getBestBid() {
    if (this.bids.size === 0) return null;
    const prices = Array.from(this.bids.keys()).sort((a, b) => b - a);
    const bestPrice = prices[0];
    return { price: bestPrice, orders: this.bids.get(bestPrice) };
  }

  /**
   * Get best ask (lowest sell price)
   */
  getBestAsk() {
    if (this.asks.size === 0) return null;
    const prices = Array.from(this.asks.keys()).sort((a, b) => a - b);
    const bestPrice = prices[0];
    return { price: bestPrice, orders: this.asks.get(bestPrice) };
  }

  /**
   * Get orderbook snapshot
   */
  getSnapshot(levels = 20) {
    const sortedBids = Array.from(this.bids.keys())
      .sort((a, b) => b - a)
      .slice(0, levels);

    const sortedAsks = Array.from(this.asks.keys())
      .sort((a, b) => a - b)
      .slice(0, levels);

    const bids = sortedBids.map((price) => {
      const orders = this.bids.get(price);
      const totalQuantity = orders.reduce((sum, o) => sum + parseFloat(o.quantity), 0);
      return {
        price,
        quantity: totalQuantity,
        orders: orders.length,
      };
    });

    const asks = sortedAsks.map((price) => {
      const orders = this.asks.get(price);
      const totalQuantity = orders.reduce((sum, o) => sum + parseFloat(o.quantity), 0);
      return {
        price,
        quantity: totalQuantity,
        orders: orders.length,
      };
    });

    // Calculate cumulative depth
    let cumulativeBid = 0;
    bids.forEach((level) => {
      cumulativeBid += level.quantity;
      level.cumulative = cumulativeBid;
    });

    let cumulativeAsk = 0;
    asks.forEach((level) => {
      cumulativeAsk += level.quantity;
      level.cumulative = cumulativeAsk;
    });

    return { bids, asks };
  }

  /**
   * Clear the entire orderbook
   */
  clear() {
    this.bids.clear();
    this.asks.clear();
    this.orderIndex.clear();
  }
}

module.exports = OrderBook;
