const { Router } = require('express');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { validate } = require('../validators/validate.middleware');
const { create: createVal, update: updateVal } = require('../validators/category.validator');
const categoryController = require('../controllers/category.controller');

const router = Router();

router.get('/', categoryController.list);
router.get('/:id', categoryController.getById);
router.post('/', authenticate, authorize('admin'), validate(createVal), categoryController.create);
router.patch('/reorder', authenticate, authorize('admin'), categoryController.reorder);
router.patch('/:id', authenticate, authorize('admin'), validate(updateVal), categoryController.update);
router.delete('/:id', authenticate, authorize('admin'), categoryController.deleteCategory);
router.patch('/:id/toggle', authenticate, authorize('admin'), categoryController.toggle);

module.exports = router;
