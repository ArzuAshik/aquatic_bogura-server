const Order = require('../models/Order');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const User = require('../models/User');
const FollowUp = require('../models/FollowUp');
const Notification = require('../models/Notification');
const ActivityLog = require('../models/ActivityLog');
const ApiError = require('../utils/ApiError');
const env = require('../config/env');

const placeOrder = async (customerId, { shippingAddress, paymentMethod, notes } = {}) => {
  const cart = await Cart.findOne({ customer: customerId }).populate('items.product');
  if (!cart || cart.items.length === 0) {
    throw ApiError.badRequest('Cart is empty');
  }

  // Validate all items
  const items = [];
  let subtotal = 0;

  for (const cartItem of cart.items) {
    const product = cartItem.product;
    if (!product) {
      throw ApiError.badRequest('A product in your cart was removed from the shop. Remove it from your cart and try again.');
    }
    if (product.status !== 'active') {
      throw ApiError.badRequest(`"${product.name}" is not available. Remove it from your cart and try again.`);
    }
    if (product.stockQuantity < cartItem.quantity) {
      throw ApiError.badRequest(`"${product.name}" only ${product.stockQuantity} in stock`);
    }

    const price = product.discountPrice || product.price;
    const total = price * cartItem.quantity;
    subtotal += total;

    items.push({
      product: product._id,
      name: product.name,
      SKU: product.SKU,
      quantity: cartItem.quantity,
      price: product.price,
      discountPrice: product.discountPrice,
      total,
    });
  }

  const order = await Order.create({
    customer: customerId,
    items,
    subtotal,
    total: subtotal,
    shippingAddress,
    paymentMethod: paymentMethod || 'cash',
    notes,
  });

  // Clear cart
  cart.items = [];
  await cart.save();

  // Create notification for admin
  await Notification.create({
    recipient: null, // all admins — queried by type
    type: 'newOrder',
    title: 'New Order',
    message: `Order ${order.orderNumber} placed`,
    data: { orderId: order._id, orderNumber: order.orderNumber },
  });

  return order;
};

// Customer: list own orders
const myOrders = async (customerId, { status, page = 1, limit = 20 } = {}) => {
  const filter = { customer: customerId, ...(status && { status }) };
  const total = await Order.countDocuments(filter);
  const orders = await Order.find(filter)
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);
  return { orders, total, page, limit };
};

// Get by ID (customer gets own, admin gets any)
const getById = async (id, user) => {
  const query = { _id: id };
  if (user.role === 'customer') query.customer = user._id;

  const order = await Order.findOne(query)
    .populate('customer', 'name email phone')
    .populate('items.product', 'name slug thumbnail');
  if (!order) throw ApiError.notFound('Order not found');
  return order;
};

// Customer cancel (pending only)
const cancelOwn = async (id, customerId) => {
  const order = await Order.findOne({ _id: id, customer: customerId });
  if (!order) throw ApiError.notFound('Order not found');
  if (order.status !== 'pending') {
    throw ApiError.badRequest('Only pending orders can be cancelled');
  }

  order.status = 'cancelled';
  order.$locals.actor = customerId;
  await order.save();

  return order;
};

// Admin: create order for customer
const createForCustomer = async (data) => {
  const { customerId, items: itemData, shippingAddress, paymentMethod, notes } = data;
  const customer = await User.findOne({ _id: customerId, role: 'customer', deletedAt: null });
  if (!customer) throw ApiError.notFound('Customer not found');

  const orderItems = [];
  let subtotal = 0;

  for (const item of itemData) {
    const product = await Product.findById(item.productId);
    if (!product) throw ApiError.notFound(`Product ${item.productId} not found`);
    if (product.stockQuantity < item.quantity) {
      throw ApiError.badRequest(`"${product.name}" only ${product.stockQuantity} in stock`);
    }

    const price = product.discountPrice || product.price;
    const total = price * item.quantity;
    subtotal += total;

    orderItems.push({
      product: product._id,
      name: product.name,
      SKU: product.SKU,
      quantity: item.quantity,
      price: product.price,
      discountPrice: product.discountPrice,
      total,
    });
  }

  const order = await Order.create({
    customer: customerId,
    items: orderItems,
    subtotal,
    total: subtotal,
    shippingAddress,
    paymentMethod: paymentMethod || 'cash',
    notes,
  });

  return order;
};

