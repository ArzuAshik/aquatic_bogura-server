const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

const validate = (validations) => {
  return async (req, res, next) => {
    for (const validation of validations) {
      await validation.run(req);
    }

    const errors = validationResult(req);
    if (errors.isEmpty()) {
      return next();
    }

    // { field, message } so forms can show each error under its input.
    // "similarProducts[0]" -> "similarProducts"
    const details = errors.array().map((err) => ({
      field: err.path?.split(/[.[]/)[0],
      message: err.msg,
    }));

    next(ApiError.badRequest('Validation failed', details));
  };
};

module.exports = { validate };
