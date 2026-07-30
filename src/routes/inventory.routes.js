const { Router } = require('express');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const inventoryController = require('../controllers/inventory.controller');

const router = Router();

router.patch('/adjust', authenticate, authorize('admin'), inventoryController.adjustStock);
router.get('/history', authenticate, authorize('admin'), inventoryController.getHistory);
router.get('/report', authenticate, authorize('admin'), inventoryController.getReport);
router.get('/alerts', authenticate, authorize('admin'), inventoryController.getAlerts);

module.exports = router;
