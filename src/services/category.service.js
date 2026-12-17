import Category from '../models/Category.js';
import Product from '../models/Product.js';
import ApiError from '../utils/ApiError.js';

const create = async (data) => {
  const category = await Category.create(data);
  return category;
};

const list = async ({ status, page = 1, limit = 50 } = {}) => {
  const filter = {};
  if (status) filter.status = status;

  const total = await Category.countDocuments(filter);
  const categories = await Category.find(filter)
    .populate('parent', 'name slug')
    .sort({ sortOrder: 1, name: 1 })
    .skip((page - 1) * limit)
    .limit(limit);

  return { categories, total, page, limit };
};

const getById = async (id) => {
  const category = await Category.findById(id).populate('parent', 'name slug');
  if (!category) throw ApiError.notFound('Category not found');
  return category;
};

const update = async (id, data) => {
  const category = await Category.findByIdAndUpdate(id, data, {
    new: true,
    runValidators: true,
  });
  if (!category) throw ApiError.notFound('Category not found');
  return category;
};

const deleteCategory = async (id) => {
  const category = await Category.findById(id);
  if (!category) throw ApiError.notFound('Category not found');

  // Check if category has products
  const productCount = await Product.countDocuments({ category: id, deletedAt: null });
  if (productCount > 0) {
    throw ApiError.badRequest('Cannot delete category with associated products');
  }

  await Category.findByIdAndDelete(id);
  return category;
};

const reorder = async (items) => {
  // items: [{ id or _id, sortOrder }]
  const ops = items.map(({ id, _id, sortOrder }) => ({
    updateOne: { filter: { _id: id || _id }, update: { sortOrder } },
  }));
  await Category.bulkWrite(ops);
  return Category.find().sort({ sortOrder: 1 });
};

const toggle = async (id) => {
  const category = await Category.findById(id);
  if (!category) throw ApiError.notFound('Category not found');
  category.status = category.status === 'active' ? 'inactive' : 'active';
  await category.save();
  return category;
};

export { create, list, getById, update, deleteCategory, reorder, toggle };
export default { create, list, getById, update, deleteCategory, reorder, toggle };
