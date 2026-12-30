const mongoose = require("mongoose");
const User = require("../models/User");
const Blog = require("../models/Blog");
const Category = require("../models/Category");
const Comment = require("../models/Comment");
const Like = require("../models/Like");
const Bookmark = require("../models/Bookmark");
const ContactMessage = require("../models/ContactMessage");
const { formatSafeUser } = require("../utils/tokenUtils");
const { slugify } = require("../utils/slugUtils");
const { runWithTransactionFallback } = require("../utils/transactionUtils");
const {
  MAX_SEARCH_LENGTH,
  MAX_LIMIT,
  escapeRegex,
  parsePositiveInt,
} = require("../utils/blogQueryUtils");

const ALLOWED_USER_ROLES = ["user", "admin"];
const ALLOWED_USER_STATUSES = ["active", "suspended"];
const ALLOWED_BLOG_STATUSES = ["draft", "published"];
const ALLOWED_COMMENT_STATUSES = ["active", "hidden"];
const ALLOWED_CONTACT_STATUSES = ["new", "read", "resolved"];

function createHttpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function buildPagination(page, limit, totalItems) {
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);
  return {
    currentPage: page,
    totalPages,
    totalItems,
    limit,
    hasNextPage: totalPages > 0 && page < totalPages,
    hasPrevPage: totalPages > 0 && page > 1,
  };
}

/**
 * GET /api/admin/dashboard/stats
 */
