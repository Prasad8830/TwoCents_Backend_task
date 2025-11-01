const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

/**
 * Generate realistic limit orders for testing
 */
function generateLimitOrders(count, instrument = 'BTC-USD') {
  const orders = [];
  const basePrice = 70000; // Base price for BTC-USD
  const priceRange = 5000; // +/- range

  for (let i = 0; i < count; i++) {
    const side = Math.random() > 0.5 ? 'buy' : 'sell';
    
    // Generate price around base with normal distribution
    const priceOffset = (Math.random() - 0.5) * priceRange;
    const price = Number((basePrice + priceOffset).toFixed(2));
    
    // Generate quantity
    const quantity = Number((Math.random() * 2).toFixed(8));

    orders.push({
      order_id: uuidv4(),
      client_id: `client-${Math.floor(Math.random() * 100)}`,
      instrument,
      side,
      type: 'limit',
      price,
      quantity,
      idempotency_key: uuidv4(),
    });
  }

  return orders;
}

/**
 * Generate market orders for testing
 */
function generateMarketOrders(count, instrument = 'BTC-USD') {
  const orders = [];

  for (let i = 0; i < count; i++) {
    const side = Math.random() > 0.5 ? 'buy' : 'sell';
    const quantity = Number((Math.random() * 1).toFixed(8));

    orders.push({
      order_id: uuidv4(),
      client_id: `client-${Math.floor(Math.random() * 100)}`,
      instrument,
      side,
      type: 'market',
      quantity,
      idempotency_key: uuidv4(),
    });
  }

  return orders;
}

/**
 * Main function
 */
function main() {
  console.log('Generating test orders...');

  // Generate 100k limit orders
  const limitOrders = generateLimitOrders(100000);
  
  // Generate 1k market orders
  const marketOrders = generateMarketOrders(1000);

  // Create output directory
  const outputDir = path.join(__dirname, 'output');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  // Save to files
  fs.writeFileSync(
    path.join(outputDir, 'limit_orders.json'),
    JSON.stringify(limitOrders, null, 2)
  );

  fs.writeFileSync(
    path.join(outputDir, 'market_orders.json'),
    JSON.stringify(marketOrders, null, 2)
  );

  console.log(`Generated ${limitOrders.length} limit orders`);
  console.log(`Generated ${marketOrders.length} market orders`);
  console.log(`Files saved to ${outputDir}`);

  // Generate sample orders for quick testing
  const sampleOrders = [
    ...generateLimitOrders(10),
    ...generateMarketOrders(5),
  ];

  fs.writeFileSync(
    path.join(outputDir, 'sample_orders.json'),
    JSON.stringify(sampleOrders, null, 2)
  );

  console.log('Sample orders generated for quick testing');
}

if (require.main === module) {
  main();
}

module.exports = {
  generateLimitOrders,
  generateMarketOrders,
};
