const mongoose = require("mongoose");
const { env } = require("./env");

let listenersAttached = false;

/**
 * Connects to MongoDB (local or Atlas) via Mongoose using MONGODB_URI.
 * Never fakes a connection when MONGODB_URI is missing or connection fails.
 */
async function connectDB() {
  const mongoUri = env.mongoUri;

  if (!mongoUri || mongoUri === "your_mongodb_connection_string") {
    console.warn(
      "Database connection not configured: MONGODB_URI is missing."
    );
    return { connected: false, reason: "MONGODB_URI not configured" };
  }

  if (!listenersAttached) {
    mongoose.connection.on("error", (err) => {
      console.error("MongoDB runtime connection error:", err.message);
    });
    mongoose.connection.on("disconnected", () => {
      console.warn("MongoDB disconnected.");
    });
    listenersAttached = true;
  }

  try {
    const conn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(
      `MongoDB connected: ${conn.connection.host} (db: ${conn.connection.name})`
    );
    return {
      connected: true,
      host: conn.connection.host,
      name: conn.connection.name,
    };
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    return { connected: false, reason: error.message };
  }
}

/**
 * Cleanly closes an active Mongoose connection during server shutdown.
 */
async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
    console.log("MongoDB connection closed.");
  }
}

module.exports = { connectDB, disconnectDB };
