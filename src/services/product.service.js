import mongoose from 'mongoose';
import Product from '../models/Product.js';
import ApiError from '../utils/ApiError.js';
import { thumbnailFrom } from './image.service.js';

// Thumbnail always follows the first image.
const withThumbnail = async (data) => {
  if (data.images !== undefined) data.thumbnail = await thumbnailFrom(data.images[0]);
  return data;
};

const create = async (data) => {
  const product = await Product.create(await withThumbnail(data));
  return product;
};

// Public sorts only: sorting by a hidden field (costPrice) would reveal its order.
const PUBLIC_SORTS = ['createdAt', 'price', 'discountPrice', 'name', 'soldCount'];

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// The public sees active products only, without cost prices.
// Admins see any status: '' = all not deleted, 'deleted' = the bin.
const list = async ({
  isAdmin = false,
  category, brand, minPrice, maxPrice, availability,
  search, status, featured,
  page = 1, limit = 20, sort = '-createdAt',
} = {}) => {
  if (!isAdmin) {
    status = 'active';
    if (!PUBLIC_SORTS.includes(String(sort).replace(/^-/, ''))) sort = '-createdAt';
  }
  const filter = status === 'deleted' ? { deletedAt: { $ne: null } } : { deletedAt: null };

  if (status && status !== 'deleted') filter.status = status;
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
    // regex, not $text, so part of a word ("Thermo") matches too
    const rx = { $regex: escapeRegex(search), $options: 'i' };
    filter.$or = [{ name: rx }, { SKU: rx }, { brand: rx }, { tags: rx }];
  }

  const total = await Product.countDocuments(filter);
  const products = await Product.find(filter)
    .select(isAdmin ? '-images' : '-images -costPrice') // full images are heavy base64; lists use thumbnail
    .populate('category', 'name slug')
    .populate('similarProducts', 'name slug thumbnail price')
    .populate('relatedProducts', 'name slug thumbnail price')
    .populate('replacementProduct', 'name slug thumbnail price')
    .sort(sort)
    .skip((page - 1) * limit)
    .limit(limit);

  return { products, total, page, limit };
};

const getById = async (idOrSlug, { isAdmin = false } = {}) => {
  // Shop links use the slug, admin pages use the id.
  const filter = mongoose.isValidObjectId(idOrSlug) ? { _id: idOrSlug } : { slug: idOrSlug };
  if (!isAdmin) filter.status = 'active';
  const product = await Product.findOne(filter)
    .select(isAdmin ? '' : '-costPrice')
    .populate('category', 'name slug')
    .populate('similarProducts', 'name slug thumbnail price discountPrice')
    .populate('relatedProducts', 'name slug thumbnail price discountPrice')
    .populate('replacementProduct', 'name slug thumbnail price discountPrice');
  if (!product) throw ApiError.notFound('Product not found');
  return product;
};

const update = async (id, data) => {
  // Load + save (not findByIdAndUpdate) so validators that compare fields,
  // like discountPrice < price, see the whole document.
  const product = await Product.findById(id);
  if (!product) throw ApiError.notFound('Product not found');
  product.set(await withThumbnail(data));
  await product.save();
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

export { create, list, getById, update, softDelete, restore, duplicate, toggle };
export default { create, list, getById, update, softDelete, restore, duplicate, toggle };
