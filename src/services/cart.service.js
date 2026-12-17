import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import ApiError from '../utils/ApiError.js';

const getCart = async (customerId) => {
  let cart = await Cart.findOne({ customer: customerId }).populate('items.product', 'name slug price discountPrice stockQuantity status thumbnail');
  if (!cart) {
    cart = await Cart.create({ customer: customerId, items: [] });
  }
  // populate gives null for deleted products: drop those lines
  const kept = cart.items.filter((item) => item.product);
  if (kept.length !== cart.items.length) {
    cart.items = kept;
    await cart.save();
  }
  return cart;
};

const addItem = async (customerId, productId, quantity) => {
  const product = await Product.findById(productId);
  if (!product) throw ApiError.notFound('Product not found');
  if (product.status !== 'active') throw ApiError.badRequest('Product is not available');
  if (product.stockQuantity < quantity) {
    throw ApiError.badRequest(`Only ${product.stockQuantity} in stock`);
  }

  let cart = await Cart.findOne({ customer: customerId });
  if (!cart) {
    cart = await Cart.create({ customer: customerId, items: [] });
  }

  const existingItem = cart.items.find(
    (item) => item.product.toString() === productId
  );

  if (existingItem) {
    const newQty = existingItem.quantity + quantity;
    if (newQty > product.stockQuantity) {
      throw ApiError.badRequest(`Only ${product.stockQuantity} in stock`);
    }
    existingItem.quantity = newQty;
  } else {
    cart.items.push({ product: productId, quantity });
  }

  await cart.save();
  await cart.populate('items.product', 'name slug price discountPrice stockQuantity status thumbnail');
  return cart;
};

const updateItem = async (customerId, productId, quantity) => {
  const product = await Product.findById(productId);
  if (!product) throw ApiError.notFound('Product not found');
  if (product.stockQuantity < quantity) {
    throw ApiError.badRequest(`Only ${product.stockQuantity} in stock`);
  }

  const cart = await Cart.findOne({ customer: customerId });
  if (!cart) throw ApiError.notFound('Cart not found');

  const item = cart.items.find(
    (i) => i.product.toString() === productId
  );
  if (!item) throw ApiError.notFound('Item not in cart');

  item.quantity = quantity;
  await cart.save();
  await cart.populate('items.product', 'name slug price discountPrice stockQuantity status thumbnail');
  return cart;
};

const removeItem = async (customerId, productId) => {
  const cart = await Cart.findOne({ customer: customerId });
  if (!cart) throw ApiError.notFound('Cart not found');

  cart.items = cart.items.filter(
    (i) => i.product.toString() !== productId
  );
  await cart.save();
  await cart.populate('items.product', 'name slug price discountPrice stockQuantity status thumbnail');
  return cart;
};

const clearCart = async (customerId) => {
  const cart = await Cart.findOne({ customer: customerId });
  if (!cart) throw ApiError.notFound('Cart not found');

  cart.items = [];
  await cart.save();
  return cart;
};

export { getCart, addItem, updateItem, removeItem, clearCart };
export default { getCart, addItem, updateItem, removeItem, clearCart };
