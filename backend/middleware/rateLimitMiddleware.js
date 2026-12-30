const { rateLimit, ipKeyGenerator } = require("express-rate-limit");

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
const ONE_HOUR_MS = 60 * 60 * 1000;
const ONE_MINUTE_MS = 60 * 1000;

/**
 * Derives a rate-limit key using authenticated user ID when available,
 * falling back to IPv6-normalized client IP for unauthenticated requests.
 */
function userOrIpKeyGenerator(req) {
  if (req.user && req.user.id) {
    return `user:${req.user.id}`;
  }
  return `ip:${ipKeyGenerator(req.ip || "unknown")}`;
}

/**
 * Derives an IPv6-normalized IP key for unauthenticated endpoints.
 */
function ipOnlyKeyGenerator(req) {
  return `ip:${ipKeyGenerator(req.ip || "unknown")}`;
}

/**
 * Creates a reusable rate-limit middleware with consistent JSON 429 responses
 * and standard RateLimit-* headers.
 */
function createRateLimiter(options = {}) {
  return rateLimit({
    windowMs: options.windowMs || FIFTEEN_MINUTES_MS,
    max: options.max || 15,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: options.keyGenerator || ipOnlyKeyGenerator,
    skip: options.skip,
    handler: (req, res) => {
      res.status(429).json({
        success: false,
        message:
          options.message || "Too many requests. Please try again later.",
      });
    },
  });
}

// Generous global limiter for public & authenticated GET/HEAD reads (skips /api/health)
const publicApiRateLimiter = createRateLimiter({
  windowMs: ONE_MINUTE_MS,
  max: 120,
  keyGenerator: ipOnlyKeyGenerator,
  skip: (req) =>
    req.path === "/health" ||
    req.originalUrl === "/api/health" ||
    req.originalUrl === "/api/v1/health" ||
    req.path === "/ready" ||
    req.originalUrl === "/api/ready" ||
    req.originalUrl === "/api/v1/ready" ||
    (req.method !== "GET" && req.method !== "HEAD"),
  message: "Too many read requests. Please try again in a minute.",
});

// Authentication & public form limiters (IP-keyed)
const registerRateLimiter = createRateLimiter({
  windowMs: FIFTEEN_MINUTES_MS,
  max: 5,
  keyGenerator: ipOnlyKeyGenerator,
  message: "Too many registration attempts. Please try again later.",
});

const loginRateLimiter = createRateLimiter({
  windowMs: FIFTEEN_MINUTES_MS,
  max: 10,
  keyGenerator: ipOnlyKeyGenerator,
  message: "Too many login attempts. Please try again later.",
});

const contactRateLimiter = createRateLimiter({
  windowMs: FIFTEEN_MINUTES_MS,
  max: 5,
  keyGenerator: ipOnlyKeyGenerator,
  message: "Too many contact submissions. Please try again later.",
});

// Authenticated user-keyed write limiters (protect middleware must run first)
const profileUpdateRateLimiter = createRateLimiter({
  windowMs: FIFTEEN_MINUTES_MS,
  max: 20,
  keyGenerator: userOrIpKeyGenerator,
  message: "Too many profile update requests. Please try again later.",
});

const blogCreateRateLimiter = createRateLimiter({
  windowMs: ONE_HOUR_MS,
  max: 10,
  keyGenerator: userOrIpKeyGenerator,
  message: "Too many blog creation requests. Please try again later.",
});

const blogUpdateRateLimiter = createRateLimiter({
  windowMs: ONE_HOUR_MS,
  max: 20,
  keyGenerator: userOrIpKeyGenerator,
  message: "Too many blog update requests. Please try again later.",
});

const blogDeleteRateLimiter = createRateLimiter({
  windowMs: ONE_HOUR_MS,
  max: 10,
  keyGenerator: userOrIpKeyGenerator,
  message: "Too many blog deletion requests. Please try again later.",
});

const commentCreateRateLimiter = createRateLimiter({
  windowMs: FIFTEEN_MINUTES_MS,
  max: 10,
  keyGenerator: userOrIpKeyGenerator,
  message: "Too many comment submissions. Please try again later.",
});

const commentUpdateRateLimiter = createRateLimiter({
  windowMs: FIFTEEN_MINUTES_MS,
  max: 20,
  keyGenerator: userOrIpKeyGenerator,
  message: "Too many comment modification requests. Please try again later.",
});

const likeWriteRateLimiter = createRateLimiter({
  windowMs: FIFTEEN_MINUTES_MS,
  max: 30,
  keyGenerator: userOrIpKeyGenerator,
  message: "Too many like requests. Please slow down and try again later.",
});

const bookmarkWriteRateLimiter = createRateLimiter({
  windowMs: FIFTEEN_MINUTES_MS,
  max: 30,
  keyGenerator: userOrIpKeyGenerator,
  message: "Too many bookmark requests. Please slow down and try again later.",
});

const adminWriteRateLimiter = createRateLimiter({
  windowMs: FIFTEEN_MINUTES_MS,
  max: 30,
  keyGenerator: userOrIpKeyGenerator,
  message: "Too many admin moderation requests. Please try again later.",
});

const passwordChangeRateLimiter = createRateLimiter({
  windowMs: FIFTEEN_MINUTES_MS,
  max: 10,
  keyGenerator: userOrIpKeyGenerator,
  message: "Too many password change attempts. Please try again later.",
});

const forgotPasswordRateLimiter = createRateLimiter({
  windowMs: FIFTEEN_MINUTES_MS,
  max: 5,
  keyGenerator: ipOnlyKeyGenerator,
  message: "Too many password reset requests. Please try again later.",
});

const resetPasswordRateLimiter = createRateLimiter({
  windowMs: FIFTEEN_MINUTES_MS,
  max: 10,
  keyGenerator: ipOnlyKeyGenerator,
  message: "Too many password reset attempts. Please try again later.",
});

module.exports = {
  createRateLimiter,
  createAuthRateLimiter: createRateLimiter,
  userOrIpKeyGenerator,
  ipOnlyKeyGenerator,
  publicApiRateLimiter,
  registerRateLimiter,
  loginRateLimiter,
  contactRateLimiter,
  profileUpdateRateLimiter,
  blogCreateRateLimiter,
  blogUpdateRateLimiter,
  blogDeleteRateLimiter,
  commentCreateRateLimiter,
  commentUpdateRateLimiter,
  likeWriteRateLimiter,
  bookmarkWriteRateLimiter,
  adminWriteRateLimiter,
  passwordChangeRateLimiter,
  forgotPasswordRateLimiter,
  resetPasswordRateLimiter,
  passwordResetRateLimiter: forgotPasswordRateLimiter,
};
