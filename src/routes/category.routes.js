import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { validate } from '../validators/validate.middleware.js';
import { create as createVal, update as updateVal } from '../validators/category.validator.js';
import categoryController from '../controllers/category.controller.js';

const router = Router();

router.get('/', categoryController.list);
router.get('/:id', categoryController.getById);
router.post('/', authenticate, authorize('admin'), validate(createVal), categoryController.create);
router.patch('/reorder', authenticate, authorize('admin'), categoryController.reorder);
router.patch('/:id', authenticate, authorize('admin'), validate(updateVal), categoryController.update);
router.delete('/:id', authenticate, authorize('admin'), categoryController.deleteCategory);
router.patch('/:id/toggle', authenticate, authorize('admin'), categoryController.toggle);

export default router;
