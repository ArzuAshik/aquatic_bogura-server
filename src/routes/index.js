const { Router } = require('express');
const categoryRoutes = require('./category.routes');
const productRoutes = require('./product.routes');
const imageRoutes = require('./image.routes');
const userRoutes = require('./user.routes');
const cartRoutes = require('./cart.routes');
const orderRoutes = require('./order.routes');
const inventoryRoutes = require('./inventory.routes');
const reportRoutes = require('./report.routes');
const dashboardRoutes = require('./dashboard.routes');
const followupRoutes = require('./followup.routes');
const searchRoutes = require('./search.routes');
const notificationRoutes = require('./notification.routes');
const activityRoutes = require('./activity.routes');
const reviewRoutes = require('./review.routes');
const agentRoutes = require('./agent.routes');

const router = Router();

router.use('/categories', categoryRoutes);
router.use('/products', productRoutes);
router.use('/images', imageRoutes);
router.use('/users', userRoutes);
router.use('/cart', cartRoutes);
router.use('/orders', orderRoutes);
router.use('/inventory', inventoryRoutes);
router.use('/reports', reportRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/followups', followupRoutes);
router.use('/search', searchRoutes);
router.use('/notifications', notificationRoutes);
router.use('/activities', activityRoutes);
router.use('/reviews', reviewRoutes);
router.use('/agent', agentRoutes);

module.exports = router;
