/**
 * Centralized error handler middleware.
 * Formats unhandled server exceptions into clean JSON responses.
 */
function errorHandler(err, req, res, next) {
  console.error('Unhandled Error:', err);
  
  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal Server Error';
  
  res.status(statusCode).json({
    success: false,
    error: message,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
  });
}

module.exports = errorHandler;
