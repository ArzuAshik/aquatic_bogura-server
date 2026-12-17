import categoryService from '../services/category.service.js';
import asyncHandler from '../utils/asyncHandler.js';
import ApiResponse from '../utils/ApiResponse.js';

const create = asyncHandler(async (req, res) => {
  const category = await categoryService.create(req.body);
  ApiResponse.created(res, category, 'Category created');
});

const list = asyncHandler(async (req, res) => {
  const { status, page, limit } = req.query;
  const result = await categoryService.list({ status, page: parseInt(page), limit: parseInt(limit) });
  ApiResponse.paginated(res, result.categories, result.total, result.page, result.limit);
});

const getById = asyncHandler(async (req, res) => {
  const category = await categoryService.getById(req.params.id);
  ApiResponse.success(res, category);
});

const update = asyncHandler(async (req, res) => {
  const category = await categoryService.update(req.params.id, req.body);
  ApiResponse.success(res, category, 'Category updated');
});

const deleteCategory = asyncHandler(async (req, res) => {
  await categoryService.deleteCategory(req.params.id);
  ApiResponse.success(res, null, 'Category deleted');
});

const reorder = asyncHandler(async (req, res) => {
  const categories = await categoryService.reorder(req.body.items);
  ApiResponse.success(res, categories, 'Categories reordered');
});

const toggle = asyncHandler(async (req, res) => {
  const category = await categoryService.toggle(req.params.id);
  ApiResponse.success(res, category, `Category ${category.status === 'active' ? 'enabled' : 'disabled'}`);
});

export { create, list, getById, update, deleteCategory, reorder, toggle };
export default { create, list, getById, update, deleteCategory, reorder, toggle };
