const express = require("express");
const {
  getDashboardStats,
  getUsers,
  getUserById,
  updateUserStatus,
  updateUserRole,
  deleteUser,
  getAllBlogs,
  getBlogById,
  updateBlogStatus,
  toggleBlogFeatured,
  deleteBlog,
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  getContactMessages,
  getContactMessageById,
  updateContactMessageStatus,
  deleteContactMessage,
  getComments,
  getCommentById,
  updateCommentStatus,
  hideComment,
  restoreComment,
  deleteCommentByAdmin,
} = require("../controllers/adminController");
const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const { adminWriteRateLimiter } = require("../middleware/rateLimitMiddleware");

const router = express.Router();

// Every admin route requires an authenticated user with DB role 'admin'
router.use(protect, authorizeRoles("admin"));

// Dashboard stats
router.get("/dashboard/stats", getDashboardStats);

// User management
router.get("/users", getUsers);
router.get("/users/:userId", getUserById);
router.patch("/users/:userId/status", adminWriteRateLimiter, updateUserStatus);
router.patch("/users/:userId/role", adminWriteRateLimiter, updateUserRole);
router.delete("/users/:userId", adminWriteRateLimiter, deleteUser);

// Blog management
router.get("/blogs", getAllBlogs);
router.get("/blogs/:blogId", getBlogById);
router.patch("/blogs/:blogId/status", adminWriteRateLimiter, updateBlogStatus);
router.patch(
  "/blogs/:blogId/featured",
  adminWriteRateLimiter,
  toggleBlogFeatured
);
router.delete("/blogs/:blogId", adminWriteRateLimiter, deleteBlog);

// Category management
router.get("/categories", getCategories);
router.post("/categories", adminWriteRateLimiter, createCategory);
router.put("/categories/:categoryId", adminWriteRateLimiter, updateCategory);
router.delete("/categories/:categoryId", adminWriteRateLimiter, deleteCategory);

// Contact message management
router.get("/contacts", getContactMessages);
router.get("/contacts/:messageId", getContactMessageById);
router.patch(
  "/contacts/:messageId/status",
  adminWriteRateLimiter,
  updateContactMessageStatus
);
router.delete(
  "/contacts/:messageId",
  adminWriteRateLimiter,
  deleteContactMessage
);

// Comment moderation
router.get("/comments", getComments);
router.get("/comments/:commentId", getCommentById);
router.patch(
  "/comments/:commentId/status",
  adminWriteRateLimiter,
  updateCommentStatus
);
router.patch("/comments/:commentId/hide", adminWriteRateLimiter, hideComment);
router.patch(
  "/comments/:commentId/restore",
  adminWriteRateLimiter,
  restoreComment
);
router.delete(
  "/comments/:commentId",
  adminWriteRateLimiter,
  deleteCommentByAdmin
);

module.exports = router;
