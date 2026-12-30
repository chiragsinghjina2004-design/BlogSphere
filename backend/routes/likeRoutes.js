const express = require("express");
const {
  likeBlog,
  unlikeBlog,
  getBlogLikes,
} = require("../controllers/likeController");
const { protect, optionalAuth } = require("../middleware/authMiddleware");
const { likeWriteRateLimiter } = require("../middleware/rateLimitMiddleware");

const router = express.Router();

router.get("/:blogId/likes", optionalAuth, getBlogLikes);
router.post("/:blogId/like", protect, likeWriteRateLimiter, likeBlog);
router.delete("/:blogId/like", protect, likeWriteRateLimiter, unlikeBlog);

module.exports = router;
