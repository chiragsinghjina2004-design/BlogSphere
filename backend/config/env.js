const path = require("path");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(__dirname, "..", ".env") });

function parseTrustProxy(rawValue, nodeEnv) {
  const trimmed = String(rawValue || "").trim();
  if (!trimmed) {
    // Safe default: ignore proxy headers in dev/test; trust 1 hop in production reverse-proxy setups.
    return nodeEnv === "production" ? 1 : false;
  }

  const lower = trimmed.toLowerCase();
  if (lower === "false" || lower === "0" || lower === "off") {
    return false;
  }

  if (lower === "true") {
    console.warn(
      "Security notice: TRUST_PROXY=true blindly trusts arbitrary proxies; clamping to 1 hop."
    );
    return 1;
  }

  if (/^\d+$/.test(trimmed)) {
    const hops = Number.parseInt(trimmed, 10);
    return hops > 0 ? hops : false;
  }

  if (trimmed.includes(",")) {
    return trimmed
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return trimmed;
}

const MIN_PRODUCTION_JWT_SECRET_LENGTH = 32;
const DEFAULT_DEV_ORIGIN = "http://localhost:5173";

function parseAllowedOrigins(rawValue, targetEnv = "development") {
  const trimmed = String(rawValue || "").trim();
  if (!trimmed) {
    return targetEnv === "production" ? [] : [DEFAULT_DEV_ORIGIN];
  }

  const entries = trimmed
    .split(",")
    .map((item) => item.trim().replace(/\/+$/, ""))
    .filter(Boolean);

  if (entries.length === 0) {
    return targetEnv === "production" ? [] : [DEFAULT_DEV_ORIGIN];
  }

  return [...new Set(entries)];
}

function isOriginAllowed(origin, allowedOrigins = []) {
  if (!origin || typeof origin !== "string") {
    return false;
  }

  const normalizedOrigin = origin.trim().replace(/\/+$/, "");
  if (!normalizedOrigin || normalizedOrigin === "*") {
    return false;
  }

  return Array.isArray(allowedOrigins) && allowedOrigins.includes(normalizedOrigin);
}

const nodeEnv = (process.env.NODE_ENV || "development").trim();
const allowedOrigins = parseAllowedOrigins(process.env.CLIENT_URL, nodeEnv);

const env = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: (process.env.MONGODB_URI || "").trim(),
  jwtSecret: (process.env.JWT_SECRET || "").trim(),
  jwtExpiresIn: (process.env.JWT_EXPIRES_IN || "7d").trim(),
  clientUrl: (process.env.CLIENT_URL || DEFAULT_DEV_ORIGIN).trim(),
  allowedOrigins,
  nodeEnv,
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY, nodeEnv),
};

function isJwtConfigured(secret = env.jwtSecret) {
  return Boolean(secret && secret !== "your_secret_key");
}

function isStrongProductionJwtSecret(secret = env.jwtSecret) {
  return (
    isJwtConfigured(secret) &&
    String(secret).length >= MIN_PRODUCTION_JWT_SECRET_LENGTH
  );
}

/**
 * Returns the configured JWT secret or throws a 500 configuration error.
 * Never falls back to a hardcoded secret.
 */
function requireJwtSecret() {
  if (!isJwtConfigured()) {
    const error = new Error(
      "Authentication service is not configured: JWT_SECRET is missing."
    );
    error.statusCode = 500;
    throw error;
  }
  return env.jwtSecret;
}

/**
 * Validates environment variables and fails fast in production when required
 * configuration is missing, placeholder, or too weak, without printing secrets.
 * Logs non-fatal warnings in dev/test when optional database/auth values are unset.
 */
function validateEnv(options = {}) {
  const targetEnv = String(options.nodeEnv ?? env.nodeEnv).trim() || "development";
  const mongoUri = String(options.mongoUri ?? env.mongoUri).trim();
  const jwtSecret = String(options.jwtSecret ?? env.jwtSecret).trim();
  const rawClientUrl = Object.prototype.hasOwnProperty.call(options, "clientUrl")
    ? options.clientUrl
    : targetEnv === "production"
      ? process.env.CLIENT_URL || ""
      : env.clientUrl;
  const resolvedOrigins = parseAllowedOrigins(rawClientUrl, targetEnv);
  const missing = [];
  const invalid = [];

  if (!mongoUri || mongoUri === "your_mongodb_connection_string") {
    missing.push("MONGODB_URI");
    invalid.push("MONGODB_URI (missing or placeholder)");
  }

  if (!isJwtConfigured(jwtSecret)) {
    missing.push("JWT_SECRET");
    invalid.push("JWT_SECRET (missing or placeholder)");
  } else if (
    targetEnv === "production" &&
    !isStrongProductionJwtSecret(jwtSecret)
  ) {
    invalid.push(
      `JWT_SECRET (must be at least ${MIN_PRODUCTION_JWT_SECRET_LENGTH} characters in production)`
    );
  }

  if (targetEnv === "production" && resolvedOrigins.length === 0) {
    missing.push("CLIENT_URL");
    invalid.push("CLIENT_URL (at least one allowed origin is required in production)");
  } else if (resolvedOrigins.includes("*")) {
    invalid.push("CLIENT_URL (wildcard '*' cannot be used with credentials: true)");
  }

  if (targetEnv === "production" && invalid.length > 0) {
    throw new Error(
      `Production environment configuration error: ${invalid.join(", ")}.`
    );
  }

  if (missing.length > 0) {
    console.warn(
      `Environment notice: ${missing.join(", ")} not configured. Running without live database/auth credentials.`
    );
  }

  return {
    isValid: invalid.length === 0,
    missing,
    invalid,
    allowedOrigins: resolvedOrigins,
  };
}

module.exports = {
  env,
  MIN_PRODUCTION_JWT_SECRET_LENGTH,
  parseTrustProxy,
  parseAllowedOrigins,
  isOriginAllowed,
  isJwtConfigured,
  isStrongProductionJwtSecret,
  requireJwtSecret,
  validateEnv,
};
