const express = require("express");
const {
  getPublishedBlogs,
  getPublishedBlogBySlug,
  incrementBlogView,
  createBlog,
  getMyBlogs,
  getMyDrafts,
  getMyBlogStats,
  getMyBlogById,
  updateBlog,
  deleteBlog,
  updateBlogStatus,
} = require("../controllers/blogController");
const { protect } = require("../middleware/authMiddleware");
const {
  blogCreateRateLimiter,
  blogUpdateRateLimiter,
  blogDeleteRateLimiter,
} = require("../middleware/rateLimitMiddleware");

const router = express.Router();

// Register fixed paths before dynamic /:slug (accepts published ObjectId or slug)
router.get("/", getPublishedBlogs);
router.get("/my-blogs", protect, getMyBlogs);
router.get("/my-blogs/:id", protect, getMyBlogById);
router.get("/my/drafts", protect, getMyDrafts);
router.get("/my/stats", protect, getMyBlogStats);
router.get("/:slug", getPublishedBlogBySlug);
router.post("/:id/view", incrementBlogView);

// Authenticated author (or admin for PUT /:id) routes
router.post("/", protect, blogCreateRateLimiter, createBlog);
router.put("/:id", protect, blogUpdateRateLimiter, updateBlog);
router.delete("/:id", protect, blogDeleteRateLimiter, deleteBlog);
router.patch("/:id/status", protect, blogUpdateRateLimiter, updateBlogStatus);

module.exports = router;
