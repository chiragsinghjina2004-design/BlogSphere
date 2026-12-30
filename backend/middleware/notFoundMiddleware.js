/**
 * Handles requests to undefined API routes and forwards a 404 error
 * to the centralized error middleware.
 */
function notFoundMiddleware(req, res, next) {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
}

module.exports = notFoundMiddleware;
