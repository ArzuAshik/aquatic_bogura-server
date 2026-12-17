import inventoryService from '../services/inventory.service.js';
import asyncHandler from '../utils/asyncHandler.js';
import ApiResponse from '../utils/ApiResponse.js';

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

export { adjustStock, getReport, getAlerts };
export default { adjustStock, getReport, getAlerts };
