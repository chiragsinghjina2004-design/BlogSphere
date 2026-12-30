const morgan = require("morgan");
const { env } = require("../config/env");

const SENSITIVE_QUERY_KEYS = new Set([
  "token",
  "password",
  "newpassword",
  "currentpassword",
  "secret",
  "jwt",
  "authorization",
  "auth",
]);

/**
 * Masks sensitive query parameter values so accidental URL query tokens
 * or secrets are never written to HTTP request logs.
 */
function sanitizeRequestUrl(rawUrl) {
  const value = String(rawUrl || "/");
  const qIndex = value.indexOf("?");
  if (qIndex === -1) return value;

  const basePath = value.slice(0, qIndex);
  const queryPart = value.slice(qIndex + 1);
  try {
    const params = new URLSearchParams(queryPart);
    let mutated = false;
    for (const key of params.keys()) {
      if (SENSITIVE_QUERY_KEYS.has(key.toLowerCase())) {
        params.set(key, "[REDACTED]");
        mutated = true;
      }
    }
    if (!mutated) return value;
    const rebuilt = params.toString();
    return rebuilt ? `${basePath}?${rebuilt}` : basePath;
  } catch {
    return basePath;
  }
}

morgan.token("safe-url", (req) =>
  sanitizeRequestUrl(req.originalUrl || req.url || "/")
);

const DEV_FORMAT = ":method :safe-url :status :response-time ms - :res[content-length]";
const PROD_FORMAT =
  ":remote-addr :method :safe-url HTTP/:http-version :status :res[content-length] - :response-time ms";

/**
 * Creates Morgan HTTP logging middleware without logging authorization headers,
 * JWT tokens, passwords, request bodies, or MongoDB credentials.
 */
function createHttpLogger(options = {}) {
  const nodeEnv = options.nodeEnv || env.nodeEnv;
  const format = nodeEnv === "production" ? PROD_FORMAT : DEV_FORMAT;
  const skipFn =
    typeof options.skip === "function"
      ? options.skip
      : () => String(nodeEnv).toLowerCase() === "test";

  return morgan(format, {
    skip: skipFn,
    ...(options.stream ? { stream: options.stream } : {}),
  });
}

module.exports = {
  createHttpLogger,
  sanitizeRequestUrl,
};