// Admin: update order
const update = async (id, data) => {
  const order = await Order.findById(id);
  if (!order) throw ApiError.notFound('Order not found');

  // Status changes go through updateStatus so stock stays correct.
  if (data.items !== undefined && order.status !== 'pending') {
    throw ApiError.badRequest('Items can only be changed while the order is pending');
  }

  const allowedFields = ['items', 'shippingAddress', 'paymentMethod', 'notes', 'discount', 'shipping'];
  for (const key of allowedFields) {
    if (data[key] !== undefined) {
      if (key === 'items') {
        // Recalculate totals if items change
        let subtotal = 0;
        const updatedItems = data.items.map((item) => {
          const total = (item.discountPrice || item.price || 0) * item.quantity;
          subtotal += total;
          return {
            product: item.productId || item.product,
            name: item.name,
            SKU: item.SKU,
            quantity: item.quantity,
            price: item.price,
            discountPrice: item.discountPrice,
            total,
          };
        });
        order.items = updatedItems;
        order.subtotal = subtotal;
      } else {
        order[key] = data[key];
      }
    }
  }
  order.total = order.subtotal + (order.shipping || 0) - (order.discount || 0);

  await order.save();
  return order;
};

// Admin: update status (with stock management)
const updateStatus = async (id, newStatus, adminId) => {
  const order = await Order.findById(id);
  if (!order) throw ApiError.notFound('Order not found');

  const oldStatus = order.status;

  // Validate transition
  const validTransitions = {
    pending: ['confirmed', 'cancelled'],
    confirmed: ['processing', 'cancelled'],
    processing: ['packed', 'cancelled'],
    packed: ['shipped'],
    shipped: ['delivered'],
    delivered: ['returned'],
    cancelled: [],
    returned: [],
  };

  if (!validTransitions[oldStatus]?.includes(newStatus)) {
    throw ApiError.badRequest(`Cannot transition from ${oldStatus} to ${newStatus}`);
  }

  // Stock management (reduce first: fails without changing the order)
  if (newStatus === 'confirmed') {
    await handleStockReduce(order);
  }
  if (['cancelled', 'returned'].includes(newStatus)) {
    await handleStockRestore(order, oldStatus);
  }

  order.status = newStatus;
  order.$locals.actor = adminId; // recorded in statusHistory
  await order.save();

  // Follow-up creation on delivery
  if (newStatus === 'delivered') {
    await createFollowUps(order);
  }

  // Activity log
  await ActivityLog.create({
    actor: adminId,
    action: 'orderStatusChange',
    target: order._id,
    targetModel: 'Order',
    description: `Order ${order.orderNumber} status changed from ${oldStatus} to ${newStatus}`,
    changes: { from: oldStatus, to: newStatus },
  });

  // Notification for cancellation
  if (newStatus === 'cancelled') {
    await Notification.create({
      recipient: null,
      type: 'cancelled',
      title: 'Order Cancelled',
      message: `Order ${order.orderNumber} has been cancelled`,
      data: { orderId: order._id, orderNumber: order.orderNumber },
    });
  }

  return order;
};

