const { Router } = require('express');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const dashboardController = require('../controllers/dashboard.controller');

const router = Router();

router.get('/', authenticate, authorize('admin'), dashboardController.getStats);

module.exports = router;
