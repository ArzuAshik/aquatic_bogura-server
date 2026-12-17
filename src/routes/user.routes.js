import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { validate } from '../validators/validate.middleware.js';
import { updateProfile as updateProfileVal, create as createVal, update as updateVal } from '../validators/user.validator.js';
import userController from '../controllers/user.controller.js';

const router = Router();

// Customer routes
router.get('/profile', authenticate, authorize('customer'), userController.getProfile);
router.patch('/profile', authenticate, authorize('customer'), validate(updateProfileVal), userController.updateProfile);
router.get('/orders', authenticate, authorize('customer'), userController.myOrders);
router.get('/dashboard', authenticate, authorize('customer'), userController.dashboard);

// Admin routes
router.get('/', authenticate, authorize('admin'), userController.list);
router.post('/', authenticate, authorize('admin'), validate(createVal), userController.create);
router.get('/:id', authenticate, authorize('admin'), userController.getById);
router.patch('/:id', authenticate, authorize('admin'), validate(updateVal), userController.update);
router.delete('/:id', authenticate, authorize('admin'), userController.softDelete);
router.patch('/:id/activate', authenticate, authorize('admin'), userController.activate);
router.patch('/:id/deactivate', authenticate, authorize('admin'), userController.deactivate);
router.get('/:id/orders', authenticate, authorize('admin'), userController.customerOrders);

export default router;
