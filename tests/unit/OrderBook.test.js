const OrderBook = require('../../src/matching/OrderBook');

describe('OrderBook', () => {
  let orderBook;

  beforeEach(() => {
    orderBook = new OrderBook('BTC-USD');
  });

  describe('addOrder', () => {
    test('should add buy order to bids', () => {
      const order = {
        order_id: 'order-1',
        side: 'buy',
        price: 70000,
        quantity: 1.5,
      };

      orderBook.addOrder(order);
      const bestBid = orderBook.getBestBid();

      expect(bestBid).not.toBeNull();
      expect(bestBid.price).toBe(70000);
      expect(bestBid.orders).toHaveLength(1);
    });

    test('should add sell order to asks', () => {
      const order = {
        order_id: 'order-1',
        side: 'sell',
        price: 70100,
        quantity: 1.5,
      };

      orderBook.addOrder(order);
      const bestAsk = orderBook.getBestAsk();

      expect(bestAsk).not.toBeNull();
      expect(bestAsk.price).toBe(70100);
      expect(bestAsk.orders).toHaveLength(1);
    });

    test('should maintain price-time priority', () => {
      const order1 = {
        order_id: 'order-1',
        side: 'buy',
        price: 70000,
        quantity: 1.0,
      };

      const order2 = {
        order_id: 'order-2',
        side: 'buy',
        price: 70000,
        quantity: 2.0,
      };

      orderBook.addOrder(order1);
      orderBook.addOrder(order2);

      const bestBid = orderBook.getBestBid();
      expect(bestBid.orders[0].order_id).toBe('order-1'); // First in queue
    });
  });

  describe('removeOrder', () => {
    test('should remove order from book', () => {
      const order = {
        order_id: 'order-1',
        side: 'buy',
        price: 70000,
        quantity: 1.5,
      };

      orderBook.addOrder(order);
      const removed = orderBook.removeOrder('order-1');

      expect(removed).not.toBeNull();
      expect(removed.order_id).toBe('order-1');
      expect(orderBook.getBestBid()).toBeNull();
    });

    test('should return null for non-existent order', () => {
      const removed = orderBook.removeOrder('non-existent');
      expect(removed).toBeNull();
    });
  });

  describe('getBestBid', () => {
    test('should return highest buy price', () => {
      orderBook.addOrder({ order_id: '1', side: 'buy', price: 70000, quantity: 1 });
      orderBook.addOrder({ order_id: '2', side: 'buy', price: 70100, quantity: 1 });
      orderBook.addOrder({ order_id: '3', side: 'buy', price: 69900, quantity: 1 });

      const bestBid = orderBook.getBestBid();
      expect(bestBid.price).toBe(70100);
    });

    test('should return null when no bids', () => {
      expect(orderBook.getBestBid()).toBeNull();
    });
  });

  describe('getBestAsk', () => {
    test('should return lowest sell price', () => {
      orderBook.addOrder({ order_id: '1', side: 'sell', price: 70000, quantity: 1 });
      orderBook.addOrder({ order_id: '2', side: 'sell', price: 70100, quantity: 1 });
      orderBook.addOrder({ order_id: '3', side: 'sell', price: 69900, quantity: 1 });

      const bestAsk = orderBook.getBestAsk();
      expect(bestAsk.price).toBe(69900);
    });

    test('should return null when no asks', () => {
      expect(orderBook.getBestAsk()).toBeNull();
    });
  });

  describe('getSnapshot', () => {
    test('should return orderbook snapshot with levels', () => {
      orderBook.addOrder({ order_id: '1', side: 'buy', price: 70000, quantity: 1 });
      orderBook.addOrder({ order_id: '2', side: 'buy', price: 69900, quantity: 2 });
      orderBook.addOrder({ order_id: '3', side: 'sell', price: 70100, quantity: 1.5 });
      orderBook.addOrder({ order_id: '4', side: 'sell', price: 70200, quantity: 0.5 });

      const snapshot = orderBook.getSnapshot(10);

      expect(snapshot.bids).toHaveLength(2);
      expect(snapshot.asks).toHaveLength(2);
      expect(snapshot.bids[0].price).toBe(70000); // Highest bid first
      expect(snapshot.asks[0].price).toBe(70100); // Lowest ask first
    });

    test('should include cumulative depth', () => {
      orderBook.addOrder({ order_id: '1', side: 'buy', price: 70000, quantity: 1 });
      orderBook.addOrder({ order_id: '2', side: 'buy', price: 69900, quantity: 2 });

      const snapshot = orderBook.getSnapshot(10);

      expect(snapshot.bids[0].cumulative).toBe(1);
      expect(snapshot.bids[1].cumulative).toBe(3);
    });
  });
});
