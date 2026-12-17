import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import searchController from '../controllers/search.controller.js';

const router = Router();

router.get('/', authenticate, authorize('admin'), searchController.globalSearch);

export default router;
