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

    const messages = errors.array().map((err) => err.msg);
    console.log("🚀 ~ validate ~ messages:", messages)
    
    next(ApiError.badRequest('Validation failed', messages));
  };
};

module.exports = { validate };
