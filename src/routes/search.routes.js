const { Router } = require('express');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const searchController = require('../controllers/search.controller');

const router = Router();

router.get('/', authenticate, authorize('admin'), searchController.globalSearch);

module.exports = router;
