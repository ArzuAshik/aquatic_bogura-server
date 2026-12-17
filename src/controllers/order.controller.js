import orderService from '../services/order.service.js';
import asyncHandler from '../utils/asyncHandler.js';
import ApiResponse from '../utils/ApiResponse.js';

const placeOrder = asyncHandler(async (req, res) => {
  const order = await orderService.placeOrder(req.user._id, req.body);
  ApiResponse.created(res, order, 'Order placed');
});

const myOrders = asyncHandler(async (req, res) => {
  const { page, limit, status } = req.query;
  const result = await orderService.myOrders(req.user._id, {
    status,
    page: parseInt(page) || 1,
    limit: parseInt(limit) || 20,
  });
  ApiResponse.paginated(res, result.orders, result.total, result.page, result.limit);
});

const getById = asyncHandler(async (req, res) => {
  const order = await orderService.getById(req.params.id, req.user);
  ApiResponse.success(res, order);
});

// Customer: own pending order. Admin: any order not yet finished.
const cancel = asyncHandler(async (req, res) => {
  const order = req.user.role === 'admin'
    ? await orderService.cancelByAdmin(req.params.id, req.user._id)
    : await orderService.cancelOwn(req.params.id, req.user._id);
  ApiResponse.success(res, order, 'Order cancelled');
});

// Admin
const list = asyncHandler(async (req, res) => {
  const { status, customerId, startDate, endDate, search, page, limit } = req.query;
  const result = await orderService.list({
    status, customerId, startDate, endDate, search,
    page: parseInt(page) || 1,
    limit: parseInt(limit) || 20,
  });
  ApiResponse.paginated(res, result.orders, result.total, result.page, result.limit);
});

const createForCustomer = asyncHandler(async (req, res) => {
  const order = await orderService.createForCustomer(req.body);
  ApiResponse.created(res, order, 'Order created for customer');
});

const update = asyncHandler(async (req, res) => {
  const order = await orderService.update(req.params.id, req.body);
  ApiResponse.success(res, order, 'Order updated');
});

const updateStatus = asyncHandler(async (req, res) => {
  const order = await orderService.updateStatus(req.params.id, req.body.status, req.user._id);
  ApiResponse.success(res, order, 'Order status updated');
});

const printInvoice = asyncHandler(async (req, res) => {
  const order = await orderService.getInvoice(req.params.id);
  ApiResponse.success(res, order);
});

export { placeOrder, myOrders, getById, cancel, list, createForCustomer, update, updateStatus, printInvoice };
export default { placeOrder, myOrders, getById, cancel, list, createForCustomer, update, updateStatus, printInvoice };
