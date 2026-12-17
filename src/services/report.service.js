import Order from '../models/Order.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import exceljs from 'exceljs';
import { Parser } from 'json2csv';
import PDFDocument from 'pdfkit';

// --- Aggregations ---

const salesReport = async ({ period = 'daily', startDate, endDate } = {}) => {
  let groupFormat;
  switch (period) {
    case 'daily':
      groupFormat = { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } };
      break;
    case 'weekly':
      groupFormat = { $dateToString: { format: '%Y-W%V', date: '$createdAt' } };
      break;
    case 'monthly':
      groupFormat = { $dateToString: { format: '%Y-%m', date: '$createdAt' } };
      break;
    case 'yearly':
      groupFormat = { $dateToString: { format: '%Y', date: '$createdAt' } };
      break;
    default:
      groupFormat = { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } };
  }

  const match = { status: { $in: ['delivered', 'confirmed', 'processing', 'packed', 'shipped'] } };
  if (startDate || endDate) {
    match.createdAt = {};
    if (startDate) match.createdAt.$gte = new Date(startDate);
    if (endDate) match.createdAt.$lte = new Date(endDate);
  }

  const result = await Order.aggregate([
    { $match: match },
    {
      $group: {
        _id: groupFormat,
        totalOrders: { $sum: 1 },
        totalRevenue: { $sum: '$total' },
        totalItems: { $sum: { $size: '$items' } },
        avgOrderValue: { $avg: '$total' },
      },
    },
    { $sort: { _id: -1 } },
  ]);

  return result;
};

const revenueReport = async ({ startDate, endDate } = {}) => {
  const match = { status: 'delivered' };
  if (startDate || endDate) {
    match.createdAt = {};
    if (startDate) match.createdAt.$gte = new Date(startDate);
    if (endDate) match.createdAt.$lte = new Date(endDate);
  }

  const result = await Order.aggregate([
    { $match: match },
    {
      $group: {
        _id: null,
        totalRevenue: { $sum: '$total' },
        totalOrders: { $sum: 1 },
        avgOrderValue: { $avg: '$total' },
      },
    },
  ]);

  return result[0] || { totalRevenue: 0, totalOrders: 0, avgOrderValue: 0 };
};

const profitReport = async ({ startDate, endDate } = {}) => {
  const match = { status: 'delivered' };
  if (startDate || endDate) {
    match.createdAt = {};
    if (startDate) match.createdAt.$gte = new Date(startDate);
    if (endDate) match.createdAt.$lte = new Date(endDate);
  }

  // Get all delivered orders with their items
  const orders = await Order.find(match).populate('items.product');

  let totalRevenue = 0;
  let totalCost = 0;

  for (const order of orders) {
    totalRevenue += order.total;
    for (const item of order.items) {
      if (item.product && item.product.costPrice) {
        totalCost += item.product.costPrice * item.quantity;
      } else {
        // Estimate cost as 70% of price if costPrice not set
        totalCost += item.price * 0.7 * item.quantity;
      }
    }
  }

  return {
    totalRevenue,
    totalCost,
    totalProfit: totalRevenue - totalCost,
    profitMargin: totalRevenue > 0 ? ((totalRevenue - totalCost) / totalRevenue * 100).toFixed(2) : 0,
    orderCount: orders.length,
  };
};

const topProducts = async ({ limit = 10, startDate, endDate } = {}) => {
  const match = { status: { $in: ['delivered', 'confirmed', 'processing', 'packed', 'shipped'] } };
  if (startDate || endDate) {
    match.createdAt = {};
    if (startDate) match.createdAt.$gte = new Date(startDate);
    if (endDate) match.createdAt.$lte = new Date(endDate);
  }

  const result = await Order.aggregate([
    { $match: match },
    { $unwind: '$items' },
    {
      $group: {
        _id: '$items.product',
        name: { $first: '$items.name' },
        SKU: { $first: '$items.SKU' },
        totalQuantity: { $sum: '$items.quantity' },
        totalRevenue: { $sum: '$items.total' },
        orderCount: { $addToSet: '$_id' },
      },
    },
    {
      $addFields: {
        orderCount: { $size: '$orderCount' },
      },
    },
    { $sort: { totalQuantity: -1 } },
    { $limit: limit },
  ]);

  return result;
};

const leastProducts = async ({ limit = 10, startDate, endDate } = {}) => {
  const match = { status: { $in: ['delivered', 'confirmed', 'processing', 'packed', 'shipped'] } };
  if (startDate || endDate) {
    match.createdAt = {};
    if (startDate) match.createdAt.$gte = new Date(startDate);
    if (endDate) match.createdAt.$lte = new Date(endDate);
  }

  const result = await Order.aggregate([
    { $match: match },
    { $unwind: '$items' },
    {
      $group: {
        _id: '$items.product',
        name: { $first: '$items.name' },
        SKU: { $first: '$items.SKU' },
        totalQuantity: { $sum: '$items.quantity' },
        totalRevenue: { $sum: '$items.total' },
      },
    },
    { $sort: { totalQuantity: 1 } },
    { $limit: limit },
  ]);

  return result;
};

