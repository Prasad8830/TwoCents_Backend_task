const MatchingEngine = require('../../src/matching/MatchingEngine');

describe('MatchingEngine', () => {
  let engine;

  beforeEach(() => {
    engine = new MatchingEngine();
  });

  describe('Market Order Matching', () => {
    test('should match market buy order against best asks', async () => {
      // Add limit sell orders
      await engine.submitOrder({
        order_id: 'limit-1',
        instrument: 'BTC-USD',
        side: 'sell',
        type: 'limit',
        price: 70100,
        quantity: 1.0,
      });

      await engine.submitOrder({
        order_id: 'limit-2',
        instrument: 'BTC-USD',
        side: 'sell',
        type: 'limit',
        price: 70200,
        quantity: 2.0,
      });

      // Submit market buy order
      const result = await engine.submitOrder({
        order_id: 'market-1',
        instrument: 'BTC-USD',
        side: 'buy',
        type: 'market',
        quantity: 1.5,
      });

      expect(result.trades).toHaveLength(2);
      expect(result.filled_quantity).toBe(1.5);
      expect(result.status).toBe('filled');
    });

    test('should partially fill market order if book exhausted', async () => {
      // Add single limit sell order
      await engine.submitOrder({
        order_id: 'limit-1',
        instrument: 'BTC-USD',
        side: 'sell',
        type: 'limit',
        price: 70100,
        quantity: 1.0,
      });

      // Submit larger market buy order
      const result = await engine.submitOrder({
        order_id: 'market-1',
        instrument: 'BTC-USD',
        side: 'buy',
        type: 'market',
        quantity: 2.0,
      });

      expect(result.filled_quantity).toBe(1.0);
      expect(result.remaining_quantity).toBe(1.0);
      expect(result.status).toBe('partially_filled');
    });
  });

  describe('Limit Order Matching', () => {
    test('should match limit order when price crosses', async () => {
      // Add limit sell order at 70100
      await engine.submitOrder({
        order_id: 'limit-1',
        instrument: 'BTC-USD',
        side: 'sell',
        type: 'limit',
        price: 70100,
        quantity: 1.0,
      });

      // Add limit buy order at 70200 (crosses)
      const result = await engine.submitOrder({
        order_id: 'limit-2',
        instrument: 'BTC-USD',
        side: 'buy',
        type: 'limit',
        price: 70200,
        quantity: 1.0,
      });

      expect(result.trades).toHaveLength(1);
      expect(result.trades[0].price).toBe(70100); // Trade at resting order price
      expect(result.status).toBe('filled');
    });

    test('should add to book when price does not cross', async () => {
      // Add limit buy order
      const result = await engine.submitOrder({
        order_id: 'limit-1',
        instrument: 'BTC-USD',
        side: 'buy',
        type: 'limit',
        price: 70000,
        quantity: 1.0,
      });

      expect(result.trades).toHaveLength(0);
      expect(result.status).toBe('open');

      const orderbook = engine.getOrderBookSnapshot('BTC-USD');
      expect(orderbook.bids).toHaveLength(1);
    });

    test('should partially match and add remainder to book', async () => {
      // Add limit sell order
      await engine.submitOrder({
        order_id: 'limit-1',
        instrument: 'BTC-USD',
        side: 'sell',
        type: 'limit',
        price: 70100,
        quantity: 0.5,
      });

      // Add limit buy order with higher quantity
      const result = await engine.submitOrder({
        order_id: 'limit-2',
        instrument: 'BTC-USD',
        side: 'buy',
        type: 'limit',
        price: 70200,
        quantity: 1.0,
      });

      expect(result.trades).toHaveLength(1);
      expect(result.filled_quantity).toBe(0.5);
      expect(result.status).toBe('partially_filled');

      const orderbook = engine.getOrderBookSnapshot('BTC-USD');
      expect(orderbook.bids).toHaveLength(1);
      expect(orderbook.bids[0].quantity).toBe(0.5);
    });
  });

  describe('Price-Time Priority', () => {
    test('should match oldest order first at same price level', async () => {
      // Add two sell orders at same price
      await engine.submitOrder({
        order_id: 'first',
        instrument: 'BTC-USD',
        side: 'sell',
        type: 'limit',
        price: 70100,
        quantity: 1.0,
      });

      await engine.submitOrder({
        order_id: 'second',
        instrument: 'BTC-USD',
        side: 'sell',
        type: 'limit',
        price: 70100,
        quantity: 1.0,
      });

      // Market buy should match first order
      const result = await engine.submitOrder({
        order_id: 'market-1',
        instrument: 'BTC-USD',
        side: 'buy',
        type: 'market',
        quantity: 0.5,
      });

      expect(result.trades[0].sell_order_id).toBe('first');
    });
  });

  describe('Order Cancellation', () => {
    test('should cancel open order', async () => {
      // Add limit order
      await engine.submitOrder({
        order_id: 'limit-1',
        instrument: 'BTC-USD',
        side: 'buy',
        type: 'limit',
        price: 70000,
        quantity: 1.0,
      });

      // Cancel it
      const result = await engine.cancelOrder('limit-1', 'BTC-USD');

      expect(result.cancelled).toBe(true);

      const orderbook = engine.getOrderBookSnapshot('BTC-USD');
      expect(orderbook.bids).toHaveLength(0);
    });

    test('should return error for non-existent order', async () => {
      const result = await engine.cancelOrder('non-existent', 'BTC-USD');
      expect(result.cancelled).toBe(false);
    });
  });
});
