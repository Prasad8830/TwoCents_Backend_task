const db = require('../database/db');
const logger = require('../utils/logger');
const { v4: uuidv4 } = require('uuid');

class OrderRepository {
  /**
   * Create a new order
   */
  async createOrder(orderData) {
    const {
      order_id = uuidv4(),
      client_id,
      instrument,
      side,
      type,
      price,
      quantity,
      idempotency_key,
    } = orderData;

    // Check for duplicate idempotency key
    if (idempotency_key) {
      const existing = await this.findByIdempotencyKey(idempotency_key);
      if (existing) {
        logger.info('Duplicate order request detected', { idempotency_key });
        return existing;
      }
    }

    const query = `
      INSERT INTO orders (
        order_id, client_id, instrument, side, type, price, quantity, 
        filled_quantity, status, idempotency_key
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, 0, 'open', $8)
      RETURNING *
    `;

    const values = [
      order_id,
      client_id,
      instrument,
      side,
      type,
      price || null,
      quantity,
      idempotency_key || null,
    ];

    try {
      const result = await db.query(query, values);
      logger.info('Order created', { order_id });
      return result.rows[0];
    } catch (error) {
      logger.error('Error creating order', { error: error.message });
      throw error;
    }
  }

  /**
   * Find order by idempotency key
   */
  async findByIdempotencyKey(idempotencyKey) {
    const query = 'SELECT * FROM orders WHERE idempotency_key = $1';
    const result = await db.query(query, [idempotencyKey]);
    return result.rows[0] || null;
  }

  /**
   * Find order by ID
   */
  async findById(orderId) {
    const query = 'SELECT * FROM orders WHERE order_id = $1';
    const result = await db.query(query, [orderId]);
    return result.rows[0] || null;
  }

  /**
   * Update order status and filled quantity
   */
  async updateOrder(orderId, updates) {
    const { status, filled_quantity } = updates;

    return await db.transaction(async (client) => {
      // Get current order
      const getCurrentQuery = 'SELECT * FROM orders WHERE order_id = $1 FOR UPDATE';
      const currentResult = await client.query(getCurrentQuery, [orderId]);
      const currentOrder = currentResult.rows[0];

      if (!currentOrder) {
        throw new Error('Order not found');
      }

      // Update order
      const updateQuery = `
        UPDATE orders 
        SET status = $1, 
            filled_quantity = $2, 
            version = version + 1,
            updated_at = NOW()
        WHERE order_id = $3
        RETURNING *
      `;

      const updateResult = await client.query(updateQuery, [
        status || currentOrder.status,
        filled_quantity !== undefined ? filled_quantity : currentOrder.filled_quantity,
        orderId,
      ]);

      // Log state change
      const logQuery = `
        INSERT INTO order_state_changes (
          order_id, old_status, new_status, 
          old_filled_quantity, new_filled_quantity
        )
        VALUES ($1, $2, $3, $4, $5)
      `;

      await client.query(logQuery, [
        orderId,
        currentOrder.status,
        status || currentOrder.status,
        currentOrder.filled_quantity,
        filled_quantity !== undefined ? filled_quantity : currentOrder.filled_quantity,
      ]);

      return updateResult.rows[0];
    });
  }

  /**
   * Cancel order
   */
  async cancelOrder(orderId) {
    return await this.updateOrder(orderId, { status: 'cancelled' });
  }

  /**
   * Get open orders for instrument
   */
  async getOpenOrders(instrument) {
    const query = `
      SELECT * FROM orders 
      WHERE instrument = $1 
        AND status IN ('open', 'partially_filled')
      ORDER BY created_at ASC
    `;
    const result = await db.query(query, [instrument]);
    return result.rows;
  }

  /**
   * Get orders by client
   */
  async getOrdersByClient(clientId, limit = 50) {
    const query = `
      SELECT * FROM orders 
      WHERE client_id = $1 
      ORDER BY created_at DESC 
      LIMIT $2
    `;
    const result = await db.query(query, [clientId, limit]);
    return result.rows;
  }
}

module.exports = new OrderRepository();
