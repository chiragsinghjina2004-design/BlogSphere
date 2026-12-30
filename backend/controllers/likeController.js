const Like = require("../models/Like");
const {
  createHttpError,
  findPublishedBlogOrThrow,
} = require("../utils/blogHelpers");

/**
 * POST /api/blogs/:blogId/like
 * Authenticated: creates a like for a published blog (prevents duplicates).
 */
async function likeBlog(req, res, next) {
  try {
    const blog = await findPublishedBlogOrThrow(req.params.blogId);

    const existing = await Like.findOne({
      blog: blog._id,
      user: req.user.id,
    }).select("_id");

    if (existing) {
      return next(createHttpError("You have already liked this blog.", 409));
    }

    try {
      await Like.create({
        blog: blog._id,
        user: req.user.id,
      });
    } catch (err) {
      if (err.code === 11000) {
        return next(createHttpError("You have already liked this blog.", 409));
      }
      throw err;
    }

    const likesCount = await Like.countDocuments({ blog: blog._id });

    return res.status(201).json({
      success: true,
      message: "Blog liked.",
      data: {
        blogId: String(blog._id),
        likesCount,
        isLiked: true,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/blogs/:blogId/like
 * Authenticated: removes the current user's like from a published blog.
 */
async function unlikeBlog(req, res, next) {
  try {
    const blog = await findPublishedBlogOrThrow(req.params.blogId);

    const deleted = await Like.findOneAndDelete({
      blog: blog._id,
      user: req.user.id,
    });

    if (!deleted) {
      return next(createHttpError("Like not found for this blog.", 404));
    }

    const likesCount = await Like.countDocuments({ blog: blog._id });

    return res.status(200).json({
      success: true,
      message: "Like removed.",
      data: {
        blogId: String(blog._id),
        likesCount,
        isLiked: false,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/blogs/:blogId/likes
 * Public (optional auth): returns total likes count and current user's liked status if signed in.
 */
async function getBlogLikes(req, res, next) {
  try {
    const blog = await findPublishedBlogOrThrow(req.params.blogId);

    const likesCount = await Like.countDocuments({ blog: blog._id });
    let isLiked = false;

    if (req.user) {
      const existing = await Like.findOne({
        blog: blog._id,
        user: req.user.id,
      }).select("_id");
      isLiked = Boolean(existing);
    }

    return res.status(200).json({
      success: true,
      data: {
        blogId: String(blog._id),
        likesCount,
        isLiked,
      },
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  likeBlog,
  unlikeBlog,
  getBlogLikes,
};
