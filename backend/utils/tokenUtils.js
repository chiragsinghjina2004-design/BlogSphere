const jwt = require("jsonwebtoken");
const { env, requireJwtSecret } = require("../config/env");

/**
 * Normalizes a user's tokenVersion counter safely, treating legacy records
 * without the field as version 0.
 */
function normalizeTokenVersion(version) {
  return typeof version === "number" && Number.isInteger(version) && version >= 0
    ? version
    : 0;
}

/**
 * Generates a signed JWT containing the user's database ID and token version.
 */
function generateToken(userId, tokenVersion = 0) {
  const secret = requireJwtSecret();
  return jwt.sign(
    {
      id: String(userId),
      tv: normalizeTokenVersion(tokenVersion),
    },
    secret,
    {
      expiresIn: env.jwtExpiresIn,
    }
  );
}

/**
 * Verifies a JWT using the configured secret.
 */
function verifyToken(token) {
  const secret = requireJwtSecret();
  return jwt.verify(token, secret);
}

/**
 * Returns a sanitized user object safe for API responses and req.user.
 */
function formatSafeUser(user) {
  if (!user) return null;

  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    avatar: user.avatar || "",
    bio: user.bio || "",
    website: user.website || "",
    socialLinks: {
      twitter: user.socialLinks?.twitter || "",
      github: user.socialLinks?.github || "",
      linkedin: user.socialLinks?.linkedin || "",
    },
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

module.exports = {
  normalizeTokenVersion,
  generateToken,
  verifyToken,
  formatSafeUser,
};
