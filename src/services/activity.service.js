const ActivityLog = require('../models/ActivityLog');

const list = async ({ action, actorId, targetId, page = 1, limit = 50 } = {}) => {
  const filter = {};
  if (action) filter.action = action;
  if (actorId) filter.actor = actorId;
  if (targetId) filter.target = targetId;

  const total = await ActivityLog.countDocuments(filter);
  const logs = await ActivityLog.find(filter)
    .populate('actor', 'name email role')
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);

  return { logs, total, page, limit };
};

const create = async ({ actor, action, target, targetModel, description, changes, ip, userAgent }) => {
  return ActivityLog.create({ actor, action, target, targetModel, description, changes, ip, userAgent });
};

module.exports = { list, create };
