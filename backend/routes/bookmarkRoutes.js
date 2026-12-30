const express = require("express");
const {
  bookmarkBlog,
  removeBookmark,
  getBookmarkStatus,
  getMyBookmarks,
} = require("../controllers/bookmarkController");
const { protect } = require("../middleware/authMiddleware");
const { bookmarkWriteRateLimiter } = require("../middleware/rateLimitMiddleware");

const router = express.Router();

router.get("/bookmarks", protect, getMyBookmarks);
router.get("/blogs/:blogId/bookmark", protect, getBookmarkStatus);
router.post(
  "/blogs/:blogId/bookmark",
  protect,
  bookmarkWriteRateLimiter,
  bookmarkBlog
);
router.delete(
  "/blogs/:blogId/bookmark",
  protect,
  bookmarkWriteRateLimiter,
  removeBookmark
);

module.exports = router;
