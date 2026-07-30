const { Router } = require('express');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { validate } = require('../validators/validate.middleware');
const { addItem: addItemVal, updateItem: updateItemVal } = require('../validators/cart.validator');
const cartController = require('../controllers/cart.controller');

const router = Router();

router.get('/', authenticate, authorize('customer'), cartController.getCart);
router.post('/items', authenticate, authorize('customer'), validate(addItemVal), cartController.addItem);
router.patch('/items/:productId', authenticate, authorize('customer'), validate(updateItemVal), cartController.updateItem);
router.delete('/items/:productId', authenticate, authorize('customer'), cartController.removeItem);
router.delete('/', authenticate, authorize('customer'), cartController.clearCart);

module.exports = router;
