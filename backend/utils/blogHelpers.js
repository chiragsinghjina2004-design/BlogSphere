const mongoose = require("mongoose");
const Blog = require("../models/Blog");

function createHttpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

/**
 * Validates blogId as an ObjectId and ensures the target blog exists and is published.
 */
async function findPublishedBlogOrThrow(blogId) {
  if (!blogId || !mongoose.Types.ObjectId.isValid(blogId)) {
    throw createHttpError("Invalid blog ID.", 400);
  }

  const blog = await Blog.findOne({ _id: blogId, status: "published" }).select(
    "_id status"
  );

  if (!blog) {
    throw createHttpError("Published blog not found.", 404);
  }

  return blog;
}

module.exports = {
  createHttpError,
  findPublishedBlogOrThrow,
};
