const { body } = require('express-validator');

const placeOrder = [
  body('shippingAddress').optional().isObject(),
  body('shippingAddress.street').optional().trim(),
  body('shippingAddress.city').optional().trim(),
  body('shippingAddress.state').optional().trim(),
  body('shippingAddress.zip').optional().trim(),
  body('shippingAddress.country').optional().trim(),
  body('paymentMethod').optional().trim(),
  body('notes').optional().trim(),
];

const adminCreate = [
  body('customerId').notEmpty().isMongoId().withMessage('Customer ID is required'),
  body('items').isArray({ min: 1 }).withMessage('At least one item required'),
  body('items.*.productId').isMongoId(),
  body('items.*.quantity').isInt({ min: 1 }),
  body('shippingAddress').optional().isObject(),
  body('paymentMethod').optional().trim(),
  body('notes').optional().trim(),
];

const updateStatus = [
  body('status')
    .notEmpty().withMessage('Status is required')
    .isIn(['pending', 'confirmed', 'processing', 'packed', 'shipped', 'delivered', 'cancelled', 'returned'])
    .withMessage('Invalid status'),
];

const updateOrder = [
  body('items').optional().isArray({ min: 1 }),
  body('shippingAddress').optional().isObject(),
  body('paymentMethod').optional().trim(),
  body('notes').optional().trim(),
  body('status').optional().isIn(['pending', 'confirmed', 'processing', 'packed', 'shipped', 'delivered', 'cancelled', 'returned']),
];

module.exports = { placeOrder, adminCreate, updateStatus, updateOrder };
