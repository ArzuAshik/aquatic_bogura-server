import { body } from 'express-validator';

const create = [
  body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 100 }),
  body('description').optional().trim().isLength({ max: 500 }),
  body('parent').optional({ values: 'null' }).isMongoId().withMessage('Invalid parent category'),
  body('sortOrder').optional().isInt({ min: 0 }).withMessage('Sort order must be a positive number'),
  body('status').optional().isIn(['active', 'inactive']).withMessage('Invalid status'),
];

const update = [
  body('name').optional().trim().isLength({ max: 100 }),
  body('description').optional().trim().isLength({ max: 500 }),
  body('parent').optional({ values: 'null' }).isMongoId().withMessage('Invalid parent category'),
  body('sortOrder').optional().isInt({ min: 0 }),
  body('status').optional().isIn(['active', 'inactive']),
];

export { create, update };
export default { create, update };
