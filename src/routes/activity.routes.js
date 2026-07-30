const { Router } = require('express');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const activityController = require('../controllers/activity.controller');

const router = Router();

router.get('/', authenticate, authorize('admin'), activityController.list);

module.exports = router;
