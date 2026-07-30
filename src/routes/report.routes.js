const { Router } = require('express');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const reportController = require('../controllers/report.controller');

const router = Router();

router.get('/sales', authenticate, authorize('admin'), reportController.sales);
router.get('/revenue', authenticate, authorize('admin'), reportController.revenue);
router.get('/profit', authenticate, authorize('admin'), reportController.profit);
router.get('/top-products', authenticate, authorize('admin'), reportController.topProducts);
router.get('/least-products', authenticate, authorize('admin'), reportController.leastProducts);
router.get('/top-customers', authenticate, authorize('admin'), reportController.topCustomers);
router.get('/best-categories', authenticate, authorize('admin'), reportController.bestCategories);
router.get('/export', authenticate, authorize('admin'), reportController.export);

module.exports = router;
