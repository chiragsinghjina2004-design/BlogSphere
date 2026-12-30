const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const User = require("../models/User");
const { requireJwtSecret } = require("../config/env");
const {
  normalizeTokenVersion,
  generateToken,
  verifyToken,
  formatSafeUser,
} = require("../utils/tokenUtils");
const {
  extractBearerToken,
  isTokenVersionCurrent,
} = require("../middleware/authMiddleware");
const {
  isValidHttpUrl,
  validateOptionalHttpUrl,
} = require("../utils/urlValidation");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_RESET_TTL_MS = 15 * 60 * 1000;

function validateStrongPassword(password, label = "New password") {
  if (typeof password !== "string" || password.length < 8 || password.length > 128) {
    return `${label} must be between 8 and 128 characters.`;
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return `${label} must contain at least one letter and one number.`;
  }
  return "";
}

function hashResetToken(rawToken) {
  return crypto.createHash("sha256").update(String(rawToken)).digest("hex");
}

function createHttpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

/**
 * POST /api/auth/register
 * Registers a new standard user account (role is always 'user').
 */
async function register(req, res, next) {
  try {
    const { name, email, password, avatar } = req.body || {};

    if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 80) {
      return next(createHttpError("Name must be between 2 and 80 characters.", 400));
    }

    if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
      return next(createHttpError("Please provide a valid email address.", 400));
    }

    const passwordError = validateStrongPassword(password, "Password");
    if (passwordError) {
      return next(createHttpError(passwordError, 400));
    }

    let validatedAvatar = "";
    if (avatar !== undefined) {
      const avatarCheck = validateOptionalHttpUrl(avatar, {
        label: "Avatar URL",
        maxLength: 500,
      });
      if (avatarCheck.error) {
        return next(createHttpError(avatarCheck.error, 400));
      }
      validatedAvatar = avatarCheck.value;
    }

    // Fail safely with 500 if JWT_SECRET is unconfigured before creating a user
    requireJwtSecret();

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return next(createHttpError("An account with this email already exists.", 409));
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      avatar: validatedAvatar,
      role: "user",
      status: "active",
      tokenVersion: 0,
    });

    const token = generateToken(user._id, user.tokenVersion);

    return res.status(201).json({
      success: true,
      message: "Registration successful.",
      data: {
        user: formatSafeUser(user),
        token,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/auth/login
 * Authenticates an existing active user and issues a signed JWT.
 */
async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};

    if (typeof email !== "string" || !email.trim() || typeof password !== "string" || !password) {
      return next(createHttpError("Email and password are required.", 400));
    }

    requireJwtSecret();

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select(
      "+password +tokenVersion"
    );

    if (!user || !user.password) {
      return next(createHttpError("Invalid email or password.", 401));
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return next(createHttpError("Invalid email or password.", 401));
    }

    if (user.status === "suspended") {
      return next(createHttpError("Your account has been suspended.", 403));
    }

    const token = generateToken(
      user._id,
      normalizeTokenVersion(user.tokenVersion)
    );

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      data: {
        user: formatSafeUser(user),
        token,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/auth/me
 * Returns the authenticated user's safe profile.
 */
function getMe(req, res) {
  return res.status(200).json({
    success: true,
    data: {
      user: req.user,
    },
  });
}

/**
 * PUT /api/auth/me
 * Updates permitted profile fields for the currently authenticated user only.
 * Privileged fields (email, password, role, status) are never modified here.
 */
async function updateMe(req, res, next) {
  try {
    const body = req.body || {};
    const updates = {};

    if (body.name !== undefined) {
      if (typeof body.name !== "string" || body.name.trim().length < 2 || body.name.trim().length > 80) {
        return next(createHttpError("Name must be between 2 and 80 characters.", 400));
      }
      updates.name = body.name.trim();
    }

    if (body.avatar !== undefined) {
      const avatarCheck = validateOptionalHttpUrl(body.avatar, {
        label: "Avatar URL",
        maxLength: 500,
      });
      if (avatarCheck.error) {
        return next(createHttpError(avatarCheck.error, 400));
      }
      updates.avatar = avatarCheck.value;
    }

    if (body.bio !== undefined) {
      if (typeof body.bio !== "string" || body.bio.trim().length > 500) {
        return next(createHttpError("Bio must be a string up to 500 characters.", 400));
      }
      updates.bio = body.bio.trim();
    }

    if (body.website !== undefined) {
      if (typeof body.website !== "string" || body.website.trim().length > 300) {
        return next(createHttpError("Website must be a valid URL string.", 400));
      }
      const trimmedWebsite = body.website.trim();
      if (trimmedWebsite && !isValidHttpUrl(trimmedWebsite)) {
        return next(createHttpError("Website must start with http:// or https://.", 400));
      }
      updates.website = trimmedWebsite;
    }

    if (body.socialLinks !== undefined) {
      if (!body.socialLinks || typeof body.socialLinks !== "object" || Array.isArray(body.socialLinks)) {
        return next(createHttpError("socialLinks must be an object.", 400));
      }
      const allowedSocialKeys = ["twitter", "github", "linkedin"];
      const sanitizedSocials = {
        twitter: req.user.socialLinks?.twitter || "",
        github: req.user.socialLinks?.github || "",
        linkedin: req.user.socialLinks?.linkedin || "",
      };

      for (const key of allowedSocialKeys) {
        if (body.socialLinks[key] !== undefined) {
          if (typeof body.socialLinks[key] !== "string" || body.socialLinks[key].trim().length > 300) {
            return next(createHttpError(`socialLinks.${key} must be a string up to 300 characters.`, 400));
          }
          sanitizedSocials[key] = body.socialLinks[key].trim();
        }
      }
      updates.socialLinks = sanitizedSocials;
    }

    if (Object.keys(updates).length === 0) {
      return next(
        createHttpError(
          "No permitted profile fields provided. Allowed fields: name, avatar, bio, website, socialLinks.",
          400
        )
      );
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      { $set: updates },
      { returnDocument: "after", runValidators: true }
    );

    if (!updatedUser) {
      return next(createHttpError("Authenticated user no longer exists.", 404));
    }

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully.",
      data: {
        user: formatSafeUser(updatedUser),
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PUT /api/auth/change-password
 * Authenticated: verifies current password and hashes a strong new password.
 */
async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body || {};

    if (typeof currentPassword !== "string" || !currentPassword) {
      return next(createHttpError("Current password is required.", 400));
    }

    const strengthError = validateStrongPassword(newPassword, "New password");
    if (strengthError) {
      return next(createHttpError(strengthError, 400));
    }

    if (currentPassword === newPassword) {
      return next(
        createHttpError(
          "New password must be different from your current password.",
          400
        )
      );
    }

    const user = await User.findById(req.user.id).select(
      "+password +passwordResetTokenHash +passwordResetExpiresAt +tokenVersion"
    );
    if (!user || !user.password) {
      return next(createHttpError("Authenticated user no longer exists.", 404));
    }

    if (user.status === "suspended") {
      return next(createHttpError("Your account has been suspended.", 403));
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return next(createHttpError("Current password is incorrect.", 401));
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    user.passwordResetTokenHash = null;
    user.passwordResetExpiresAt = null;
    user.tokenVersion = normalizeTokenVersion(user.tokenVersion) + 1;
    await user.save();

    return res.status(200).json({
      success: true,
      message:
        "Password updated successfully. Previously issued tokens have been invalidated.",
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/auth/forgot-password
 * Public: creates an expiring single-use SHA-256 hashed reset token without
 * exposing raw tokens in HTTP responses or claiming email delivery when unconfigured.
 */
async function forgotPassword(req, res, next) {
  try {
    const { email } = req.body || {};

    if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
      return next(createHttpError("Please provide a valid email address.", 400));
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select(
      "+passwordResetTokenHash +passwordResetExpiresAt"
    );

    if (user && user.status === "active") {
      const rawToken = crypto.randomBytes(32).toString("hex");
      user.passwordResetTokenHash = hashResetToken(rawToken);
      user.passwordResetExpiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);
      await user.save();
    }

    return res.status(200).json({
      success: true,
      message:
        "If an active account exists for that email, a password reset request has been recorded. Outbound email delivery is not configured in this environment.",
      data: {
        emailConfigured: false,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/auth/reset-password
 * Public: verifies an expiring single-use reset token and sets a new password.
 */
async function resetPassword(req, res, next) {
  try {
    const { token, newPassword } = req.body || {};

    if (typeof token !== "string" || !token.trim()) {
      return next(createHttpError("Password reset token is required.", 400));
    }

    const strengthError = validateStrongPassword(newPassword, "New password");
    if (strengthError) {
      return next(createHttpError(strengthError, 400));
    }

    const tokenHash = hashResetToken(token.trim());
    const user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: new Date() },
    }).select(
      "+password +passwordResetTokenHash +passwordResetExpiresAt +tokenVersion"
    );

    if (!user) {
      return next(
        createHttpError("Password reset token is invalid or has expired.", 400)
      );
    }

    if (user.status === "suspended") {
      return next(createHttpError("Your account has been suspended.", 403));
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    user.passwordResetTokenHash = null;
    user.passwordResetExpiresAt = null;
    user.tokenVersion = normalizeTokenVersion(user.tokenVersion) + 1;
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Password has been reset successfully.",
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/auth/logout
 * Invalidates the active session's JWT on the server by incrementing User.tokenVersion
 * when a valid Bearer token is provided; remains idempotent without raw token storage.
 */
async function logout(req, res, next) {
  try {
    const parsed = extractBearerToken(req.headers.authorization);
    if (!parsed.present || parsed.malformed) {
      return res.status(200).json({
        success: true,
        message: "Logged out cleanly. Please clear the JWT token on the client.",
        data: {
          serverSideRevocation: false,
          revoked: false,
        },
      });
    }

    try {
      const decoded = verifyToken(parsed.token);
      if (
        decoded &&
        decoded.id &&
        mongoose.Types.ObjectId.isValid(decoded.id)
      ) {
        const user = await User.findById(decoded.id).select("+tokenVersion");
        if (
          user &&
          user.status !== "suspended" &&
          isTokenVersionCurrent(decoded, user)
        ) {
          user.tokenVersion = normalizeTokenVersion(user.tokenVersion) + 1;
          await user.save();
          return res.status(200).json({
            success: true,
            message: "Logged out cleanly. Active JWT session invalidated.",
            data: {
              serverSideRevocation: true,
              revoked: true,
            },
          });
        }
      }
    } catch {
      // Malformed/expired/already-invalidated tokens are already inactive
    }

    return res.status(200).json({
      success: true,
      message: "Logged out cleanly. Session token is already inactive.",
      data: {
        serverSideRevocation: false,
        revoked: false,
      },
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  register,
  login,
  logout,
  getMe,
  updateMe,
  changePassword,
  forgotPassword,
  resetPassword,
};
