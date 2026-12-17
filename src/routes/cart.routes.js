import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { validate } from '../validators/validate.middleware.js';
import { addItem as addItemVal, updateItem as updateItemVal } from '../validators/cart.validator.js';
import cartController from '../controllers/cart.controller.js';

const router = Router();

router.get('/', authenticate, authorize('customer'), cartController.getCart);
router.post('/items', authenticate, authorize('customer'), validate(addItemVal), cartController.addItem);
router.patch('/items/:productId', authenticate, authorize('customer'), validate(updateItemVal), cartController.updateItem);
router.delete('/items/:productId', authenticate, authorize('customer'), cartController.removeItem);
router.delete('/', authenticate, authorize('customer'), cartController.clearCart);

export default router;
