import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import reportController from '../controllers/report.controller.js';

const router = Router();

router.get('/sales', authenticate, authorize('admin'), reportController.sales);
router.get('/revenue', authenticate, authorize('admin'), reportController.revenue);
router.get('/profit', authenticate, authorize('admin'), reportController.profit);
router.get('/top-products', authenticate, authorize('admin'), reportController.topProducts);
router.get('/least-products', authenticate, authorize('admin'), reportController.leastProducts);
router.get('/top-customers', authenticate, authorize('admin'), reportController.topCustomers);
router.get('/best-categories', authenticate, authorize('admin'), reportController.bestCategories);
router.get('/export', authenticate, authorize('admin'), reportController.export);

export default router;
