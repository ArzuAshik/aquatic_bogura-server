const Product = require('../models/Product');
const ActivityLog = require('../models/ActivityLog');
const Notification = require('../models/Notification');
const ApiError = require('../utils/ApiError');

const adjustStock = async (productId, quantity, reason, adminId) => {
  const product = await Product.findById(productId);
  if (!product) throw ApiError.notFound('Product not found');

  const oldStock = product.stockQuantity;
  product.stockQuantity += quantity;
  if (product.stockQuantity < 0) {
    throw ApiError.badRequest('Insufficient stock — adjustment would cause negative stock');
  }
  await product.save();

  await ActivityLog.create({
    actor: adminId,
    action: 'stockAdjustment',
    target: product._id,
    targetModel: 'Product',
    description: `Stock adjusted for "${product.name}" by ${quantity > 0 ? '+' : ''}${quantity} (reason: ${reason || 'manual'})`,
    changes: { from: oldStock, to: product.stockQuantity, difference: quantity, reason },
  });

  // Check low stock alert
  if (product.stockQuantity > 0 && product.stockQuantity <= 10) {
    await Notification.create({
      recipient: null,
      type: 'lowStock',
      title: 'Low Stock Alert',
      message: `"${product.name}" has only ${product.stockQuantity} units left`,
      data: { productId: product._id, stock: product.stockQuantity },
    });
  }

  return product;
};

const getHistory = async ({ productId, page = 1, limit = 50 } = {}) => {
  const filter = { action: 'stockAdjustment' };
  if (productId) filter.target = productId;

  const total = await ActivityLog.countDocuments(filter);
  const logs = await ActivityLog.find(filter)
    .populate('actor', 'name email')
    .populate('target')
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);

  return { logs, total, page, limit };
};

const getReport = async () => {
  const products = await Product.find({ deletedAt: null })
    .populate('category', 'name')
    .select('name SKU stockQuantity category price costPrice status')
    .sort({ stockQuantity: 1 });

  const totalProducts = products.length;
  const totalStock = products.reduce((sum, p) => sum + p.stockQuantity, 0);
  const lowStock = products.filter((p) => p.stockQuantity > 0 && p.stockQuantity <= 10);
  const outOfStock = products.filter((p) => p.stockQuantity === 0);
  const totalValue = products.reduce((sum, p) => sum + p.stockQuantity * (p.costPrice || p.price), 0);

  return {
    summary: { totalProducts, totalStock, lowStockCount: lowStock.length, outOfStockCount: outOfStock.length, totalValue },
    lowStock,
    outOfStock,
    allProducts: products,
  };
};

const getAlerts = async () => {
  const lowStock = await Product.find({ stockQuantity: { $gt: 0, $lte: 10 }, status: 'active', deletedAt: null })
    .select('name SKU stockQuantity unit thumbnail')
    .sort({ stockQuantity: 1 });

  const outOfStock = await Product.find({ stockQuantity: { $lte: 0 }, status: 'active', deletedAt: null })
    .select('name SKU stockQuantity unit thumbnail')
    .sort({ name: 1 });

  return { lowStock, outOfStock };
};

module.exports = { adjustStock, getHistory, getReport, getAlerts };
