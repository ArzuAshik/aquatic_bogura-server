import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import upload from '../middleware/upload.middleware.js';
import imageController from '../controllers/image.controller.js';

const router = Router();

router.post(
  '/upload',
  authenticate,
  authorize('admin'),
  upload.array('images', 5),
  imageController.upload
);

export default router;