async function getDashboardStats(req, res, next) {
  try {
    const [
      totalUsers,
      activeUsers,
      suspendedUsers,
      totalBlogs,
      publishedBlogs,
      draftBlogs,
      totalComments,
      newContactMessages,
      totalContactMessages,
      recentUsersRaw,
      recentBlogs,
    ] = await Promise.all([
      User.countDocuments({}),
      User.countDocuments({ status: "active" }),
      User.countDocuments({ status: "suspended" }),
      Blog.countDocuments({}),
      Blog.countDocuments({ status: "published" }),
      Blog.countDocuments({ status: "draft" }),
      Comment.countDocuments({}),
      ContactMessage.countDocuments({ status: "new" }),
      ContactMessage.countDocuments({}),
      User.find({})
        .select("-password")
        .sort({ createdAt: -1 })
        .limit(5),
      Blog.find({})
        .populate("author", "name avatar")
        .populate("category", "name slug")
        .sort({ updatedAt: -1, createdAt: -1 })
        .limit(5),
    ]);

    const recentUsers = (recentUsersRaw || []).map(formatSafeUser);

    return res.status(200).json({
      success: true,
      data: {
        stats: {
          totalUsers,
          activeUsers,
          suspendedUsers,
          totalBlogs,
          publishedBlogs,
          draftBlogs,
          totalComments,
          newContactMessages,
          totalContactMessages,
        },
        recentUsers,
        recentBlogs: recentBlogs || [],
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/admin/users
 */
async function getUsers(req, res, next) {
  try {
    const page = parsePositiveInt(req.query.page, 1, "page");
    const limit = Math.min(
      MAX_LIMIT,
      parsePositiveInt(req.query.limit, 10, "limit")
    );
    const skip = (page - 1) * limit;

    const filter = {};

    if (req.query.search !== undefined) {
      if (typeof req.query.search !== "string") {
        return next(createHttpError("Search parameter must be a string.", 400));
      }
      const trimmed = req.query.search.trim();
      if (trimmed.length > MAX_SEARCH_LENGTH) {
        return next(
          createHttpError(
            `Search query cannot exceed ${MAX_SEARCH_LENGTH} characters.`,
            400
          )
        );
      }
      if (trimmed) {
        const pattern = { $regex: escapeRegex(trimmed), $options: "i" };
        filter.$or = [{ name: pattern }, { email: pattern }];
      }
    }

    if (req.query.role !== undefined && req.query.role !== "") {
      const role = String(req.query.role).trim().toLowerCase();
      if (!ALLOWED_USER_ROLES.includes(role)) {
        return next(
          createHttpError("Role filter must be 'user' or 'admin'.", 400)
        );
      }
      filter.role = role;
    }

    if (req.query.status !== undefined && req.query.status !== "") {
      const status = String(req.query.status).trim().toLowerCase();
      if (!ALLOWED_USER_STATUSES.includes(status)) {
        return next(
          createHttpError("Status filter must be 'active' or 'suspended'.", 400)
        );
      }
      filter.status = status;
    }

    const [usersRaw, totalUsers] = await Promise.all([
      User.find(filter)
        .select("-password")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      User.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        users: (usersRaw || []).map(formatSafeUser),
        pagination: buildPagination(page, limit, totalUsers),
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/admin/users/:userId
 */
async function getUserById(req, res, next) {
  try {
    const { userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return next(createHttpError("Invalid user ID.", 400));
    }

    const user = await User.findById(userId).select("-password");
    if (!user) {
      return next(createHttpError("User not found.", 404));
    }

    const [blogsCount, commentsCount] = await Promise.all([
      Blog.countDocuments({ author: user._id }),
      Comment.countDocuments({ author: user._id }),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        user: formatSafeUser(user),
        activity: {
          blogsCount,
          commentsCount,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PATCH /api/admin/users/:userId/status
 */
async function updateUserStatus(req, res, next) {
  try {
    const { userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return next(createHttpError("Invalid user ID.", 400));
    }

    const rawStatus = req.body?.status;
    if (typeof rawStatus !== "string") {
      return next(
        createHttpError("Status is required ('active' or 'suspended').", 400)
      );
    }

    const nextStatus = rawStatus.trim().toLowerCase();
    if (!ALLOWED_USER_STATUSES.includes(nextStatus)) {
      return next(
        createHttpError("Status must be 'active' or 'suspended'.", 400)
      );
    }

    if (String(userId) === String(req.user.id) && nextStatus === "suspended") {
      return next(
        createHttpError("Admins cannot suspend their own account.", 400)
      );
    }

    const user = await User.findById(userId).select("-password");
    if (!user) {
      return next(createHttpError("User not found.", 404));
    }

    user.status = nextStatus;
    await user.save();

    return res.status(200).json({
      success: true,
      message: `User status updated to ${nextStatus}.`,
      data: {
        user: formatSafeUser(user),
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PATCH /api/admin/users/:userId/role
 */
async function updateUserRole(req, res, next) {
  try {
    const { userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return next(createHttpError("Invalid user ID.", 400));
    }

    const rawRole = req.body?.role;
    if (typeof rawRole !== "string") {
      return next(createHttpError("Role is required ('user' or 'admin').", 400));
    }

    const nextRole = rawRole.trim().toLowerCase();
    if (!ALLOWED_USER_ROLES.includes(nextRole)) {
      return next(createHttpError("Role must be 'user' or 'admin'.", 400));
    }

    if (String(userId) === String(req.user.id) && nextRole !== "admin") {
      return next(
        createHttpError("Admins cannot remove their own admin role.", 400)
      );
    }

    const user = await User.findById(userId).select("-password");
    if (!user) {
      return next(createHttpError("User not found.", 404));
    }

    user.role = nextRole;
    await user.save();

    return res.status(200).json({
      success: true,
      message: `User role updated to ${nextRole}.`,
      data: {
        user: formatSafeUser(user),
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/admin/users/:userId
 * Deletes a user and cascades cleanup of authored blogs and user engagement records.
 */
async function deleteUser(req, res, next) {
  try {
    const { userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return next(createHttpError("Invalid user ID.", 400));
    }

    if (String(userId) === String(req.user.id)) {
      return next(
        createHttpError("Admins cannot delete their own account.", 400)
      );
    }

    const user = await User.findById(userId).select("-password");
    if (!user) {
      return next(createHttpError("User not found.", 404));
    }

    const safeDeletedUser = formatSafeUser(user);

    const { result: cleanup, transactional } = await runWithTransactionFallback(
      async (session) => {
        const sessionOpt = session ? { session } : undefined;
        const blogQuery = Blog.find({ author: user._id }).select("_id");
        if (session && typeof blogQuery.session === "function") {
          blogQuery.session(session);
        }
        const authoredBlogs = await blogQuery;
        const authoredBlogIds = (authoredBlogs || []).map((b) => b._id);

        const commentFilter =
          authoredBlogIds.length > 0
            ? { $or: [{ author: user._id }, { blog: { $in: authoredBlogIds } }] }
            : { author: user._id };
        const userEngFilter =
          authoredBlogIds.length > 0
            ? { $or: [{ user: user._id }, { blog: { $in: authoredBlogIds } }] }
            : { user: user._id };

        const [commentRes, likeRes, bookmarkRes, blogRes] = await Promise.all([
          Comment.deleteMany(commentFilter, sessionOpt),
          Like.deleteMany(userEngFilter, sessionOpt),
          Bookmark.deleteMany(userEngFilter, sessionOpt),
          Blog.deleteMany({ author: user._id }, sessionOpt),
        ]);

        await User.findByIdAndDelete(user._id, sessionOpt);

        return {
          deletedBlogs: blogRes?.deletedCount ?? authoredBlogIds.length,
          deletedComments: commentRes?.deletedCount || 0,
          deletedLikes: likeRes?.deletedCount || 0,
          deletedBookmarks: bookmarkRes?.deletedCount || 0,
        };
      }
    );

    return res.status(200).json({
      success: true,
      message: "User and associated content deleted successfully.",
      data: {
        user: safeDeletedUser,
        cleanup: {
          ...cleanup,
          transactional,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/admin/blogs
 */
async function getAllBlogs(req, res, next) {
  try {
    const page = parsePositiveInt(req.query.page, 1, "page");
    const limit = Math.min(
      MAX_LIMIT,
      parsePositiveInt(req.query.limit, 10, "limit")
    );
    const skip = (page - 1) * limit;

    const filter = {};

    if (req.query.search !== undefined) {
      if (typeof req.query.search !== "string") {
        return next(createHttpError("Search parameter must be a string.", 400));
      }
      const trimmed = req.query.search.trim();
      if (trimmed.length > MAX_SEARCH_LENGTH) {
        return next(
          createHttpError(
            `Search query cannot exceed ${MAX_SEARCH_LENGTH} characters.`,
            400
          )
        );
      }
      if (trimmed) {
        const pattern = { $regex: escapeRegex(trimmed), $options: "i" };
        filter.$or = [{ title: pattern }, { excerpt: pattern }];
      }
    }

    if (req.query.status !== undefined && req.query.status !== "") {
      const status = String(req.query.status).trim().toLowerCase();
      if (status !== "all") {
        if (!ALLOWED_BLOG_STATUSES.includes(status)) {
          return next(
            createHttpError(
              "Status filter must be 'draft' or 'published'.",
              400
            )
          );
        }
        filter.status = status;
      }
    }

    if (req.query.category !== undefined && req.query.category !== "") {
      const rawCat = String(req.query.category).trim();
      if (rawCat.toLowerCase() !== "all") {
        if (!mongoose.Types.ObjectId.isValid(rawCat)) {
          return next(createHttpError("Invalid category ID.", 400));
        }
        filter.category = new mongoose.Types.ObjectId(rawCat);
      }
    }

    const [blogs, totalBlogs] = await Promise.all([
      Blog.find(filter)
        .populate("author", "name email role")
        .populate("category", "name slug")
        .sort({ updatedAt: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Blog.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        blogs: blogs || [],
        pagination: buildPagination(page, limit, totalBlogs),
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/admin/blogs/:blogId
 */
async function getBlogById(req, res, next) {
  try {
    const { blogId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(blogId)) {
      return next(createHttpError("Invalid blog ID.", 400));
    }

    const blog = await Blog.findById(blogId)
      .populate("author", "name email role")
      .populate("category", "name slug");

    if (!blog) {
      return next(createHttpError("Blog not found.", 404));
    }

    return res.status(200).json({
      success: true,
      data: {
        blog,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PATCH /api/admin/blogs/:blogId/status
 */
async function updateBlogStatus(req, res, next) {
  try {
    const { blogId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(blogId)) {
      return next(createHttpError("Invalid blog ID.", 400));
    }

    const rawStatus = req.body?.status;
    if (typeof rawStatus !== "string") {
      return next(
        createHttpError("Status is required ('draft' or 'published').", 400)
      );
    }

    const nextStatus = rawStatus.trim().toLowerCase();
    if (!ALLOWED_BLOG_STATUSES.includes(nextStatus)) {
      return next(
        createHttpError("Status must be 'draft' or 'published'.", 400)
      );
    }

    const blog = await Blog.findById(blogId);
    if (!blog) {
      return next(createHttpError("Blog not found.", 404));
    }

    blog.status = nextStatus;
    blog.publishedAt =
      nextStatus === "published" ? blog.publishedAt || new Date() : null;
    await blog.save();

    const updated = await Blog.findById(blog._id)
      .populate("author", "name email role")
      .populate("category", "name slug");

    return res.status(200).json({
      success: true,
      message: `Blog status updated to ${nextStatus}.`,
      data: {
        blog: updated || blog,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PATCH /api/admin/blogs/:blogId/featured
 */
async function toggleBlogFeatured(req, res, next) {
  try {
    const { blogId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(blogId)) {
      return next(createHttpError("Invalid blog ID.", 400));
    }

    const blog = await Blog.findById(blogId);
    if (!blog) {
      return next(createHttpError("Blog not found.", 404));
    }

    if (req.body?.isFeatured !== undefined) {
      if (typeof req.body.isFeatured !== "boolean") {
        return next(createHttpError("isFeatured must be a boolean.", 400));
      }
      blog.isFeatured = req.body.isFeatured;
    } else {
      blog.isFeatured = !blog.isFeatured;
    }

    await blog.save();

    const updated = await Blog.findById(blog._id)
      .populate("author", "name email role")
      .populate("category", "name slug");

    return res.status(200).json({
      success: true,
      message: `Blog featured status set to ${blog.isFeatured}.`,
      data: {
        blog: updated || blog,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/admin/blogs/:blogId
 * Deletes blog and cleans up associated comments, likes, and bookmarks.
 */
async function deleteBlog(req, res, next) {
  try {
    const { blogId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(blogId)) {
      return next(createHttpError("Invalid blog ID.", 400));
    }

    const blog = await Blog.findById(blogId);
    if (!blog) {
      return next(createHttpError("Blog not found.", 404));
    }

    const [commentResult, likeResult, bookmarkResult] = await Promise.all([
      Comment.deleteMany({ blog: blog._id }),
      Like.deleteMany({ blog: blog._id }),
      Bookmark.deleteMany({ blog: blog._id }),
    ]);

    await Blog.findByIdAndDelete(blog._id);

    return res.status(200).json({
      success: true,
      message: "Blog and associated engagement records deleted.",
      data: {
        cleanup: {
          deletedComments: commentResult?.deletedCount || 0,
          deletedLikes: likeResult?.deletedCount || 0,
          deletedBookmarks: bookmarkResult?.deletedCount || 0,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/admin/categories
 */
async function getCategories(req, res, next) {
  try {
    const [categories, counts] = await Promise.all([
      Category.find({}).sort({ name: 1 }),
      Blog.aggregate([{ $group: { _id: "$category", count: { $sum: 1 } } }]),
    ]);

    const countMap = new Map(
      (counts || []).map((item) => [String(item._id), item.count])
    );

    const enriched = (categories || []).map((cat) => {
      const obj = typeof cat.toObject === "function" ? cat.toObject() : { ...cat };
      obj.blogCount = countMap.get(String(obj._id)) || 0;
      return obj;
    });

    return res.status(200).json({
      success: true,
      data: {
        categories: enriched,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/admin/categories
 */
async function createCategory(req, res, next) {
  try {
    const { name, slug: rawSlug, description } = req.body || {};

    if (
      typeof name !== "string" ||
      name.trim().length < 2 ||
      name.trim().length > 60
    ) {
      return next(
        createHttpError("Category name must be between 2 and 60 characters.", 400)
      );
    }

    if (
      description !== undefined &&
      (typeof description !== "string" || description.trim().length > 300)
    ) {
      return next(
        createHttpError("Description cannot exceed 300 characters.", 400)
      );
    }

    const trimmedName = name.trim();
    const targetSlug =
      typeof rawSlug === "string" && rawSlug.trim()
        ? slugify(rawSlug)
        : slugify(trimmedName);

    const duplicate = await Category.findOne({
      $or: [
        { slug: targetSlug },
        { name: { $regex: `^${escapeRegex(trimmedName)}$`, $options: "i" } },
      ],
    }).select("_id");

    if (duplicate) {
      return next(
        createHttpError(
          "A category with this name or slug already exists.",
          409
        )
      );
    }

    const category = await Category.create({
      name: trimmedName,
      slug: targetSlug,
      description: typeof description === "string" ? description.trim() : "",
    });

    return res.status(201).json({
      success: true,
      message: "Category created successfully.",
      data: {
        category,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PUT /api/admin/categories/:categoryId
 */
async function updateCategory(req, res, next) {
  try {
    const { categoryId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(categoryId)) {
      return next(createHttpError("Invalid category ID.", 400));
    }

    const category = await Category.findById(categoryId);
    if (!category) {
      return next(createHttpError("Category not found.", 404));
    }

    const { name, slug: rawSlug, description } = req.body || {};
    let hasUpdates = false;

    let nextName = category.name;
    let nextSlug = category.slug;

    if (name !== undefined) {
      if (
        typeof name !== "string" ||
        name.trim().length < 2 ||
        name.trim().length > 60
      ) {
        return next(
          createHttpError(
            "Category name must be between 2 and 60 characters.",
            400
          )
        );
      }
      nextName = name.trim();
      if (rawSlug === undefined) {
        nextSlug = slugify(nextName);
      }
      hasUpdates = true;
    }

    if (rawSlug !== undefined) {
      if (typeof rawSlug !== "string" || !rawSlug.trim()) {
        return next(createHttpError("Category slug cannot be empty.", 400));
      }
      nextSlug = slugify(rawSlug);
      hasUpdates = true;
    }

    if (description !== undefined) {
      if (typeof description !== "string" || description.trim().length > 300) {
        return next(
          createHttpError("Description cannot exceed 300 characters.", 400)
        );
      }
      category.description = description.trim();
      hasUpdates = true;
    }

    if (!hasUpdates) {
      return next(
        createHttpError(
          "No category fields provided. Allowed: name, slug, description.",
          400
        )
      );
    }

    const duplicate = await Category.findOne({
      _id: { $ne: category._id },
      $or: [
        { slug: nextSlug },
        { name: { $regex: `^${escapeRegex(nextName)}$`, $options: "i" } },
      ],
    }).select("_id");

    if (duplicate) {
      return next(
        createHttpError(
          "Another category with this name or slug already exists.",
          409
        )
      );
    }

    category.name = nextName;
    category.slug = nextSlug;
    await category.save();

    return res.status(200).json({
      success: true,
      message: "Category updated successfully.",
      data: {
        category,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/admin/categories/:categoryId
 * Safely prevents deletion if any blogs still reference this category.
 */
async function deleteCategory(req, res, next) {
  try {
    const { categoryId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(categoryId)) {
      return next(createHttpError("Invalid category ID.", 400));
    }

    const category = await Category.findById(categoryId);
    if (!category) {
      return next(createHttpError("Category not found.", 404));
    }

    const referencingCount = await Blog.countDocuments({
      category: category._id,
    });

    if (referencingCount > 0) {
      return next(
        createHttpError(
          `Cannot delete category "${category.name}" while ${referencingCount} blog(s) reference it. Reassign those blogs first.`,
          409
        )
      );
    }

    await Category.findByIdAndDelete(category._id);

    return res.status(200).json({
      success: true,
      message: "Category deleted successfully.",
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/admin/contacts
 */
async function getContactMessages(req, res, next) {
  try {
    const page = parsePositiveInt(req.query.page, 1, "page");
    const limit = Math.min(
      MAX_LIMIT,
      parsePositiveInt(req.query.limit, 10, "limit")
    );
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.status !== undefined && req.query.status !== "") {
      const status = String(req.query.status).trim().toLowerCase();
      if (status !== "all") {
        if (!ALLOWED_CONTACT_STATUSES.includes(status)) {
          return next(
            createHttpError(
              "Status filter must be 'new', 'read', or 'resolved'.",
              400
            )
          );
        }
        filter.status = status;
      }
    }

    const [messages, totalMessages] = await Promise.all([
      ContactMessage.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      ContactMessage.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        messages: messages || [],
        pagination: buildPagination(page, limit, totalMessages),
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/admin/contacts/:messageId
 */
async function getContactMessageById(req, res, next) {
  try {
    const { messageId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return next(createHttpError("Invalid contact message ID.", 400));
    }

    const message = await ContactMessage.findById(messageId);
    if (!message) {
      return next(createHttpError("Contact message not found.", 404));
    }

    return res.status(200).json({
      success: true,
      data: {
        message,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PATCH /api/admin/contacts/:messageId/status
 */
async function updateContactMessageStatus(req, res, next) {
  try {
    const { messageId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return next(createHttpError("Invalid contact message ID.", 400));
    }

    const rawStatus = req.body?.status;
    if (typeof rawStatus !== "string") {
      return next(
        createHttpError(
          "Status is required ('new', 'read', or 'resolved').",
          400
        )
      );
    }

    const nextStatus = rawStatus.trim().toLowerCase();
    if (!ALLOWED_CONTACT_STATUSES.includes(nextStatus)) {
      return next(
        createHttpError("Status must be 'new', 'read', or 'resolved'.", 400)
      );
    }

    const message = await ContactMessage.findById(messageId);
    if (!message) {
      return next(createHttpError("Contact message not found.", 404));
    }

    message.status = nextStatus;
    await message.save();

    return res.status(200).json({
      success: true,
      message: `Contact message marked as ${nextStatus}.`,
      data: {
        contactMessage: message,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/admin/contacts/:messageId
 */
async function deleteContactMessage(req, res, next) {
  try {
    const { messageId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return next(createHttpError("Invalid contact message ID.", 400));
    }

    const deleted = await ContactMessage.findByIdAndDelete(messageId);
    if (!deleted) {
      return next(createHttpError("Contact message not found.", 404));
    }

    return res.status(200).json({
      success: true,
      message: "Contact message deleted.",
    });
  } catch (error) {
    return next(error);
  }
}

/* =========================
   Comment Moderation (Admin)
   ========================= */

async function applyCommentStatusChange(commentId, nextStatus) {
  if (!mongoose.Types.ObjectId.isValid(commentId)) {
    throw createHttpError("Invalid comment ID.", 400);
  }

  if (!ALLOWED_COMMENT_STATUSES.includes(nextStatus)) {
    throw createHttpError("Status must be 'active' or 'hidden'.", 400);
  }

  const comment = await Comment.findById(commentId);
  if (!comment) {
    throw createHttpError("Comment not found.", 404);
  }

  comment.status = nextStatus;
  await comment.save();

  const updated = await Comment.findById(comment._id)
    .populate("author", "name email avatar role")
    .populate("blog", "title slug status");

  return updated || comment;
}

/**
 * GET /api/admin/comments
 */
async function getComments(req, res, next) {
  try {
    const page = parsePositiveInt(req.query.page, 1, "page");
    const limit = Math.min(
      MAX_LIMIT,
      parsePositiveInt(req.query.limit, 10, "limit")
    );
    const skip = (page - 1) * limit;

    const filter = {};

    if (req.query.status !== undefined && req.query.status !== "") {
      const status = String(req.query.status).trim().toLowerCase();
      if (status !== "all") {
        if (!ALLOWED_COMMENT_STATUSES.includes(status)) {
          return next(
            createHttpError("Status filter must be 'active' or 'hidden'.", 400)
          );
        }
        filter.status = status;
      }
    }

    if (req.query.blogId !== undefined && req.query.blogId !== "") {
      const rawBlogId = String(req.query.blogId).trim();
      if (!mongoose.Types.ObjectId.isValid(rawBlogId)) {
        return next(createHttpError("Invalid blog ID.", 400));
      }
      filter.blog = new mongoose.Types.ObjectId(rawBlogId);
    }

    if (req.query.search !== undefined) {
      if (typeof req.query.search !== "string") {
        return next(createHttpError("Search parameter must be a string.", 400));
      }
      const trimmed = req.query.search.trim();
      if (trimmed.length > MAX_SEARCH_LENGTH) {
        return next(
          createHttpError(
            `Search query cannot exceed ${MAX_SEARCH_LENGTH} characters.`,
            400
          )
        );
      }
      if (trimmed) {
        filter.content = { $regex: escapeRegex(trimmed), $options: "i" };
      }
    }

    const [comments, totalComments] = await Promise.all([
      Comment.find(filter)
        .populate("author", "name email avatar role")
        .populate("blog", "title slug status")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Comment.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        comments: comments || [],
        pagination: buildPagination(page, limit, totalComments),
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/admin/comments/:commentId
 */
async function getCommentById(req, res, next) {
  try {
    const { commentId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(commentId)) {
      return next(createHttpError("Invalid comment ID.", 400));
    }

    const comment = await Comment.findById(commentId)
      .populate("author", "name email avatar role")
      .populate("blog", "title slug status");

    if (!comment) {
      return next(createHttpError("Comment not found.", 404));
    }

    return res.status(200).json({
      success: true,
      data: {
        comment,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PATCH /api/admin/comments/:commentId/status
 */
async function updateCommentStatus(req, res, next) {
  try {
    const rawStatus = req.body?.status;
    if (typeof rawStatus !== "string") {
      return next(
        createHttpError("Status is required ('active' or 'hidden').", 400)
      );
    }

    const nextStatus = rawStatus.trim().toLowerCase();
    const comment = await applyCommentStatusChange(
      req.params.commentId,
      nextStatus
    );

    return res.status(200).json({
      success: true,
      message: `Comment status updated to ${nextStatus}.`,
      data: {
        comment,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PATCH /api/admin/comments/:commentId/hide
 */
async function hideComment(req, res, next) {
  try {
    const comment = await applyCommentStatusChange(
      req.params.commentId,
      "hidden"
    );

    return res.status(200).json({
      success: true,
      message: "Comment hidden successfully.",
      data: {
        comment,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PATCH /api/admin/comments/:commentId/restore
 */
async function restoreComment(req, res, next) {
  try {
    const comment = await applyCommentStatusChange(
      req.params.commentId,
      "active"
    );

    return res.status(200).json({
      success: true,
      message: "Comment restored successfully.",
      data: {
        comment,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/admin/comments/:commentId
 */
async function deleteCommentByAdmin(req, res, next) {
  try {
    const { commentId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(commentId)) {
      return next(createHttpError("Invalid comment ID.", 400));
    }

    const deleted = await Comment.findByIdAndDelete(commentId);
    if (!deleted) {
      return next(createHttpError("Comment not found.", 404));
    }

    return res.status(200).json({
      success: true,
      message: "Comment deleted successfully.",
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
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
};
