import Product from '../models/Product.js';
import ApiError from '../utils/ApiError.js';

const adjustStock = async (productId, quantity, reason, adminId) => {
  const product = await Product.findById(productId);
  if (!product) throw ApiError.notFound('Product not found');

  const oldStock = product.stockQuantity;
  product.stockQuantity += quantity;
  if (product.stockQuantity < 0) {
    throw ApiError.badRequest('Insufficient stock — adjustment would cause negative stock');
  }
  await product.save();

  return product;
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

export { adjustStock, getReport, getAlerts };
export default { adjustStock, getReport, getAlerts };
