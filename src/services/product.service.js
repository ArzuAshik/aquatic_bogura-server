const Product = require('../models/Product');
const ApiError = require('../utils/ApiError');

const create = async (data) => {
  const product = await Product.create(data);
  return product;
};

const list = async ({
  category, brand, minPrice, maxPrice, availability,
  search, status = 'active', featured,
  page = 1, limit = 20, sort = '-createdAt',
} = {}) => {
  const filter = { deletedAt: null };

  if (status) filter.status = status;
  if (featured !== undefined) filter.featured = featured;
  if (category) filter.category = category;
  if (brand) filter.brand = { $regex: brand, $options: 'i' };

  if (minPrice || maxPrice) {
    filter.price = {};
    if (minPrice) filter.price.$gte = parseFloat(minPrice);
    if (maxPrice) filter.price.$lte = parseFloat(maxPrice);
  }

  if (availability === 'inStock') filter.stockQuantity = { $gt: 0 };
  if (availability === 'outOfStock') filter.stockQuantity = { $lte: 0 };

  if (search) {
    filter.$text = { $search: search };
  }

  const total = await Product.countDocuments(filter);
  const products = await Product.find(filter)
    .populate('category', 'name slug')
    .populate('similarProducts', 'name slug thumbnail price')
    .populate('relatedProducts', 'name slug thumbnail price')
    .populate('replacementProduct', 'name slug thumbnail price')
    .sort(sort)
    .skip((page - 1) * limit)
    .limit(limit);

  return { products, total, page, limit };
};

const getById = async (id) => {
  const product = await Product.findById(id)
    .populate('category', 'name slug')
    .populate('similarProducts', 'name slug thumbnail price discountPrice')
    .populate('relatedProducts', 'name slug thumbnail price discountPrice')
    .populate('replacementProduct', 'name slug thumbnail price discountPrice');
  if (!product) throw ApiError.notFound('Product not found');
  return product;
};

const update = async (id, data) => {
  const product = await Product.findByIdAndUpdate(id, data, {
    new: true,
    runValidators: true,
  });
  if (!product) throw ApiError.notFound('Product not found');
  return product;
};

const softDelete = async (id) => {
  const product = await Product.findById(id);
  if (!product) throw ApiError.notFound('Product not found');
  product.deletedAt = new Date();
  product.status = 'deleted';
  await product.save();
  return product;
};

const restore = async (id) => {
  const product = await Product.findOne({ _id: id, deletedAt: { $ne: null } });
  if (!product) throw ApiError.notFound('Deleted product not found');
  product.deletedAt = null;
  product.status = 'active';
  await product.save();
  return product;
};

const duplicate = async (id) => {
  const original = await Product.findById(id);
  if (!original) throw ApiError.notFound('Product not found');

  const dupData = original.toObject();
  delete dupData._id;
  delete dupData.__v;
  delete dupData.createdAt;
  delete dupData.updatedAt;
  delete dupData.deletedAt;
  dupData.name = `${dupData.name} (Copy)`;
  dupData.SKU = `${dupData.SKU}-COPY-${Date.now()}`;
  dupData.slug = undefined; // auto-generate

  const product = await Product.create(dupData);
  return product;
};

const toggle = async (id) => {
  const product = await Product.findById(id);
  if (!product) throw ApiError.notFound('Product not found');
  product.status = product.status === 'active' ? 'inactive' : 'active';
  await product.save();
  return product;
};

module.exports = { create, list, getById, update, softDelete, restore, duplicate, toggle };
