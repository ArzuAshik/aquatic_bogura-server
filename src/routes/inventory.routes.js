import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import inventoryController from '../controllers/inventory.controller.js';

const router = Router();

router.patch('/adjust', authenticate, authorize('admin'), inventoryController.adjustStock);
router.get('/report', authenticate, authorize('admin'), inventoryController.getReport);
router.get('/alerts', authenticate, authorize('admin'), inventoryController.getAlerts);

export default router;
