const inventoryService = require('../services/inventory.service');
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');

const adjustStock = asyncHandler(async (req, res) => {
  const { productId, quantity, reason } = req.body;
  const product = await inventoryService.adjustStock(productId, quantity, reason, req.user._id);
  ApiResponse.success(res, product, 'Stock adjusted');
});

const getHistory = asyncHandler(async (req, res) => {
  const { productId, page, limit } = req.query;
  const result = await inventoryService.getHistory({
    productId,
    page: parseInt(page) || 1,
    limit: parseInt(limit) || 50,
  });
  ApiResponse.paginated(res, result.logs, result.total, result.page, result.limit);
});

const getReport = asyncHandler(async (req, res) => {
  const report = await inventoryService.getReport();
  ApiResponse.success(res, report);
});

const getAlerts = asyncHandler(async (req, res) => {
  const alerts = await inventoryService.getAlerts();
  ApiResponse.success(res, alerts);
});

module.exports = { adjustStock, getHistory, getReport, getAlerts };
