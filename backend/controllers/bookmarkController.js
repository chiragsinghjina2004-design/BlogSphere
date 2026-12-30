const Bookmark = require("../models/Bookmark");
const Like = require("../models/Like");
const {
  createHttpError,
  findPublishedBlogOrThrow,
} = require("../utils/blogHelpers");

/**
 * POST /api/blogs/:blogId/bookmark
 * Authenticated: bookmarks a published blog (prevents duplicates).
 */
async function bookmarkBlog(req, res, next) {
  try {
    const blog = await findPublishedBlogOrThrow(req.params.blogId);

    const existing = await Bookmark.findOne({
      blog: blog._id,
      user: req.user.id,
    }).select("_id");

    if (existing) {
      return next(createHttpError("Blog is already bookmarked.", 409));
    }

    try {
      await Bookmark.create({
        blog: blog._id,
        user: req.user.id,
      });
    } catch (err) {
      if (err.code === 11000) {
        return next(createHttpError("Blog is already bookmarked.", 409));
      }
      throw err;
    }

    return res.status(201).json({
      success: true,
      message: "Blog bookmarked.",
      data: {
        blogId: String(blog._id),
        bookmarked: true,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/blogs/:blogId/bookmark
 * Authenticated: removes the current user's bookmark for a published blog.
 */
async function removeBookmark(req, res, next) {
  try {
    const blog = await findPublishedBlogOrThrow(req.params.blogId);

    const deleted = await Bookmark.findOneAndDelete({
      blog: blog._id,
      user: req.user.id,
    });

    if (!deleted) {
      return next(createHttpError("Bookmark not found.", 404));
    }

    return res.status(200).json({
      success: true,
      message: "Bookmark removed.",
      data: {
        blogId: String(blog._id),
        bookmarked: false,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/blogs/:blogId/bookmark
 * Authenticated: returns whether the current user bookmarked the published blog.
 */
async function getBookmarkStatus(req, res, next) {
  try {
    const blog = await findPublishedBlogOrThrow(req.params.blogId);

    const existing = await Bookmark.findOne({
      blog: blog._id,
      user: req.user.id,
    }).select("_id");

    return res.status(200).json({
      success: true,
      data: {
        blogId: String(blog._id),
        bookmarked: Boolean(existing),
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/bookmarks
 * Authenticated: returns only the current user's bookmarks of published blogs.
 */
async function getMyBookmarks(req, res, next) {
  try {
    const records = await Bookmark.find({ user: req.user.id })
      .populate({
        path: "blog",
        match: { status: "published" },
        select:
          "title slug excerpt coverImage author category tags status views readingTime publishedAt createdAt",
        populate: [
          { path: "author", select: "name avatar bio role" },
          { path: "category", select: "name slug" },
        ],
      })
      .sort({ createdAt: -1 });

    // Exclude any draft, unpublished, or deleted blogs
    const activeRecords = records.filter(
      (record) => record.blog && record.blog.status === "published"
    );

    let bookmarks = activeRecords;
    if (activeRecords.length > 0 && typeof Like.aggregate === "function") {
      const blogIds = activeRecords.map((record) => record.blog._id);
      const likeCounts = await Like.aggregate([
        { $match: { blog: { $in: blogIds } } },
        { $group: { _id: "$blog", count: { $sum: 1 } } },
      ]);
      const likeMap = new Map(
        likeCounts.map((item) => [String(item._id), item.count])
      );

      bookmarks = activeRecords.map((record) => {
        const plainRecord =
          typeof record.toObject === "function" ? record.toObject() : { ...record };
        const plainBlog =
          typeof plainRecord.blog?.toObject === "function"
            ? plainRecord.blog.toObject()
            : { ...plainRecord.blog };
        plainBlog.likesCount = likeMap.get(String(plainBlog._id)) || 0;
        plainRecord.blog = plainBlog;
        return plainRecord;
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        bookmarks,
      },
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  bookmarkBlog,
  removeBookmark,
  getBookmarkStatus,
  getMyBookmarks,
};
