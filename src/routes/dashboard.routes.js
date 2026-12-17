import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import dashboardController from '../controllers/dashboard.controller.js';

const router = Router();

router.get('/', authenticate, authorize('admin'), dashboardController.getStats);

export default router;
