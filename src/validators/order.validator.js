import { body } from 'express-validator';

const placeOrder = [
  body('shippingAddress').isObject().withMessage('Shipping address is required'),
  body('shippingAddress.street').trim().notEmpty().withMessage('Street is required'),
  body('shippingAddress.city').trim().notEmpty().withMessage('City is required'),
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
  body('items.*.quantity').isInt({ min: 1 }).toInt(),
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
  body('discount').optional().isFloat({ min: 0 }).toFloat(),
  body('shipping').optional().isFloat({ min: 0 }).toFloat(),
  body('shippingAddress').optional().isObject(),
  body('paymentMethod').optional().trim(),
  body('notes').optional().trim(),
];

export { placeOrder, adminCreate, updateStatus, updateOrder };
export default { placeOrder, adminCreate, updateStatus, updateOrder };
