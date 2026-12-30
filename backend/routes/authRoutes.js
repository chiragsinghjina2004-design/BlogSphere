const express = require("express");
const {
  register,
  login,
  logout,
  getMe,
  updateMe,
  changePassword,
  forgotPassword,
  resetPassword,
} = require("../controllers/authController");
const { protect } = require("../middleware/authMiddleware");
const {
  registerRateLimiter,
  loginRateLimiter,
  profileUpdateRateLimiter,
  passwordChangeRateLimiter,
  forgotPasswordRateLimiter,
  resetPasswordRateLimiter,
} = require("../middleware/rateLimitMiddleware");

const router = express.Router();

router.post("/register", registerRateLimiter, register);
router.post("/login", loginRateLimiter, login);
router.post("/logout", logout);
router.post("/forgot-password", forgotPasswordRateLimiter, forgotPassword);
router.post("/reset-password", resetPasswordRateLimiter, resetPassword);
router.get("/me", protect, getMe);
router.put("/me", protect, profileUpdateRateLimiter, updateMe);
router.put(
  "/change-password",
  protect,
  passwordChangeRateLimiter,
  changePassword
);

module.exports = router;
