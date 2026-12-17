import { Router } from 'express';
import { authenticate, authorize, optionalAuth } from '../middleware/auth.middleware.js';
import { validate } from '../validators/validate.middleware.js';
import { create as createVal, update as updateVal } from '../validators/product.validator.js';
import productController from '../controllers/product.controller.js';

const router = Router();

router.get('/', optionalAuth, productController.list);
router.get('/:id', optionalAuth, productController.getById);
router.post('/', authenticate, authorize('admin'), validate(createVal), productController.create);
router.patch('/:id', authenticate, authorize('admin'), validate(updateVal), productController.update);
router.delete('/:id', authenticate, authorize('admin'), productController.softDelete);
router.patch('/:id/restore', authenticate, authorize('admin'), productController.restore);
router.post('/:id/duplicate', authenticate, authorize('admin'), productController.duplicate);
router.patch('/:id/toggle', authenticate, authorize('admin'), productController.toggle);

export default router;
