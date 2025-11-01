const fs = require('fs').promises;
const path = require('path');
const db = require('./db');
const logger = require('../utils/logger');

async function migrate() {
  try {
    logger.info('Starting database migration...');
    
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schema = await fs.readFile(schemaPath, 'utf8');
    
    await db.query(schema);
    
    logger.info('Database migration completed successfully');
    process.exit(0);
  } catch (error) {
    logger.error('Database migration failed', { error: error.message });
    process.exit(1);
  }
}

if (require.main === module) {
  migrate();
}

module.exports = migrate;
