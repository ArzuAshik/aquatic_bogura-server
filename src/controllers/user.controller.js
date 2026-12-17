import userService from '../services/user.service.js';
import asyncHandler from '../utils/asyncHandler.js';
import ApiResponse from '../utils/ApiResponse.js';

// Customer
const getProfile = asyncHandler(async (req, res) => {
  const user = await userService.getProfile(req.user._id);
  ApiResponse.success(res, user);
});

const updateProfile = asyncHandler(async (req, res) => {
  const user = await userService.updateProfile(req.user._id, req.body);
  ApiResponse.success(res, user, 'Profile updated');
});

const dashboard = asyncHandler(async (req, res) => {
  const data = await userService.dashboard(req.user._id);
  ApiResponse.success(res, data);
});

const myOrders = asyncHandler(async (req, res) => {
  const { page, limit } = req.query;
  const result = await userService.myOrders(req.user._id, {
    page: parseInt(page) || 1,
    limit: parseInt(limit) || 20,
  });
  ApiResponse.paginated(res, result.orders, result.total, result.page, result.limit);
});

// Admin
const list = asyncHandler(async (req, res) => {
  const { search, status, page, limit } = req.query;
  const result = await userService.list({
    search, status,
    page: parseInt(page) || 1,
    limit: parseInt(limit) || 20,
  });
  ApiResponse.paginated(res, result.users, result.total, result.page, result.limit);
});

const create = asyncHandler(async (req, res) => {
  const user = await userService.create(req.body);
  ApiResponse.created(res, user, 'Customer created');
});

const getById = asyncHandler(async (req, res) => {
  const user = await userService.getById(req.params.id);
  ApiResponse.success(res, user);
});

const update = asyncHandler(async (req, res) => {
  const user = await userService.update(req.params.id, req.body);
  ApiResponse.success(res, user, 'Customer updated');
});

const softDelete = asyncHandler(async (req, res) => {
  await userService.softDelete(req.params.id);
  ApiResponse.success(res, null, 'Customer deleted');
});

const activate = asyncHandler(async (req, res) => {
  const user = await userService.activate(req.params.id);
  ApiResponse.success(res, user, 'Customer activated');
});

const deactivate = asyncHandler(async (req, res) => {
  const user = await userService.deactivate(req.params.id);
  ApiResponse.success(res, user, 'Customer deactivated');
});

const customerOrders = asyncHandler(async (req, res) => {
  const { page, limit } = req.query;
  const result = await userService.customerOrders(req.params.id, {
    page: parseInt(page) || 1,
    limit: parseInt(limit) || 20,
  });
  ApiResponse.paginated(res, result.orders, result.total, result.page, result.limit);
});

export { getProfile, updateProfile, myOrders, dashboard, list, create, getById, update, softDelete, activate, deactivate, customerOrders };
export default { getProfile, updateProfile, myOrders, dashboard, list, create, getById, update, softDelete, activate, deactivate, customerOrders };
