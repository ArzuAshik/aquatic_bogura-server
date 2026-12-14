const ApiError = require('../utils/ApiError');
const env = require('../config/env');

const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let details = err.details || null;

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation failed';
    details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
  }

  // Mongoose duplicate key
  if (err.code === 11000) {
    statusCode = 409;
    let field = Object.keys(err.keyPattern)[0];
    if (field === 'slug') field = 'name'; // slug is made from the name
    message = `${field} already exists`;
    details = [{ field, message: `This ${field} is already used` }];
  }

  // Mongoose cast error (invalid ObjectId)
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token';
  }
  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token expired';
  }

  if (!err.isOperational) {
    console.error('Unexpected error:', err);
  }

  const response = {
    success: false,
    message,
    ...(details && { details }),
    ...(env.isDev && { stack: err.stack }),
  };

  res.status(statusCode).json(response);
};

module.exports = errorHandler;
