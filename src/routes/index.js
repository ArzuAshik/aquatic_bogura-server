import { Router } from 'express';
import categoryRoutes from './category.routes.js';
import productRoutes from './product.routes.js';
import imageRoutes from './image.routes.js';
import userRoutes from './user.routes.js';
import cartRoutes from './cart.routes.js';
import orderRoutes from './order.routes.js';
import inventoryRoutes from './inventory.routes.js';
import reportRoutes from './report.routes.js';
import dashboardRoutes from './dashboard.routes.js';
import followupRoutes from './followup.routes.js';
import searchRoutes from './search.routes.js';
import reviewRoutes from './review.routes.js';
import agentRoutes from './agent.routes.js';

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
router.use('/reviews', reviewRoutes);
router.use('/agent', agentRoutes);

export default router;
