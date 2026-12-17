import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import followupController from '../controllers/followup.controller.js';

const router = Router();

router.get('/', authenticate, authorize('admin'), followupController.list);
router.patch('/:id/contact', authenticate, authorize('admin'), followupController.markContacted);
router.patch('/:id/snooze', authenticate, authorize('admin'), followupController.snooze);
router.post('/:id/notes', authenticate, authorize('admin'), followupController.addNote);

export default router;
