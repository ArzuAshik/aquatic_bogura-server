const searchService = require('../services/search.service');
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');

const globalSearch = asyncHandler(async (req, res) => {
  const { q, type, page, limit } = req.query;
  const result = await searchService.globalSearch({
    q,
    type,
    page: parseInt(page) || 1,
    limit: parseInt(limit) || 20,
  });
  ApiResponse.success(res, result.results, `Found ${result.total} result(s)`, 200, {
    total: result.total,
    query: result.query,
    page: result.page,
  });
});

module.exports = { globalSearch };
