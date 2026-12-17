import productService from '../services/product.service.js';
import asyncHandler from '../utils/asyncHandler.js';
import ApiResponse from '../utils/ApiResponse.js';

const create = asyncHandler(async (req, res) => {
  const product = await productService.create(req.body);
  ApiResponse.created(res, product, 'Product created');
});

const list = asyncHandler(async (req, res) => {
  const { category, brand, minPrice, maxPrice, availability, search, status, featured, page, limit, sort } = req.query;
  const result = await productService.list({
    isAdmin: req.user?.role === 'admin',
    category, brand, minPrice, maxPrice, availability, search, status,
    // only an explicit true/false filters; '' or missing means "any"
    featured: featured === 'true' ? true : featured === 'false' ? false : undefined,
    page: parseInt(page) || 1,
    limit: parseInt(limit) || 20,
    sort,
  });
  ApiResponse.paginated(res, result.products, result.total, result.page, result.limit);
});

const getById = asyncHandler(async (req, res) => {
  const product = await productService.getById(req.params.id, { isAdmin: req.user?.role === 'admin' });
  ApiResponse.success(res, product);
});

const update = asyncHandler(async (req, res) => {
  const product = await productService.update(req.params.id, req.body);
  ApiResponse.success(res, product, 'Product updated');
});

const softDelete = asyncHandler(async (req, res) => {
  await productService.softDelete(req.params.id);
  ApiResponse.success(res, null, 'Product deleted');
});

const restore = asyncHandler(async (req, res) => {
  const product = await productService.restore(req.params.id);
  ApiResponse.success(res, product, 'Product restored');
});

const duplicate = asyncHandler(async (req, res) => {
  const product = await productService.duplicate(req.params.id);
  ApiResponse.created(res, product, 'Product duplicated');
});

const toggle = asyncHandler(async (req, res) => {
  const product = await productService.toggle(req.params.id);
  ApiResponse.success(res, product, `Product ${product.status === 'active' ? 'enabled' : 'disabled'}`);
});

export { create, list, getById, update, softDelete, restore, duplicate, toggle };
export default { create, list, getById, update, softDelete, restore, duplicate, toggle };