// Admin: cancel
const cancelByAdmin = async (id, adminId) => {
  const order = await Order.findById(id);
  if (!order) throw ApiError.notFound('Order not found');
  if (['delivered', 'cancelled', 'returned'].includes(order.status)) {
    throw ApiError.badRequest('Cannot cancel order in current status');
  }

  const oldStatus = order.status;
  order.status = 'cancelled';
  order.$locals.actor = adminId;
  await order.save();

  await handleStockRestore(order, oldStatus);

  await ActivityLog.create({
    actor: adminId,
    action: 'orderStatusChange',
    target: order._id,
    targetModel: 'Order',
    description: `Order ${order.orderNumber} cancelled by admin from ${oldStatus}`,
    changes: { from: oldStatus, to: 'cancelled' },
  });

  return order;
};

// Admin: list all orders
const list = async ({ status, customerId, startDate, endDate, search, page = 1, limit = 20 } = {}) => {
  const filter = {};
  if (status) filter.status = status;
  if (customerId) filter.customer = customerId;
  if (startDate || endDate) {
    filter.createdAt = {};
    if (startDate) filter.createdAt.$gte = new Date(startDate);
    if (endDate) filter.createdAt.$lte = new Date(endDate);
  }
  if (search) {
    filter.$or = [
      { orderNumber: { $regex: search, $options: 'i' } },
    ];
  }

  const total = await Order.countDocuments(filter);
  const orders = await Order.find(filter)
    .populate('customer', 'name email phone')
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);
  return { orders, total, page, limit };
};

// Invoice generation (simple data for PDF/invoice page)
const getInvoice = async (id) => {
  const order = await Order.findById(id)
    .populate('customer', 'name email phone addresses');
  if (!order) throw ApiError.notFound('Order not found');
  return order;
};

// --- Stock helpers ---

// Stock leaves the shelf on confirmation, so only these statuses hold it.
const STOCK_HELD = ['confirmed', 'processing', 'packed', 'shipped', 'delivered'];

// Conditional $inc so stock never goes negative; undo earlier items on failure.
const handleStockReduce = async (order) => {
  const done = [];
  for (const item of order.items) {
    const ok = await Product.findOneAndUpdate(
      { _id: item.product, stockQuantity: { $gte: item.quantity } },
      { $inc: { stockQuantity: -item.quantity, soldCount: item.quantity } }
    );
    if (!ok) {
      for (const d of done) {
        await Product.findByIdAndUpdate(d.product, { $inc: { stockQuantity: d.quantity, soldCount: -d.quantity } });
      }
      throw ApiError.badRequest(`Not enough stock for "${item.name}"`);
    }
    done.push(item);
  }
};

// Only give stock back if confirmation took it.
const handleStockRestore = async (order, fromStatus) => {
  if (!STOCK_HELD.includes(fromStatus)) return;
  for (const item of order.items) {
    await Product.findByIdAndUpdate(item.product, {
      $inc: { stockQuantity: item.quantity, soldCount: -item.quantity },
    });
  }
};

// --- Follow-up creation ---

const createFollowUps = async (order) => {
  for (const item of order.items) {
    const product = await Product.findById(item.product);
    if (!product || !product.expectedConsumptionDays) continue;

    // Remind `reminderOffsetDays` before it runs out, but never before delivery
    // (a 7-day product with a 10-day offset would otherwise be overdue at once).
    const daysUntilReminder = Math.max(1, product.expectedConsumptionDays - env.reminderOffsetDays);
    const expectedFinishDate = new Date(order.deliveredAt || new Date());
    expectedFinishDate.setDate(expectedFinishDate.getDate() + daysUntilReminder);

    await FollowUp.create({
      customer: order.customer,
      order: order._id,
      product: product._id,
      productSnapshot: {
        name: product.name,
        quantity: item.quantity,
        expectedConsumptionDays: product.expectedConsumptionDays,
        reminderOffset: env.reminderOffsetDays,
      },
      purchaseDate: order.deliveredAt || new Date(),
      expectedFinishDate,
      daysRemaining: daysUntilReminder,
    });
  }
};

module.exports = {
  placeOrder, myOrders, getById, cancelOwn,
  createForCustomer, update, updateStatus, cancelByAdmin, list, getInvoice,
};