const topCustomers = async ({ limit = 10, startDate, endDate } = {}) => {
  const match = { status: { $in: ['delivered', 'confirmed', 'processing', 'packed', 'shipped'] } };
  if (startDate || endDate) {
    match.createdAt = {};
    if (startDate) match.createdAt.$gte = new Date(startDate);
    if (endDate) match.createdAt.$lte = new Date(endDate);
  }

  const result = await Order.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$customer',
        totalOrders: { $sum: 1 },
        totalSpent: { $sum: '$total' },
        lastOrder: { $max: '$createdAt' },
      },
    },
    { $sort: { totalSpent: -1 } },
    { $limit: limit },
    {
      $lookup: {
        from: 'users',
        localField: '_id',
        foreignField: '_id',
        as: 'customer',
      },
    },
    { $unwind: '$customer' },
    {
      $project: {
        _id: 0,
        customerId: '$_id',
        name: '$customer.name',
        email: '$customer.email',
        phone: '$customer.phone',
        totalOrders: 1,
        totalSpent: 1,
        lastOrder: 1,
      },
    },
  ]);

  return result;
};

const bestCategories = async ({ startDate, endDate } = {}) => {
  const match = { status: { $in: ['delivered', 'confirmed', 'processing', 'packed', 'shipped'] } };
  if (startDate || endDate) {
    match.createdAt = {};
    if (startDate) match.createdAt.$gte = new Date(startDate);
    if (endDate) match.createdAt.$lte = new Date(endDate);
  }

  const result = await Order.aggregate([
    { $match: match },
    { $unwind: '$items' },
    {
      $lookup: {
        from: 'products',
        localField: 'items.product',
        foreignField: '_id',
        as: 'productDetails',
      },
    },
    { $unwind: { path: '$productDetails', preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: 'categories',
        localField: 'productDetails.category',
        foreignField: '_id',
        as: 'category',
      },
    },
    { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
    {
      $group: {
        _id: '$category._id',
        categoryName: { $first: '$category.name' },
        totalQuantity: { $sum: '$items.quantity' },
        totalRevenue: { $sum: '$items.total' },
        orderCount: { $sum: 1 },
      },
    },
    { $sort: { totalRevenue: -1 } },
  ]);

  return result;
};

// --- Export ---

const exportReport = async ({ reportType, format = 'csv', startDate, endDate }) => {
  let data;
  switch (reportType) {
    case 'sales':
      data = await salesReport({ period: 'daily', startDate, endDate });
      break;
    case 'revenue':
      data = await revenueReport({ startDate, endDate });
      data = [data]; // wrap for array format
      break;
    case 'profit':
      data = [await profitReport({ startDate, endDate })];
      break;
    case 'topProducts':
      data = await topProducts({ startDate, endDate });
      break;
    case 'customers':
      data = await topCustomers({ startDate, endDate });
      break;
    case 'categories':
      data = await bestCategories({ startDate, endDate });
      break;
    default:
      data = await salesReport({ period: 'daily', startDate, endDate });
  }

  switch (format) {
    case 'csv':
      return exportCSV(data, reportType);
    case 'excel':
      return exportExcel(data, reportType);
    case 'pdf':
      return exportPDF(data, reportType);
    default:
      throw ApiError.badRequest('Invalid export format. Use csv, excel, or pdf');
  }
};

const exportCSV = (data, reportType) => {
  if (!data.length) return Buffer.from('');
  const fields = Object.keys(data[0]);
  const parser = new Parser({ fields });
  return parser.parse(data);
};

const exportExcel = async (data, reportType) => {
  const workbook = new exceljs.Workbook();
  const sheet = workbook.addWorksheet(reportType || 'Report');

  if (data.length > 0) {
    const headers = Object.keys(data[0]);
    sheet.addRow(headers);
    data.forEach((row) => sheet.addRow(Object.values(row)));
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return buffer;
};

const exportPDF = (data, reportType) => {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 30 });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(18).text(`${reportType} Report`, { align: 'center' });
    doc.moveDown();

    if (data.length > 0) {
      const headers = Object.keys(data[0]);
      doc.fontSize(10);
      data.forEach((row, i) => {
        if (i > 0 && i % 30 === 0) {
          doc.addPage();
        }
        const line = headers.map((h) => `${h}: ${row[h]}`).join(' | ');
        doc.text(line, { fontSize: 8 });
      });
    }

    doc.end();
  });
};

export { salesReport, revenueReport, profitReport, topProducts, leastProducts, topCustomers, bestCategories, exportReport };
export default { salesReport, revenueReport, profitReport, topProducts, leastProducts, topCustomers, bestCategories, exportReport };
