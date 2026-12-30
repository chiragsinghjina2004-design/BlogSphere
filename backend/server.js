const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const mongoose = require("mongoose");
const { env, isOriginAllowed, validateEnv } = require("./config/env");
const { connectDB, disconnectDB } = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const authorRoutes = require("./routes/authorRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const tagRoutes = require("./routes/tagRoutes");
const blogRoutes = require("./routes/blogRoutes");
const likeRoutes = require("./routes/likeRoutes");
const commentRoutes = require("./routes/commentRoutes");
const bookmarkRoutes = require("./routes/bookmarkRoutes");
const adminRoutes = require("./routes/adminRoutes");
const contactRoutes = require("./routes/contactRoutes");
const { publicApiRateLimiter } = require("./middleware/rateLimitMiddleware");
const { createHttpLogger } = require("./middleware/morganMiddleware");
const notFoundMiddleware = require("./middleware/notFoundMiddleware");
const errorMiddleware = require("./middleware/errorMiddleware");

const JSON_BODY_LIMIT = "1mb";

const MONGOOSE_READY_STATES = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
};

const app = express();

// Configure proxy trust safely for production reverse proxies (never blind 'true')
app.set("trust proxy", env.trustProxy);

// Security headers (keep CSP disabled for API server; enable HSTS only in production HTTPS)
app.use(
  helmet({
    contentSecurityPolicy: false,
    strictTransportSecurity: env.nodeEnv === "production" ? undefined : false,
  })
);

// Core middleware
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || isOriginAllowed(origin, env.allowedOrigins)) {
        return callback(null, true);
      }

      const corsError = new Error("Origin not allowed by CORS.");
      corsError.statusCode = 403;
      return callback(corsError);
    },
    credentials: true,
  })
);
// Explicit 1mb JSON limit accommodates rich long-form articles while guarding against oversized payloads
app.use(express.json({ limit: JSON_BODY_LIMIT }));
app.use(createHttpLogger());

// Shared API router mounted on both /api (existing frontend) and /api/v1 (assignment spec)
const apiRouter = express.Router();

// Process liveness endpoint
apiRouter.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "BlogSphere API is running",
  });
});

// Database-aware readiness endpoint
apiRouter.get("/ready", (req, res) => {
  const readyState = mongoose.connection.readyState;
  const databaseState = MONGOOSE_READY_STATES[readyState] || "disconnected";
  const isReady = readyState === 1;

  if (!isReady) {
    return res.status(503).json({
      success: false,
      status: "not_ready",
      message: "Database connection is not ready",
      database: databaseState,
    });
  }

  return res.status(200).json({
    success: true,
    status: "ready",
    message: "BlogSphere API and database are ready",
    database: databaseState,
  });
});

// API routes
apiRouter.use("/auth", authRoutes);
apiRouter.use("/authors", authorRoutes);
apiRouter.use("/categories", categoryRoutes);
apiRouter.use("/tags", tagRoutes);
apiRouter.use("/blogs", likeRoutes);
apiRouter.use("/blogs", blogRoutes);
apiRouter.use("/", commentRoutes);
apiRouter.use("/", bookmarkRoutes);
apiRouter.use("/admin", adminRoutes);
apiRouter.use("/contact", contactRoutes);

// Mount /api/v1 before /api because /api is a prefix of /api/v1
app.use(["/api/v1", "/api"], publicApiRateLimiter, apiRouter);

// 404 and centralized error-handling middleware
app.use(notFoundMiddleware);
app.use(errorMiddleware);

let server;

async function startServer() {
  validateEnv();
  const dbStatus = await connectDB();
  if (!dbStatus.connected) {
    // Avoid 10-20s Mongoose buffering stalls when running without MONGODB_URI
    mongoose.set("bufferTimeoutMS", 50);
  }

  server = app.listen(env.port, () => {
    console.log(
      `BlogSphere API server listening on port ${env.port} (${env.nodeEnv})`
    );
  });
}

async function shutdown(signal) {
  console.log(`${signal} received. Shutting down BlogSphere API server...`);
  try {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
      console.log("HTTP server closed.");
    }
    await disconnectDB();
    process.exit(0);
  } catch (err) {
    console.error("Error during graceful shutdown:", err);
    process.exit(1);
  }
}

if (require.main === module) {
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  process.on("unhandledRejection", (reason) => {
    console.error("Unhandled Promise Rejection:", reason);
  });

  process.on("uncaughtException", (error) => {
    console.error("Uncaught Exception:", error);
    shutdown("uncaughtException");
  });

  startServer().catch((error) => {
    console.error("Failed to start BlogSphere API server:", error.message);
    process.exit(1);
  });
}

module.exports = app;
