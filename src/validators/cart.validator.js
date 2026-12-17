import { body } from 'express-validator';

const addItem = [
  body('productId').notEmpty().withMessage('Product ID is required').isMongoId().withMessage('Invalid product ID'),
  body('quantity').notEmpty().withMessage('Quantity is required').isInt({ min: 1 }).withMessage('Quantity must be at least 1').toInt(),
];

const updateItem = [
  body('quantity').notEmpty().withMessage('Quantity is required').isInt({ min: 1 }).withMessage('Quantity must be at least 1').toInt(),
];

export { addItem, updateItem };
export default { addItem, updateItem };
