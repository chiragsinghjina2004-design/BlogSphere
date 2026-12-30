/**
 * Secure one-time manual admin bootstrap script.
 * Usage:
 *   Set MONGODB_URI, ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD in backend/.env
 *   Run: npm run seed:admin
 *
 * Refuses to overwrite existing accounts and never logs passwords.
 */

const bcrypt = require("bcryptjs");
const { env } = require("../config/env");
const { connectDB, disconnectDB } = require("../config/db");
const User = require("../models/User");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function seedAdmin() {
  const adminName = (process.env.ADMIN_NAME || "").trim();
  const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || "";

  if (!env.mongoUri || env.mongoUri === "your_mongodb_connection_string") {
    console.error("Bootstrap aborted: MONGODB_URI is not configured.");
    process.exit(1);
  }

  if (!adminName || adminName.length < 2 || adminName.length > 80) {
    console.error("Bootstrap aborted: ADMIN_NAME must be 2–80 characters.");
    process.exit(1);
  }

  if (!adminEmail || !EMAIL_REGEX.test(adminEmail)) {
    console.error("Bootstrap aborted: ADMIN_EMAIL must be a valid email.");
    process.exit(1);
  }

  if (typeof adminPassword !== "string" || adminPassword.length < 8) {
    console.error(
      "Bootstrap aborted: ADMIN_PASSWORD must be at least 8 characters."
    );
    process.exit(1);
  }

  const dbStatus = await connectDB();
  if (!dbStatus.connected) {
    console.error("Bootstrap aborted: Could not connect to MongoDB.");
    process.exit(1);
  }

  try {
    const existing = await User.findOne({ email: adminEmail }).select("_id role");
    if (existing) {
      console.error(
        `Bootstrap aborted: An account with email ${adminEmail} already exists (role: ${existing.role}). Existing accounts are never overwritten.`
      );
      process.exitCode = 1;
      return;
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(adminPassword, salt);

    await User.create({
      name: adminName,
      email: adminEmail,
      password: hashedPassword,
      role: "admin",
      status: "active",
    });

    console.log(`Admin account created successfully for ${adminEmail}.`);
  } finally {
    await disconnectDB();
  }
}

seedAdmin().catch((error) => {
  console.error("Admin bootstrap failed:", error.message);
  process.exit(1);
});
