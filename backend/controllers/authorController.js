const mongoose = require("mongoose");
const User = require("../models/User");
const Blog = require("../models/Blog");
const Like = require("../models/Like");

function createHttpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function formatPublicAuthor(user) {
  return {
    id: String(user._id),
    name: user.name,
    avatar: user.avatar || "",
    bio: user.bio || "",
    website: user.website || "",
    socialLinks: {
      twitter: user.socialLinks?.twitter || "",
      github: user.socialLinks?.github || "",
      linkedin: user.socialLinks?.linkedin || "",
    },
    role: user.role,
    createdAt: user.createdAt,
  };
}

/**
 * GET /api/authors
 * Public: returns active authors with published article counts and total views.
 * Never exposes emails, password hashes, or private account fields.
 */
async function getPublicAuthors(req, res, next) {
  try {
    const rawLimit = req.query.limit;
    let limit = 12;
    if (rawLimit !== undefined && rawLimit !== "") {
      const parsed = Number.parseInt(String(rawLimit), 10);
      if (Number.isNaN(parsed) || parsed < 1) {
        return next(createHttpError("Limit must be a positive integer.", 400));
      }
      limit = Math.min(24, parsed);
    }

    const publishedBlogs = await Blog.find({ status: "published" }).select(
      "author views"
    );

    if (publishedBlogs.length === 0) {
      return res.status(200).json({
        success: true,
        data: {
          authors: [],
        },
      });
    }

    const statsByAuthor = new Map();
    for (const blog of publishedBlogs) {
      const key = String(blog.author);
      const existing = statsByAuthor.get(key) || {
        publishedBlogsCount: 0,
        totalReads: 0,
      };
      existing.publishedBlogsCount += 1;
      existing.totalReads += Number(blog.views) || 0;
      statsByAuthor.set(key, existing);
    }

    const authorIds = Array.from(statsByAuthor.keys());
    const users = await User.find({
      _id: { $in: authorIds },
      status: "active",
    }).select("name avatar bio website socialLinks role createdAt");

    const authors = users
      .map((user) => {
        const stats = statsByAuthor.get(String(user._id)) || {
          publishedBlogsCount: 0,
          totalReads: 0,
        };
        return {
          ...formatPublicAuthor(user),
          publishedBlogsCount: stats.publishedBlogsCount,
          totalReads: stats.totalReads,
        };
      })
      .sort(
        (a, b) =>
          b.publishedBlogsCount - a.publishedBlogsCount ||
          b.totalReads - a.totalReads ||
          a.name.localeCompare(b.name)
      )
      .slice(0, limit);

    return res.status(200).json({
      success: true,
      data: {
        authors,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/authors/:id
 * Public: returns a single active author's safe public profile, genuine stats,
 * and published blogs. Never exposes email, password, or drafts.
 */
async function getPublicAuthorById(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(createHttpError("Invalid author ID.", 400));
    }

    const user = await User.findOne({ _id: id, status: "active" }).select(
      "name avatar bio website socialLinks role createdAt"
    );

    if (!user) {
      return next(createHttpError("Author not found.", 404));
    }

    const docs = await Blog.find({ author: user._id, status: "published" })
      .populate("author", "name avatar bio role website socialLinks")
      .populate("category", "name slug")
      .sort({ publishedAt: -1, createdAt: -1 });

    let blogs = [];
    let totalLikes = 0;
    let totalViews = 0;

    if (docs.length > 0) {
      const blogIds = docs.map((doc) => doc._id);
      const likeCounts = await Like.aggregate([
        { $match: { blog: { $in: blogIds } } },
        { $group: { _id: "$blog", count: { $sum: 1 } } },
      ]);
      const likeMap = new Map(
        likeCounts.map((item) => [String(item._id), item.count])
      );

      blogs = docs.map((doc) => {
        const obj = typeof doc.toObject === "function" ? doc.toObject() : { ...doc };
        const likesCount = likeMap.get(String(obj._id)) || 0;
        obj.likesCount = likesCount;
        totalLikes += likesCount;
        totalViews += Number(obj.views) || 0;
        return obj;
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        author: formatPublicAuthor(user),
        stats: {
          publishedBlogsCount: blogs.length,
          totalViews,
          totalLikes,
        },
        blogs,
      },
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getPublicAuthors,
  getPublicAuthorById,
};
