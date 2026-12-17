import FollowUp from '../models/FollowUp.js';
import ApiError from '../utils/ApiError.js';

const list = async ({ status, page = 1, limit = 20 } = {}) => {
  const filter = {};
  if (status) filter.status = status;

  // Snooze is over: back to pending
  await FollowUp.updateMany(
    { status: 'snoozed', snoozedUntil: { $lte: new Date() } },
    { $set: { status: 'pending' }, $unset: { snoozedUntil: 1 } }
  );

  // Update daysRemaining before querying
  await FollowUp.updateMany(
    { status: 'pending', expectedFinishDate: { $ne: null } },
    [{ $set: { daysRemaining: { $ceil: { $divide: [{ $subtract: ['$expectedFinishDate', new Date()] }, 86400000] } } } }]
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

  if (!text?.trim()) throw ApiError.badRequest('Note text is required');
  followUp.notes.push({ text: text.trim(), createdAt: new Date() });
  await followUp.save();
  return followUp;
};

export { list, markContacted, snooze, addNote };
export default { list, markContacted, snooze, addNote };
