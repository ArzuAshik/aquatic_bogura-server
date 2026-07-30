const { Router } = require('express');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { validate } = require('../validators/validate.middleware');
const { placeOrder: placeOrderVal, adminCreate: adminCreateVal, updateStatus: updateStatusVal, updateOrder: updateOrderVal } = require('../validators/order.validator');
const orderController = require('../controllers/order.controller');

const router = Router();

// Customer routes
router.post('/', authenticate, authorize('customer'), validate(placeOrderVal), orderController.placeOrder);
router.get('/my', authenticate, authorize('customer'), orderController.myOrders);
router.get('/:id', authenticate, orderController.getById);
router.patch('/:id/cancel', authenticate, authorize('customer'), orderController.cancelOwn);

// Admin routes
router.get('/', authenticate, authorize('admin'), orderController.list);
router.post('/admin', authenticate, authorize('admin'), validate(adminCreateVal), orderController.createForCustomer);
router.patch('/:id', authenticate, authorize('admin'), validate(updateOrderVal), orderController.update);
router.patch('/:id/status', authenticate, authorize('admin'), validate(updateStatusVal), orderController.updateStatus);
router.patch('/:id/cancel', authenticate, authorize('admin'), orderController.cancelByAdmin);
router.get('/:id/invoice', authenticate, authorize('admin'), orderController.printInvoice);

module.exports = router;
