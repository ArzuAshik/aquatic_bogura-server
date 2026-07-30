const { body } = require('express-validator');

const create = [
  body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 200 }),
  body('SKU').trim().notEmpty().withMessage('SKU is required'),
  body('description').optional().trim().isLength({ max: 5000 }),
  body('category').notEmpty().withMessage('Category is required').isMongoId().withMessage('Invalid category'),
  body('brand').optional().trim().isLength({ max: 100 }),
  body('price').notEmpty().withMessage('Price is required').isFloat({ min: 0 }).withMessage('Price must be >= 0'),
  body('discountPrice').optional({ values: 'null' }).isFloat({ min: 0 }),
  body('costPrice').optional({ values: 'null' }).isFloat({ min: 0 }),
  body('stockQuantity').optional().isInt({ min: 0 }).withMessage('Stock must be >= 0'),
  body('unit').optional().trim(),
  body('featured').optional().isBoolean(),
  body('tags').optional().isArray(),
  body('similarProducts').optional().isArray(),
  body('similarProducts.*').isMongoId(),
  body('relatedProducts').optional().isArray(),
  body('relatedProducts.*').isMongoId(),
  body('replacementProduct').optional({ values: 'null' }).isMongoId(),
  body('expectedConsumptionDays').optional({ values: 'null' }).isInt({ min: 1 }),
];

const update = [
  body('name').optional().trim().isLength({ max: 200 }),
  body('SKU').optional().trim(),
  body('description').optional().trim().isLength({ max: 5000 }),
  body('category').optional().isMongoId(),
  body('brand').optional().trim().isLength({ max: 100 }),
  body('price').optional().isFloat({ min: 0 }),
  body('discountPrice').optional({ values: 'null' }).isFloat({ min: 0 }),
  body('costPrice').optional({ values: 'null' }).isFloat({ min: 0 }),
  body('stockQuantity').optional().isInt({ min: 0 }),
  body('unit').optional().trim(),
  body('featured').optional().isBoolean(),
  body('tags').optional().isArray(),
  body('similarProducts').optional().isArray(),
  body('similarProducts.*').isMongoId(),
  body('relatedProducts').optional().isArray(),
  body('relatedProducts.*').isMongoId(),
  body('replacementProduct').optional({ values: 'null' }).isMongoId(),
  body('expectedConsumptionDays').optional({ values: 'null' }).isInt({ min: 1 }),
];

module.exports = { create, update };
