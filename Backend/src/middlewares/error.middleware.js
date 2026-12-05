const env = require('../config/env');
const AppError = require('../utils/AppError');

const notFoundHandler = (req, _res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
};

const errorHandler = (err, _req, res, _next) => {
  // Handle PostgreSQL unique violation cleanly
  if (err.code === '23505') {
    return res.status(409).json({
      success: false,
      code: 'CONFLICT',
      message: 'A record with that unique value already exists.',
    });
  }

  const statusCode = err.statusCode || 500;
  const payload = {
    success: false,
    code: err.code || 'INTERNAL_ERROR',
    message: err.isOperational ? err.message : 'Something went wrong on the server.',
  };

  if (err.details) {
    payload.details = err.details;
  }

  if (env.nodeEnv === 'development' && !err.isOperational) {
    payload.stack = err.stack;
    console.error(err);
  }

  return res.status(statusCode).json(payload);
};

module.exports = {
  notFoundHandler,
  errorHandler,
};
