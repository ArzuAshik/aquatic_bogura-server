const { Router } = require('express');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const upload = require('../middleware/upload.middleware');
const imageController = require('../controllers/image.controller');

const router = Router();

router.post(
  '/upload',
  authenticate,
  authorize('admin'),
  upload.array('images', 5),
  imageController.upload
);
router.delete('/:filename', authenticate, authorize('admin'), imageController.deleteImage);

module.exports = router;
