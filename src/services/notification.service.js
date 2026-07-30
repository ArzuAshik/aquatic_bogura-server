const Notification = require('../models/Notification');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');

const list = async ({ read, type, page = 1, limit = 50 } = {}) => {
  const filter = {};

  // Notifications with null recipient are for all admins
  const adminUsers = await User.find({ role: 'admin' }).select('_id');
  const adminIds = adminUsers.map((u) => u._id);
  filter.$or = [{ recipient: { $in: adminIds } }, { recipient: null }];

  if (read !== undefined) filter.read = read === 'true';
  if (type) filter.type = type;

  const total = await Notification.countDocuments(filter);
  const notifications = await Notification.find(filter)
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);

  return { notifications, total, page, limit };
};

const markRead = async (id) => {
  const notification = await Notification.findById(id);
  if (!notification) throw ApiError.notFound('Notification not found');
  notification.read = true;
  notification.readAt = new Date();
  await notification.save();
  return notification;
};

const markAllRead = async () => {
  await Notification.updateMany(
    { read: false },
    { read: true, readAt: new Date() }
  );
};

const create = async ({ recipient, type, title, message, data } = {}) => {
  return Notification.create({ recipient, type, title, message, data });
};

module.exports = { list, markRead, markAllRead, create };
