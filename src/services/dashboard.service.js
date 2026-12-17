import Order from '../models/Order.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import reportService from './report.service.js';

const getStats = async () => {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);

  // Cards
  const [totalCustomers, totalProducts, totalOrders, pendingOrders, lowStockProducts, totalRevenue, todayOrders, todayRevenue] =
    await Promise.all([
      User.countDocuments({ role: 'customer', status: 'active', deletedAt: null }),
      Product.countDocuments({ status: 'active', deletedAt: null }),
      Order.countDocuments(),
      Order.countDocuments({ status: 'pending' }),
      // same rule as stock alerts: 10 or less, out of stock included
      Product.countDocuments({ stockQuantity: { $lte: 10 }, status: 'active', deletedAt: null }),
      Order.aggregate([
        { $match: { status: { $in: ['delivered', 'confirmed', 'processing', 'packed', 'shipped'] } } },
        { $group: { _id: null, total: { $sum: '$total' } } },
      ]),
      Order.countDocuments({ createdAt: { $gte: todayStart, $lt: todayEnd } }),
      Order.aggregate([
        {
          $match: {
            createdAt: { $gte: todayStart, $lt: todayEnd },
            status: { $in: ['delivered', 'confirmed', 'processing', 'packed', 'shipped'] },
          },
        },
        { $group: { _id: null, total: { $sum: '$total' } } },
      ]),
    ]);

  // Monthly sales chart (last 12 months)
  const monthlySales = await Order.aggregate([
    {
      $match: {
        createdAt: { $gte: new Date(now.getFullYear() - 1, now.getMonth(), 1) },
        status: { $in: ['delivered', 'confirmed', 'processing', 'packed', 'shipped'] },
      },
    },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
        total: { $sum: '$total' },
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  // Order trend (last 30 days)
  const last30Days = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const orderTrend = await Order.aggregate([
    {
      $match: {
        createdAt: { $gte: last30Days },
        status: { $nin: ['cancelled', 'returned'] },
      },
    },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        count: { $sum: 1 },
        revenue: { $sum: '$total' },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  // Revenue trend (last 12 months)
  const revenueTrend = await Order.aggregate([
    {
      $match: {
        createdAt: { $gte: new Date(now.getFullYear() - 1, now.getMonth(), 1) },
        status: { $in: ['delivered', 'confirmed', 'processing', 'packed', 'shipped'] },
      },
    },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
        revenue: { $sum: '$total' },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  // Category performance
  const categoryPerformance = await Order.aggregate([
    { $match: { status: { $in: ['delivered', 'confirmed', 'processing', 'packed', 'shipped'] } } },
    { $unwind: '$items' },
    {
      $lookup: {
        from: 'products',
        localField: 'items.product',
        foreignField: '_id',
        as: 'productInfo',
      },
    },
    { $unwind: { path: '$productInfo', preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: 'categories',
        localField: 'productInfo.category',
        foreignField: '_id',
        as: 'categoryInfo',
      },
    },
    { $unwind: { path: '$categoryInfo', preserveNullAndEmptyArrays: true } },
    {
      $group: {
        _id: '$categoryInfo._id',
        categoryName: { $first: '$categoryInfo.name' },
        totalRevenue: { $sum: '$items.total' },
        totalQuantity: { $sum: '$items.quantity' },
      },
    },
    { $sort: { totalRevenue: -1 } },
  ]);

  const topProducts = await reportService.topProducts({ limit: 5 });

  return {
    cards: {
      totalCustomers,
      totalProducts,
      totalOrders,
      pendingOrders,
      lowStockProducts,
      todayOrders,
      revenue: totalRevenue[0]?.total || 0,
      todayRevenue: todayRevenue[0]?.total || 0,
    },
    charts: {
      monthlySales,
      orderTrend,
      revenueTrend,
      categoryPerformance,
      topProducts,
    },
  };
};

export { getStats };
export default { getStats };
