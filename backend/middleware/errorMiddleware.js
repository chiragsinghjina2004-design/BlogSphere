const { env } = require("../config/env");

/**
 * Centralized Express error-handling middleware.
 * Normalizes Mongoose validation, cast, and duplicate-key errors.
 */
function errorMiddleware(err, req, res, next) {
  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || "Internal server error";

  if (err.name === "CastError") {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  } else if (err.name === "ValidationError") {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((item) => item.message)
      .join("; ");
  } else if (err.code === 11000) {
    statusCode = 409;
    const fields = Object.keys(err.keyPattern || {});
    message = `Duplicate value for ${fields.join(", ") || "unique field"}`;
  } else if (err.name === "JsonWebTokenError") {
    statusCode = 401;
    message = "Invalid authentication token.";
  } else if (err.name === "TokenExpiredError") {
    statusCode = 401;
    message = "Authentication token has expired.";
  } else if (err.type === "entity.too.large" || statusCode === 413) {
    statusCode = 413;
    message = "Request payload is too large.";
  } else if (
    err.name === "MongoServerSelectionError" ||
    err.name === "MongooseServerSelectionError" ||
    err.name === "MongoNetworkError" ||
    err.name === "MongoNetworkTimeoutError" ||
    err.name === "MongoTopologyClosedError" ||
    (err.name === "MongooseError" &&
      typeof err.message === "string" &&
      err.message.includes("buffering timed out"))
  ) {
    statusCode = 503;
    message = "Database connection is not available. Please try again later.";
  }

  if (statusCode >= 500) {
    console.error("Unhandled server error:", err);
    if (env.nodeEnv === "production" && !err.statusCode) {
      message = "Internal server error";
    }
  }

  const responseBody = {
    success: false,
    message,
  };

  if (env.nodeEnv === "development" && err.stack) {
    responseBody.stack = err.stack;
  }

  res.status(statusCode).json(responseBody);
}

module.exports = errorMiddleware;
