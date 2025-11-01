const db = require('../database/db');
const logger = require('../utils/logger');

class TradeRepository {
  /**
   * Create a new trade
   */
  async createTrade(tradeData) {
    const { trade_id, buy_order_id, sell_order_id, instrument, price, quantity } =
      tradeData;

    const query = `
      INSERT INTO trades (
        trade_id, buy_order_id, sell_order_id, instrument, price, quantity
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `;

    const values = [trade_id, buy_order_id, sell_order_id, instrument, price, quantity];

    try {
      const result = await db.query(query, values);
      logger.info('Trade created', { trade_id });
      return result.rows[0];
    } catch (error) {
      logger.error('Error creating trade', { error: error.message });
      throw error;
    }
  }

  /**
   * Get recent trades
   */
  async getRecentTrades(instrument = null, limit = 50) {
    let query = `
      SELECT * FROM trades
    `;

    const values = [];
    if (instrument) {
      query += ' WHERE instrument = $1';
      values.push(instrument);
    }

    query += ' ORDER BY created_at DESC LIMIT $' + (values.length + 1);
    values.push(limit);

    const result = await db.query(query, values);
    return result.rows;
  }

  /**
   * Get trades for a specific order
   */
  async getTradesByOrder(orderId) {
    const query = `
      SELECT * FROM trades
      WHERE buy_order_id = $1 OR sell_order_id = $1
      ORDER BY created_at DESC
    `;
    const result = await db.query(query, [orderId]);
    return result.rows;
  }

  /**
   * Get trade statistics for instrument
   */
  async getTradeStats(instrument, since = null) {
    let query = `
      SELECT 
        COUNT(*) as trade_count,
        SUM(quantity) as total_volume,
        AVG(price) as average_price,
        MIN(price) as min_price,
        MAX(price) as max_price,
        SUM(price * quantity) / SUM(quantity) as vwap
      FROM trades
      WHERE instrument = $1
    `;

    const values = [instrument];

    if (since) {
      query += ' AND created_at >= $2';
      values.push(since);
    }

    const result = await db.query(query, values);
    return result.rows[0];
  }
}

module.exports = new TradeRepository();
