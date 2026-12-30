const mongoose = require("mongoose");
const User = require("../models/User");
const {
  normalizeTokenVersion,
  verifyToken,
  formatSafeUser,
} = require("../utils/tokenUtils");

function extractBearerToken(authHeader) {
  if (!authHeader || typeof authHeader !== "string") {
    return { present: false, malformed: false, token: "" };
  }
  const parts = authHeader.split(" ");
  if (parts.length !== 2 || parts[0] !== "Bearer" || !parts[1].trim()) {
    return { present: true, malformed: true, token: "" };
  }
  return { present: true, malformed: false, token: parts[1].trim() };
}

function isTokenVersionCurrent(decoded, user) {
  if (decoded.tv !== undefined) {
    if (!Number.isInteger(decoded.tv) || decoded.tv < 0) {
      return false;
    }
  }
  const tokenVersionClaim = decoded.tv === undefined ? 0 : decoded.tv;
  const userVersion = normalizeTokenVersion(user?.tokenVersion);
  return tokenVersionClaim === userVersion;
}

/**
 * Authenticates requests using a Bearer JWT in the Authorization header,
 * verifies the token, loads the live user from MongoDB, and attaches req.user.
 */
async function protect(req, res, next) {
  try {
    const parsed = extractBearerToken(req.headers.authorization);

    if (!parsed.present) {
      const error = new Error("Authorization header is required.");
      error.statusCode = 401;
      return next(error);
    }

    if (parsed.malformed) {
      const error = new Error(
        "Invalid authorization format. Expected 'Bearer <token>'."
      );
      error.statusCode = 401;
      return next(error);
    }

    const token = parsed.token;
    let decoded;

    try {
      decoded = verifyToken(token);
    } catch (err) {
      if (err.statusCode === 500) {
        return next(err);
      }
      const message =
        err.name === "TokenExpiredError"
          ? "Authentication token has expired."
          : "Invalid authentication token.";
      const authError = new Error(message);
      authError.statusCode = 401;
      return next(authError);
    }

    if (!decoded || !decoded.id || !mongoose.Types.ObjectId.isValid(decoded.id)) {
      const error = new Error("Invalid authentication token payload.");
      error.statusCode = 401;
      return next(error);
    }

    const user = await User.findById(decoded.id).select("+tokenVersion");
    if (!user) {
      const error = new Error("User belonging to this token no longer exists.");
      error.statusCode = 401;
      return next(error);
    }

    if (user.status === "suspended") {
      const error = new Error("Your account has been suspended.");
      error.statusCode = 403;
      return next(error);
    }

    if (!isTokenVersionCurrent(decoded, user)) {
      const error = new Error(
        "Authentication token has been invalidated. Please log in again."
      );
      error.statusCode = 401;
      return next(error);
    }

    req.user = formatSafeUser(user);
    return next();
  } catch (error) {
    return next(error);
  }
}

/**
 * Optionally attaches req.user when a valid Bearer token is present,
 * leaving req.user as null for unauthenticated or invalid public requests.
 */
async function optionalAuth(req, res, next) {
  req.user = null;
  const parsed = extractBearerToken(req.headers.authorization);
  if (!parsed.present || parsed.malformed) {
    return next();
  }

  try {
    const decoded = verifyToken(parsed.token);
    if (!decoded || !decoded.id || !mongoose.Types.ObjectId.isValid(decoded.id)) {
      return next();
    }
    const user = await User.findById(decoded.id).select("+tokenVersion");
    if (
      user &&
      user.status !== "suspended" &&
      isTokenVersionCurrent(decoded, user)
    ) {
      req.user = formatSafeUser(user);
    }
  } catch {
    req.user = null;
  }

  return next();
}

module.exports = {
  protect,
  optionalAuth,
  extractBearerToken,
  isTokenVersionCurrent,
};
