class ApiResponse {
  static success(res, data = null, message = 'Success', statusCode = 200, meta = null) {
    const body = { success: true, message, data };
    if (meta) body.meta = meta;
    return res.status(statusCode).json(body);
  }

  static created(res, data = null, message = 'Created') {
    return ApiResponse.success(res, data, message, 201);
  }

  static noContent(res, message = 'No content') {
    return res.status(204).json({ success: true, message, data: null });
  }

  static paginated(res, data, total, page, limit, message = 'Success') {
    const totalPages = Math.ceil(total / limit) || 1;
    return ApiResponse.success(res, data, message, 200, {
      total,
      page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    });
  }
}

module.exports = ApiResponse;
