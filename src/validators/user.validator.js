import { body } from 'express-validator';

const updateProfile = [
  body('name').optional().trim().isLength({ min: 2, max: 100 }),
  body('phone').optional().trim(),
  body('avatar').optional().trim(),
  body('addresses').optional().isArray(),
  body('addresses.*.label').optional().trim(),
  body('addresses.*.street').optional().trim(),
  body('addresses.*.city').optional().trim(),
  body('addresses.*.state').optional().trim(),
  body('addresses.*.zip').optional().trim(),
  body('addresses.*.country').optional().trim(),
  body('addresses.*.isDefault').optional().isBoolean(),
];

const create = [
  body('name').trim().notEmpty().withMessage('Name is required').isLength({ min: 2, max: 100 }),
  body('email').trim().notEmpty().withMessage('Email is required').isEmail().normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required').isLength({ min: 6 }),
  body('phone').optional().trim(),
  body('role').optional().isIn(['customer', 'admin']).withMessage('Invalid role'),
  body('status').optional().isIn(['active', 'inactive']),
];

const update = [
  body('name').optional().trim().isLength({ min: 2, max: 100 }),
  body('email').optional().trim().isEmail().normalizeEmail(),
  body('phone').optional().trim(),
  body('status').optional().isIn(['active', 'inactive']),
  body('role').optional().isIn(['customer', 'admin']),
];

export { updateProfile, create, update };
export default { updateProfile, create, update };
