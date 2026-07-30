const User = require('../models/User');
const Order = require('../models/Order');
const ApiError = require('../utils/ApiError');
const { getAuth } = require('../lib/auth');

// Customer: own profile
const getProfile = async (userId) => {
  const user = await User.findById(userId);
  if (!user) throw ApiError.notFound('User not found');
  return user;
};

const updateProfile = async (userId, data) => {
  const allowedFields = ['name', 'phone', 'avatar', 'addresses'];
  const updates = {};
  for (const key of allowedFields) {
    if (data[key] !== undefined) updates[key] = data[key];
  }

  const user = await User.findByIdAndUpdate(userId, updates, {
    new: true,
    runValidators: true,
  });
  if (!user) throw ApiError.notFound('User not found');
  return user;
};

const myOrders = async (userId, { page = 1, limit = 20 } = {}) => {
  const total = await Order.countDocuments({ customer: userId });
  const orders = await Order.find({ customer: userId })
    .populate('items.product', 'name slug thumbnail')
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);
  return { orders, total, page, limit };
};

// Admin: customer management
const list = async ({ search, status, page = 1, limit = 20 } = {}) => {
  const filter = { role: 'customer', deletedAt: null };
  if (status) filter.status = status;
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { phone: { $regex: search, $options: 'i' } },
    ];
  }

  const total = await User.countDocuments(filter);
  const users = await User.find(filter)
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);

  return { users, total, page, limit };
};

const create = async (data) => {
  const existing = await User.findOne({ email: data.email });
  if (existing) throw ApiError.conflict('Email already registered');

  const auth = getAuth();
  if (auth) {
    // Create via better-auth so password is properly hashed
    await auth.api.signUpEmail({
      body: {
        name: data.name,
        email: data.email,
        password: data.password,
        phone: data.phone || '',
      },
    });
    // databaseHooks creates our Mongoose User; fetch it
    const user = await User.findOne({ email: data.email });
    if (!user) throw ApiError.internal('User sync failed');

    // Apply admin-set role/status after creation
    if (data.role) {
      user.role = data.role;
      await user.save();
    }
    return user;
  }

  // Fallback: create directly if better-auth not initialized
  const user = await User.create(data);
  return user;
};

const getById = async (id) => {
  const user = await User.findOne({ _id: id, deletedAt: null });
  if (!user) throw ApiError.notFound('User not found');
  return user;
};

const update = async (id, data) => {
  const user = await User.findByIdAndUpdate(id, data, {
    new: true,
    runValidators: true,
  });
  if (!user) throw ApiError.notFound('User not found');
  return user;
};

const softDelete = async (id) => {
  const user = await User.findById(id);
  if (!user) throw ApiError.notFound('User not found');
  if (user.role === 'admin') throw ApiError.badRequest('Cannot delete admin users');
  user.deletedAt = new Date();
  user.status = 'inactive';
  await user.save();
  return user;
};

const activate = async (id) => {
  const user = await User.findById(id);
  if (!user) throw ApiError.notFound('User not found');
  user.status = 'active';
  await user.save();
  return user;
};

const deactivate = async (id) => {
  const user = await User.findById(id);
  if (!user) throw ApiError.notFound('User not found');
  if (user.role === 'admin') throw ApiError.badRequest('Cannot deactivate admin users');
  user.status = 'inactive';
  await user.save();
  return user;
};

const customerOrders = async (customerId, { page = 1, limit = 20 } = {}) => {
  const total = await Order.countDocuments({ customer: customerId });
  const orders = await Order.find({ customer: customerId })
    .populate('items.product', 'name slug thumbnail')
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);
  return { orders, total, page, limit };
};

module.exports = {
  getProfile, updateProfile, myOrders,
  list, create, getById, update, softDelete, activate, deactivate, customerOrders,
};
