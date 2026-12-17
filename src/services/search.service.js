import Product from '../models/Product.js';
import User from '../models/User.js';
import Order from '../models/Order.js';
import Category from '../models/Category.js';

const globalSearch = async ({ q, type, page = 1, limit = 20 } = {}) => {
  if (!q || q.trim().length === 0) {
    return { results: [], total: 0 };
  }

  const query = q.trim();
  const regex = { $regex: query, $options: 'i' };
  const skip = (page - 1) * limit;
  const results = {};
  let total = 0;

  if (!type || type === 'products') {
    const filter = {
      deletedAt: null,
      $or: [
        { name: regex },
        { SKU: regex },
        { brand: regex },
        { tags: regex },
      ],
    };
    const [items, count] = await Promise.all([
      Product.find(filter).select('name slug SKU price thumbnail stockQuantity status').limit(limit).skip(skip),
      Product.countDocuments(filter),
    ]);
    if (items.length > 0) {
      results.products = items;
      total += count;
    }
  }

  if (!type || type === 'customers') {
    const filter = {
      role: 'customer',
      deletedAt: null,
      $or: [
        { name: regex },
        { email: regex },
        { phone: regex },
      ],
    };
    const [items, count] = await Promise.all([
      User.find(filter).select('name email phone status avatar').limit(limit).skip(skip),
      User.countDocuments(filter),
    ]);
    if (items.length > 0) {
      results.customers = items;
      total += count;
    }
  }

  if (!type || type === 'orders') {
    const filter = {
      $or: [
        { orderNumber: regex },
      ],
    };
    const [items, count] = await Promise.all([
      Order.find(filter).populate('customer', 'name email').limit(limit).skip(skip),
      Order.countDocuments(filter),
    ]);
    if (items.length > 0) {
      results.orders = items;
      total += count;
    }
  }

  if (!type || type === 'categories') {
    const filter = {
      $or: [
        { name: regex },
        { description: regex },
      ],
    };
    const [items, count] = await Promise.all([
      Category.find(filter).select('name slug description status').limit(limit).skip(skip),
      Category.countDocuments(filter),
    ]);
    if (items.length > 0) {
      results.categories = items;
      total += count;
    }
  }

  return { results, total, query, page };
};

export { globalSearch };
export default { globalSearch };
