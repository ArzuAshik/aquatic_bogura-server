const { Router } = require('express');
const { authenticate, authorize, optionalAuth } = require('../middleware/auth.middleware');
const { validate } = require('../validators/validate.middleware');
const { create: createVal, update: updateVal } = require('../validators/product.validator');
const productController = require('../controllers/product.controller');

const router = Router();

router.get('/', optionalAuth, productController.list);
router.get('/:id', optionalAuth, productController.getById);
router.post('/', authenticate, authorize('admin'), validate(createVal), productController.create);
router.patch('/:id', authenticate, authorize('admin'), validate(updateVal), productController.update);
router.delete('/:id', authenticate, authorize('admin'), productController.softDelete);
router.patch('/:id/restore', authenticate, authorize('admin'), productController.restore);
router.post('/:id/duplicate', authenticate, authorize('admin'), productController.duplicate);
router.patch('/:id/toggle', authenticate, authorize('admin'), productController.toggle);

module.exports = router;
