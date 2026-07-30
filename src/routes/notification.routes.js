const { Router } = require('express');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const notificationController = require('../controllers/notification.controller');

const router = Router();

router.get('/', authenticate, authorize('admin'), notificationController.list);
router.patch('/:id/read', authenticate, authorize('admin'), notificationController.markRead);
router.patch('/read-all', authenticate, authorize('admin'), notificationController.markAllRead);

module.exports = router;
