const express = require("express");
const {
  getBlogComments,
  createComment,
  updateComment,
  deleteComment,
} = require("../controllers/commentController");
const { protect } = require("../middleware/authMiddleware");
const {
  commentCreateRateLimiter,
  commentUpdateRateLimiter,
} = require("../middleware/rateLimitMiddleware");

const router = express.Router();

router.get("/blogs/:blogId/comments", getBlogComments);
router.post(
  "/blogs/:blogId/comments",
  protect,
  commentCreateRateLimiter,
  createComment
);
router.put(
  "/comments/:commentId",
  protect,
  commentUpdateRateLimiter,
  updateComment
);
router.delete(
  "/comments/:commentId",
  protect,
  commentUpdateRateLimiter,
  deleteComment
);

module.exports = router;
