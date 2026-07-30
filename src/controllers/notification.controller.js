const notificationService = require('../services/notification.service');
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');

const list = asyncHandler(async (req, res) => {
  const { read, type, page, limit } = req.query;
  const result = await notificationService.list({
    read,
    type,
    page: parseInt(page) || 1,
    limit: parseInt(limit) || 50,
  });
  ApiResponse.paginated(res, result.notifications, result.total, result.page, result.limit);
});

const markRead = asyncHandler(async (req, res) => {
  const notification = await notificationService.markRead(req.params.id);
  ApiResponse.success(res, notification, 'Marked as read');
});

const markAllRead = asyncHandler(async (req, res) => {
  await notificationService.markAllRead();
  ApiResponse.success(res, null, 'All notifications marked as read');
});

module.exports = { list, markRead, markAllRead };
