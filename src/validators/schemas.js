const Joi = require('joi');

const orderSchema = Joi.object({
  idempotency_key: Joi.string().optional(),
  order_id: Joi.string().uuid().optional(),
  client_id: Joi.string().required(),
  instrument: Joi.string().required(),
  side: Joi.string().valid('buy', 'sell').required(),
  type: Joi.string().valid('limit', 'market').required(),
  price: Joi.number().positive().when('type', {
    is: 'limit',
    then: Joi.required(),
    otherwise: Joi.optional(),
  }),
  quantity: Joi.number().positive().required(),
});

const orderbookQuerySchema = Joi.object({
  instrument: Joi.string().default('BTC-USD'),
  levels: Joi.number().integer().min(1).max(100).default(20),
});

const tradesQuerySchema = Joi.object({
  instrument: Joi.string().optional(),
  limit: Joi.number().integer().min(1).max(1000).default(50),
});

module.exports = {
  orderSchema,
  orderbookQuerySchema,
  tradesQuerySchema,
};
