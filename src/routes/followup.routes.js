const { Router } = require('express');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const followupController = require('../controllers/followup.controller');

const router = Router();

router.get('/', authenticate, authorize('admin'), followupController.list);
router.patch('/:id/contact', authenticate, authorize('admin'), followupController.markContacted);
router.patch('/:id/snooze', authenticate, authorize('admin'), followupController.snooze);
router.post('/:id/notes', authenticate, authorize('admin'), followupController.addNote);

module.exports = router;
