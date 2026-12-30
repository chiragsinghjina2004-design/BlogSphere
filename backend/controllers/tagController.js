const Blog = require("../models/Blog");

/**
 * GET /api/tags & GET /api/v1/tags
 * Public: returns deduplicated, sorted lowercase tags used across published blogs only.
 */
async function getPublicTags(req, res, next) {
  try {
    const rawTags = await Blog.distinct("tags", { status: "published" });

    const tags = Array.from(
      new Set(
        (rawTags || [])
          .filter((tag) => typeof tag === "string")
          .map((tag) => tag.trim().toLowerCase())
          .filter(Boolean)
      )
    ).sort((a, b) => a.localeCompare(b));

    return res.status(200).json({
      success: true,
      data: {
        tags,
      },
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getPublicTags,
};
