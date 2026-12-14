const inventoryService = require('../services/inventory.service');
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');

const adjustStock = asyncHandler(async (req, res) => {
  const { productId, quantity, reason } = req.body;
  const product = await inventoryService.adjustStock(productId, quantity, reason, req.user._id);
  ApiResponse.success(res, product, 'Stock adjusted');
});

const getReport = asyncHandler(async (req, res) => {
  const report = await inventoryService.getReport();
  ApiResponse.success(res, report);
});

const getAlerts = asyncHandler(async (req, res) => {
  const alerts = await inventoryService.getAlerts();
  ApiResponse.success(res, alerts);
});

module.exports = { adjustStock, getReport, getAlerts };
