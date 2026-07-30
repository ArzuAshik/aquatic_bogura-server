const activityService = require('../services/activity.service');
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');

const list = asyncHandler(async (req, res) => {
  const { action, actorId, targetId, page, limit } = req.query;
  const result = await activityService.list({
    action,
    actorId,
    targetId,
    page: parseInt(page) || 1,
    limit: parseInt(limit) || 50,
  });
  ApiResponse.paginated(res, result.logs, result.total, result.page, result.limit);
});

module.exports = { list };
