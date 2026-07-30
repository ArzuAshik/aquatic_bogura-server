const FollowUp = require('../models/FollowUp');
const ApiError = require('../utils/ApiError');

const list = async ({ status, page = 1, limit = 20 } = {}) => {
  const filter = {};
  if (status) filter.status = status;

  // Update daysRemaining before querying
  await FollowUp.updateMany(
    { status: 'pending', expectedFinishDate: { $ne: null } },
    [{ $set: { daysRemaining: { $floor: { $divide: [{ $subtract: ['$expectedFinishDate', new Date()] }, 86400000] } } } }]
  );

  const total = await FollowUp.countDocuments(filter);
  const followUps = await FollowUp.find(filter)
    .populate('customer', 'name email phone')
    .populate('order', 'orderNumber')
    .populate('product', 'name slug')
    .sort({ expectedFinishDate: 1 })
    .skip((page - 1) * limit)
    .limit(limit);

  return { followUps, total, page, limit };
};

const markContacted = async (id) => {
  const followUp = await FollowUp.findById(id);
  if (!followUp) throw ApiError.notFound('Follow-up not found');

  followUp.status = 'contacted';
  followUp.contactedAt = new Date();
  await followUp.save();
  return followUp;
};

const snooze = async (id, days = 7) => {
  const followUp = await FollowUp.findById(id);
  if (!followUp) throw ApiError.notFound('Follow-up not found');

  followUp.status = 'snoozed';
  followUp.snoozedUntil = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  await followUp.save();
  return followUp;
};

const addNote = async (id, text) => {
  const followUp = await FollowUp.findById(id);
  if (!followUp) throw ApiError.notFound('Follow-up not found');

  followUp.notes.push({ text, createdAt: new Date() });
  await followUp.save();
  return followUp;
};

module.exports = { list, markContacted, snooze, addNote };
