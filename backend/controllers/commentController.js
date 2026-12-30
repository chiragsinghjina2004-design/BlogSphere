const mongoose = require("mongoose");
const Comment = require("../models/Comment");
const {
  createHttpError,
  findPublishedBlogOrThrow,
} = require("../utils/blogHelpers");

const COMMENT_AUTHOR_FIELDS = "name avatar";
const MAX_COMMENT_LENGTH = 2000;

function validateCommentContent(rawContent) {
  if (typeof rawContent !== "string") {
    throw createHttpError("Comment content is required.", 400);
  }

  const trimmed = rawContent.trim();
  if (trimmed.length < 1) {
    throw createHttpError("Comment content cannot be empty.", 400);
  }

  if (trimmed.length > MAX_COMMENT_LENGTH) {
    throw createHttpError(
      `Comment cannot exceed ${MAX_COMMENT_LENGTH} characters.`,
      400
    );
  }

  return trimmed;
}

/**
 * GET /api/blogs/:blogId/comments
 * Public: returns active comments for a published blog with safe author fields.
 */
async function getBlogComments(req, res, next) {
  try {
    const blog = await findPublishedBlogOrThrow(req.params.blogId);

    const comments = await Comment.find({
      blog: blog._id,
      status: "active",
    })
      .populate("author", COMMENT_AUTHOR_FIELDS)
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      data: {
        comments,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/blogs/:blogId/comments
 * Authenticated: adds an active comment to a published blog.
 */
async function createComment(req, res, next) {
  try {
    const blog = await findPublishedBlogOrThrow(req.params.blogId);
    const content = validateCommentContent(req.body?.content);

    const created = await Comment.create({
      blog: blog._id,
      author: req.user.id,
      content,
      status: "active",
    });

    const comment = await Comment.findById(created._id).populate(
      "author",
      COMMENT_AUTHOR_FIELDS
    );

    return res.status(201).json({
      success: true,
      message: "Comment added.",
      data: {
        comment: comment || created,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PUT /api/comments/:commentId
 * Authenticated owner: updates comment content only (cannot change blog, author, or status).
 */
async function updateComment(req, res, next) {
  try {
    const { commentId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(commentId)) {
      return next(createHttpError("Invalid comment ID.", 400));
    }

    const comment = await Comment.findById(commentId);
    if (!comment) {
      return next(createHttpError("Comment not found.", 404));
    }

    if (String(comment.author) !== String(req.user.id)) {
      return next(
        createHttpError("You are not authorized to edit this comment.", 403)
      );
    }

    const content = validateCommentContent(req.body?.content);
    comment.content = content;
    await comment.save();

    const updated = await Comment.findById(comment._id).populate(
      "author",
      COMMENT_AUTHOR_FIELDS
    );

    return res.status(200).json({
      success: true,
      message: "Comment updated.",
      data: {
        comment: updated || comment,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/comments/:commentId
 * Authenticated owner: deletes their comment.
 */
async function deleteComment(req, res, next) {
  try {
    const { commentId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(commentId)) {
      return next(createHttpError("Invalid comment ID.", 400));
    }

    const comment = await Comment.findById(commentId);
    if (!comment) {
      return next(createHttpError("Comment not found.", 404));
    }

    if (String(comment.author) !== String(req.user.id)) {
      return next(
        createHttpError("You are not authorized to delete this comment.", 403)
      );
    }

    await Comment.findByIdAndDelete(comment._id);

    return res.status(200).json({
      success: true,
      message: "Comment deleted.",
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getBlogComments,
  createComment,
  updateComment,
  deleteComment,
};
