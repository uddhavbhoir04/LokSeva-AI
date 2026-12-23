const env = require("../config/env");

// Global error-handling middleware so every unexpected error returns clean JSON
function errorHandler(err, req, res, _next) {
  const statusCode = err.statusCode || 500;

  if (env.nodeEnv !== "production") {
    console.error("[Error]", err.message);
  }

  res.status(statusCode).json({
    success: false,
    message: err.message || "Internal server error",
    ...(env.nodeEnv === "development" ? { stack: err.stack } : {}),
  });
}

module.exports = errorHandler;
