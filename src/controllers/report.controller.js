const reportService = require('../services/report.service');
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');

const sales = asyncHandler(async (req, res) => {
  const { period, startDate, endDate } = req.query;
  const data = await reportService.salesReport({ period, startDate, endDate });
  ApiResponse.success(res, data);
});

const revenue = asyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query;
  const data = await reportService.revenueReport({ startDate, endDate });
  ApiResponse.success(res, data);
});

const profit = asyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query;
  const data = await reportService.profitReport({ startDate, endDate });
  ApiResponse.success(res, data);
});

const topProducts = asyncHandler(async (req, res) => {
  const { limit, startDate, endDate } = req.query;
  const data = await reportService.topProducts({ limit: parseInt(limit) || 10, startDate, endDate });
  ApiResponse.success(res, data);
});

const leastProducts = asyncHandler(async (req, res) => {
  const { limit, startDate, endDate } = req.query;
  const data = await reportService.leastProducts({ limit: parseInt(limit) || 10, startDate, endDate });
  ApiResponse.success(res, data);
});

const topCustomers = asyncHandler(async (req, res) => {
  const { limit, startDate, endDate } = req.query;
  const data = await reportService.topCustomers({ limit: parseInt(limit) || 10, startDate, endDate });
  ApiResponse.success(res, data);
});

const bestCategories = asyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query;
  const data = await reportService.bestCategories({ startDate, endDate });
  ApiResponse.success(res, data);
});

const exportReport = asyncHandler(async (req, res) => {
  const { type, format, startDate, endDate } = req.query;

  const content = await reportService.exportReport({
    reportType: type || 'sales',
    format: format || 'csv',
    startDate,
    endDate,
  });

  const contentTypes = {
    csv: 'text/csv',
    excel: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    pdf: 'application/pdf',
  };
  const extensions = { csv: '.csv', excel: '.xlsx', pdf: '.pdf' };

  res.setHeader('Content-Type', contentTypes[format] || 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${type || 'report'}-${Date.now()}${extensions[format] || '.csv'}"`);
  res.send(content);
});

module.exports = {
  sales, revenue, profit,
  topProducts, leastProducts, topCustomers, bestCategories,
  export: exportReport,
};
