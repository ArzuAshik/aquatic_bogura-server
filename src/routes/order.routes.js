import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { validate } from '../validators/validate.middleware.js';
import { placeOrder as placeOrderVal, adminCreate as adminCreateVal, updateStatus as updateStatusVal, updateOrder as updateOrderVal } from '../validators/order.validator.js';
import orderController from '../controllers/order.controller.js';

const router = Router();

// Customer routes
router.post('/', authenticate, authorize('customer'), validate(placeOrderVal), orderController.placeOrder);
router.get('/my', authenticate, authorize('customer'), orderController.myOrders);
router.get('/:id', authenticate, orderController.getById);
router.patch('/:id/cancel', authenticate, authorize('customer', 'admin'), orderController.cancel);

// Admin routes
router.get('/', authenticate, authorize('admin'), orderController.list);
router.post('/admin', authenticate, authorize('admin'), validate(adminCreateVal), orderController.createForCustomer);
router.patch('/:id', authenticate, authorize('admin'), validate(updateOrderVal), orderController.update);
router.patch('/:id/status', authenticate, authorize('admin'), validate(updateStatusVal), orderController.updateStatus);
router.get('/:id/invoice', authenticate, authorize('admin'), orderController.printInvoice);

export default router;
