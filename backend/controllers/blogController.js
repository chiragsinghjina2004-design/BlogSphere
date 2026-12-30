const mongoose = require("mongoose");
const Blog = require("../models/Blog");
const Category = require("../models/Category");
const Comment = require("../models/Comment");
const Like = require("../models/Like");
const Bookmark = require("../models/Bookmark");
const {
  slugify,
  generateUniqueSlug,
  calculateReadingTime,
} = require("../utils/slugUtils");
const { validateOptionalHttpUrl } = require("../utils/urlValidation");
const { runWithTransactionFallback } = require("../utils/transactionUtils");
const {
  MAX_SEARCH_LENGTH,
  MAX_TAG_LENGTH,
  DEFAULT_PAGE,
  DEFAULT_LIMIT,
  MAX_LIMIT,
  ALLOWED_SORT_OPTIONS,
  escapeRegex,
  parsePositiveInt,
} = require("../utils/blogQueryUtils");

const ALLOWED_STATUSES = ["draft", "published"];
const AUTHOR_PUBLIC_FIELDS = "name avatar bio role website socialLinks";
const CATEGORY_PUBLIC_FIELDS = "name slug";

function createHttpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function normalizeTags(tagsInput) {
  if (tagsInput === undefined) return undefined;

  if (Array.isArray(tagsInput)) {
    return tagsInput
      .filter((t) => typeof t === "string")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 15);
  }

  if (typeof tagsInput === "string") {
    return tagsInput
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 15);
  }

  return null;
}

/**
 * GET /api/blogs
 * Public: returns published blogs with search, category/tag/author filters,
 * deterministic sorting, and pagination metadata.
 */
async function getPublishedBlogs(req, res, next) {
  try {
    // Always enforce published-only visibility on public listing
    const filter = { status: "published" };
    const appliedFilters = {
      search: "",
      category: null,
      tag: null,
      author: null,
    };

    // 1. Search (safe escaped case-insensitive regex on title, excerpt, content)
    if (req.query.search !== undefined) {
      if (typeof req.query.search !== "string") {
        return next(createHttpError("Search parameter must be a string.", 400));
      }
      const trimmedSearch = req.query.search.trim();
      if (trimmedSearch.length > MAX_SEARCH_LENGTH) {
        return next(
          createHttpError(
            `Search query cannot exceed ${MAX_SEARCH_LENGTH} characters.`,
            400
          )
        );
      }
      if (trimmedSearch.length > 0) {
        const pattern = { $regex: escapeRegex(trimmedSearch), $options: "i" };
        filter.$or = [
          { title: pattern },
          { excerpt: pattern },
          { content: pattern },
        ];
        appliedFilters.search = trimmedSearch;
      }
    }

    // 2. Category filter (ObjectId or existing category slug/name)
    if (req.query.category !== undefined) {
      if (typeof req.query.category !== "string") {
        return next(createHttpError("Category parameter must be a string.", 400));
      }
      const rawCategory = req.query.category.trim();
      if (rawCategory && rawCategory.toLowerCase() !== "all") {
        if (mongoose.Types.ObjectId.isValid(rawCategory)) {
          filter.category = new mongoose.Types.ObjectId(rawCategory);
          appliedFilters.category = rawCategory;
        } else {
          const matchedCategory = await Category.findOne({
            $or: [
              { slug: rawCategory.toLowerCase() },
              { name: { $regex: `^${escapeRegex(rawCategory)}$`, $options: "i" } },
            ],
          }).select("_id");

          if (!matchedCategory) {
            return next(createHttpError("Invalid category filter.", 400));
          }
          filter.category = matchedCategory._id;
          appliedFilters.category = String(matchedCategory._id);
        }
      }
    }

    // 3. Tag filter
    if (req.query.tag !== undefined) {
      if (typeof req.query.tag !== "string") {
        return next(createHttpError("Tag parameter must be a string.", 400));
      }
      const rawTag = req.query.tag.trim().toLowerCase();
      if (rawTag.length > MAX_TAG_LENGTH) {
        return next(
          createHttpError(
            `Tag filter cannot exceed ${MAX_TAG_LENGTH} characters.`,
            400
          )
        );
      }
      if (rawTag) {
        filter.tags = rawTag;
        appliedFilters.tag = rawTag;
      }
    }

    // 4. Author filter (must be a valid ObjectId)
    if (req.query.author !== undefined) {
      if (typeof req.query.author !== "string") {
        return next(createHttpError("Author parameter must be a string.", 400));
      }
      const rawAuthor = req.query.author.trim();
      if (rawAuthor) {
        if (!mongoose.Types.ObjectId.isValid(rawAuthor)) {
          return next(createHttpError("Invalid author ID.", 400));
        }
        filter.author = new mongoose.Types.ObjectId(rawAuthor);
        appliedFilters.author = rawAuthor;
      }
    }

    // 4b. Featured filter (optional boolean)
    if (req.query.featured !== undefined) {
      if (typeof req.query.featured !== "string") {
        return next(createHttpError("Featured parameter must be a string.", 400));
      }
      const rawFeatured = req.query.featured.trim().toLowerCase();
      if (rawFeatured === "true") {
        filter.isFeatured = true;
        appliedFilters.featured = true;
      } else if (rawFeatured === "false") {
        filter.isFeatured = false;
        appliedFilters.featured = false;
      } else if (rawFeatured !== "") {
        return next(
          createHttpError("Featured parameter must be 'true' or 'false'.", 400)
        );
      }
    }

    // 5. Sort validation
    const rawSort =
      req.query.sort === undefined || req.query.sort === ""
        ? "newest"
        : req.query.sort;
    if (typeof rawSort !== "string" || !ALLOWED_SORT_OPTIONS.includes(rawSort.trim())) {
      return next(
        createHttpError(
          `Unsupported sort option. Allowed values: ${ALLOWED_SORT_OPTIONS.join(", ")}.`,
          400
        )
      );
    }
    const sort = rawSort.trim();

    // 6. Pagination validation
    const page = parsePositiveInt(req.query.page, DEFAULT_PAGE, "page");
    const requestedLimit = parsePositiveInt(
      req.query.limit,
      DEFAULT_LIMIT,
      "limit"
    );
    const limit = Math.min(MAX_LIMIT, requestedLimit);
    const skip = (page - 1) * limit;

    let blogs = [];
    let totalBlogs = 0;

    if (sort === "popular") {
      const likeCollection = Like.collection?.collectionName || "likes";
      const [aggregated, count] = await Promise.all([
        Blog.aggregate([
          { $match: filter },
          {
            $lookup: {
              from: likeCollection,
              localField: "_id",
              foreignField: "blog",
              as: "_likes",
            },
          },
          { $addFields: { likesCount: { $size: "$_likes" } } },
          { $sort: { likesCount: -1, publishedAt: -1, createdAt: -1, _id: -1 } },
          { $skip: skip },
          { $limit: limit },
          {
            $lookup: {
              from: "users",
              localField: "author",
              foreignField: "_id",
              as: "author",
              pipeline: [
                {
                  $project: {
                    name: 1,
                    avatar: 1,
                    bio: 1,
                    role: 1,
                    website: 1,
                    socialLinks: 1,
                  },
                },
              ],
            },
          },
          { $unwind: { path: "$author", preserveNullAndEmptyArrays: true } },
          {
            $lookup: {
              from: "categories",
              localField: "category",
              foreignField: "_id",
              as: "category",
              pipeline: [{ $project: { name: 1, slug: 1 } }],
            },
          },
          { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
          { $project: { _likes: 0 } },
        ]),
        Blog.countDocuments(filter),
      ]);

      blogs = aggregated;
      totalBlogs = count;
    } else {
      const sortMap = {
        newest: { publishedAt: -1, createdAt: -1, _id: -1 },
        oldest: { publishedAt: 1, createdAt: 1, _id: 1 },
        mostViewed: { views: -1, publishedAt: -1, _id: -1 },
      };

      const [docs, count] = await Promise.all([
        Blog.find(filter)
          .populate("author", AUTHOR_PUBLIC_FIELDS)
          .populate("category", CATEGORY_PUBLIC_FIELDS)
          .sort(sortMap[sort])
          .skip(skip)
          .limit(limit),
        Blog.countDocuments(filter),
      ]);

      totalBlogs = count;

      if (docs.length > 0) {
        const blogIds = docs.map((d) => d._id);
        const likeCounts = await Like.aggregate([
          { $match: { blog: { $in: blogIds } } },
          { $group: { _id: "$blog", count: { $sum: 1 } } },
        ]);
        const likeMap = new Map(
          likeCounts.map((item) => [String(item._id), item.count])
        );
        blogs = docs.map((doc) => {
          const obj = typeof doc.toObject === "function" ? doc.toObject() : { ...doc };
          obj.likesCount = likeMap.get(String(obj._id)) || 0;
          return obj;
        });
      }
    }

    const totalPages = totalBlogs === 0 ? 0 : Math.ceil(totalBlogs / limit);
    const categories = await Category.find()
      .sort({ name: 1 })
      .select("name slug");

    return res.status(200).json({
      success: true,
      data: {
        blogs,
        categories,
        pagination: {
          currentPage: page,
          totalPages,
          totalBlogs,
          limit,
          hasNextPage: totalPages > 0 && page < totalPages,
          hasPrevPage: totalPages > 0 && page > 1,
        },
        filters: {
          ...appliedFilters,
          sort,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/blogs/:slugOrId & GET /api/v1/blogs/:slugOrId
 * Public: returns one published blog by MongoDB ObjectId (without view side-effect)
 * or by slug (preserving legacy slug view increment).
 */
async function getPublishedBlogBySlug(req, res, next) {
  try {
    const rawIdentifier = String(req.params.slug || "").trim();
    if (!rawIdentifier) {
      return next(createHttpError("Blog identifier is required.", 400));
    }

    const isObjectId =
      /^[a-fA-F0-9]{24}$/.test(rawIdentifier) &&
      mongoose.Types.ObjectId.isValid(rawIdentifier);

    const blog = isObjectId
      ? await Blog.findOne({ _id: rawIdentifier, status: "published" })
          .populate("author", AUTHOR_PUBLIC_FIELDS)
          .populate("category", CATEGORY_PUBLIC_FIELDS)
      : await Blog.findOneAndUpdate(
          { slug: rawIdentifier.toLowerCase(), status: "published" },
          { $inc: { views: 1 } },
          { returnDocument: "after" }
        )
          .populate("author", AUTHOR_PUBLIC_FIELDS)
          .populate("category", CATEGORY_PUBLIC_FIELDS);

    if (!blog) {
      return next(createHttpError("Published blog not found.", 404));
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
 * POST /api/blogs/:id/view & POST /api/v1/blogs/:id/view
 * Public: increments views on a published blog by ObjectId (never drafts).
 */
async function incrementBlogView(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(createHttpError("Invalid blog ID.", 400));
    }

    const blog = await Blog.findOneAndUpdate(
      { _id: id, status: "published" },
      { $inc: { views: 1 } },
      { returnDocument: "after" }
    ).select("_id slug views status");

    if (!blog) {
      return next(createHttpError("Published blog not found.", 404));
    }

    return res.status(200).json({
      success: true,
      message: "Blog view recorded.",
      data: {
        blogId: String(blog._id),
        views: Number(blog.views) || 0,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/blogs
 * Authenticated: creates a draft or published blog owned by req.user.id.
 */
async function createBlog(req, res, next) {
  try {
    const body = req.body || {};
    const { title, slug, excerpt, content, coverImage, category, tags, status } = body;

    if (typeof title !== "string" || title.trim().length < 5 || title.trim().length > 180) {
      return next(createHttpError("Title must be between 5 and 180 characters.", 400));
    }

    if (slug !== undefined && typeof slug !== "string") {
      return next(createHttpError("URL slug must be a string.", 400));
    }
    const trimmedSlug = typeof slug === "string" ? slug.trim() : "";
    if (trimmedSlug.length > 200) {
      return next(createHttpError("URL slug cannot exceed 200 characters.", 400));
    }
    if (trimmedSlug && !/[a-z0-9]/i.test(trimmedSlug)) {
      return next(createHttpError("URL slug must include at least one letter or number.", 400));
    }

    if (typeof excerpt !== "string" || excerpt.trim().length < 1 || excerpt.trim().length > 400) {
      return next(createHttpError("Excerpt is required and cannot exceed 400 characters.", 400));
    }

    if (typeof content !== "string" || content.trim().length < 1) {
      return next(createHttpError("Blog content is required.", 400));
    }

    if (!category || !mongoose.Types.ObjectId.isValid(category)) {
      return next(createHttpError("A valid category ID is required.", 400));
    }

    const existingCategory = await Category.findById(category).select("_id name slug");
    if (!existingCategory) {
      return next(
        createHttpError(
          "Selected category does not exist. Ensure categories are available in the database.",
          400
        )
      );
    }

    const targetStatus = status === undefined ? "draft" : String(status).trim().toLowerCase();
    if (!ALLOWED_STATUSES.includes(targetStatus)) {
      return next(createHttpError("Status must be either 'draft' or 'published'.", 400));
    }

    const normalizedTags = normalizeTags(tags);
    if (normalizedTags === null) {
      return next(createHttpError("Tags must be an array of strings or a comma-separated string.", 400));
    }

    const coverCheck = validateOptionalHttpUrl(coverImage, {
      label: "Cover image URL",
      maxLength: 1000,
    });
    if (coverCheck.error) {
      return next(createHttpError(coverCheck.error, 400));
    }

    const uniqueSlug = await generateUniqueSlug(trimmedSlug || title);
    const readingTime = calculateReadingTime(content);

    const created = await Blog.create({
      title: title.trim(),
      slug: uniqueSlug,
      excerpt: excerpt.trim(),
      content: content.trim(),
      coverImage: coverCheck.value,
      author: req.user.id,
      category: existingCategory._id,
      tags: normalizedTags || [],
      status: targetStatus,
      readingTime,
      publishedAt: targetStatus === "published" ? new Date() : null,
    });

    const blog = await Blog.findById(created._id)
      .populate("author", AUTHOR_PUBLIC_FIELDS)
      .populate("category", CATEGORY_PUBLIC_FIELDS);

    return res.status(201).json({
      success: true,
      message:
        targetStatus === "published"
          ? "Blog published successfully."
          : "Blog saved as draft.",
      data: {
        blog: blog || created,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/blogs/my-blogs
 * Authenticated: returns all drafts and published blogs owned by req.user.id.
 */
async function getMyBlogs(req, res, next) {
  try {
    const blogs = await Blog.find({ author: req.user.id })
      .populate("category", CATEGORY_PUBLIC_FIELDS)
      .sort({ updatedAt: -1, createdAt: -1 });

    return res.status(200).json({
      success: true,
      data: {
        blogs,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/blogs/my-blogs/:id
 * Authenticated: returns one blog only if owned by req.user.id (404 otherwise).
 */
async function getMyBlogById(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(createHttpError("Invalid blog ID.", 400));
    }

    const blog = await Blog.findOne({ _id: id, author: req.user.id })
      .populate("author", AUTHOR_PUBLIC_FIELDS)
      .populate("category", CATEGORY_PUBLIC_FIELDS);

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
 * PUT /api/blogs/:id
 * Authenticated owner: updates allowlisted blog fields safely.
 */
async function updateBlog(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(createHttpError("Invalid blog ID.", 400));
    }

    const blog = await Blog.findById(id);
    if (!blog) {
      return next(createHttpError("Blog not found.", 404));
    }

    const isOwner = String(blog.author) === String(req.user.id);
    const isAdmin = req.user.role === "admin";
    if (!isOwner && !isAdmin) {
      return next(createHttpError("You are not authorized to update this blog.", 403));
    }

    const body = req.body || {};
    let hasUpdates = false;
    let hasCustomSlug = false;

    if (body.slug !== undefined) {
      if (typeof body.slug !== "string") {
        return next(createHttpError("URL slug must be a string.", 400));
      }
      const trimmedSlug = body.slug.trim();
      if (trimmedSlug.length > 200) {
        return next(createHttpError("URL slug cannot exceed 200 characters.", 400));
      }
      if (trimmedSlug) {
        if (!/[a-z0-9]/i.test(trimmedSlug)) {
          return next(
            createHttpError("URL slug must include at least one letter or number.", 400)
          );
        }
        const normalizedSlug = slugify(trimmedSlug);
        if (normalizedSlug !== blog.slug) {
          blog.slug = await generateUniqueSlug(trimmedSlug, blog._id);
        }
        hasCustomSlug = true;
        hasUpdates = true;
      }
    }

    if (body.title !== undefined) {
      if (
        typeof body.title !== "string" ||
        body.title.trim().length < 5 ||
        body.title.trim().length > 180
      ) {
        return next(createHttpError("Title must be between 5 and 180 characters.", 400));
      }
      const trimmedTitle = body.title.trim();
      if (trimmedTitle !== blog.title) {
        blog.title = trimmedTitle;
        if (!hasCustomSlug) {
          blog.slug = await generateUniqueSlug(trimmedTitle, blog._id);
        }
      }
      hasUpdates = true;
    }

    if (body.excerpt !== undefined) {
      if (
        typeof body.excerpt !== "string" ||
        body.excerpt.trim().length < 1 ||
        body.excerpt.trim().length > 400
      ) {
        return next(createHttpError("Excerpt must be between 1 and 400 characters.", 400));
      }
      blog.excerpt = body.excerpt.trim();
      hasUpdates = true;
    }

    if (body.content !== undefined) {
      if (typeof body.content !== "string" || body.content.trim().length < 1) {
        return next(createHttpError("Blog content cannot be empty.", 400));
      }
      blog.content = body.content.trim();
      blog.readingTime = calculateReadingTime(blog.content);
      hasUpdates = true;
    }

    if (body.coverImage !== undefined) {
      const coverCheck = validateOptionalHttpUrl(body.coverImage, {
        label: "Cover image URL",
        maxLength: 1000,
      });
      if (coverCheck.error) {
        return next(createHttpError(coverCheck.error, 400));
      }
      blog.coverImage = coverCheck.value;
      hasUpdates = true;
    }

    if (body.category !== undefined) {
      if (!mongoose.Types.ObjectId.isValid(body.category)) {
        return next(createHttpError("A valid category ID is required.", 400));
      }
      const existingCategory = await Category.findById(body.category).select("_id");
      if (!existingCategory) {
        return next(createHttpError("Selected category does not exist.", 400));
      }
      blog.category = existingCategory._id;
      hasUpdates = true;
    }

    if (body.tags !== undefined) {
      const normalizedTags = normalizeTags(body.tags);
      if (normalizedTags === null) {
        return next(createHttpError("Tags must be an array of strings or a comma-separated string.", 400));
      }
      blog.tags = normalizedTags;
      hasUpdates = true;
    }

    if (body.status !== undefined) {
      const nextStatus = String(body.status).trim().toLowerCase();
      if (!ALLOWED_STATUSES.includes(nextStatus)) {
        return next(createHttpError("Status must be either 'draft' or 'published'.", 400));
      }
      if (nextStatus === "published" && !blog.publishedAt) {
        blog.publishedAt = new Date();
      } else if (nextStatus === "draft") {
        blog.publishedAt = null;
      }
      blog.status = nextStatus;
      hasUpdates = true;
    }

    if (!hasUpdates) {
      return next(
        createHttpError(
          "No permitted blog fields provided. Allowed fields: title, excerpt, content, coverImage, category, tags, status.",
          400
        )
      );
    }

    await blog.save();

    const updated = await Blog.findById(blog._id)
      .populate("author", AUTHOR_PUBLIC_FIELDS)
      .populate("category", CATEGORY_PUBLIC_FIELDS);

    return res.status(200).json({
      success: true,
      message: "Blog updated successfully.",
      data: {
        blog: updated || blog,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/blogs/:id
 * Authenticated owner: deletes their blog.
 */
async function deleteBlog(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(createHttpError("Invalid blog ID.", 400));
    }

    const blog = await Blog.findById(id);
    if (!blog) {
      return next(createHttpError("Blog not found.", 404));
    }

    if (String(blog.author) !== String(req.user.id)) {
      return next(createHttpError("You are not authorized to delete this blog.", 403));
    }

    const { result: cleanup, transactional } = await runWithTransactionFallback(
      async (session) => {
        const sessionOpt = session ? { session } : undefined;
        const [commentRes, likeRes, bookmarkRes] = await Promise.all([
          Comment.deleteMany({ blog: blog._id }, sessionOpt),
          Like.deleteMany({ blog: blog._id }, sessionOpt),
          Bookmark.deleteMany({ blog: blog._id }, sessionOpt),
        ]);
        await Blog.findByIdAndDelete(blog._id, sessionOpt);

        return {
          deletedComments: commentRes?.deletedCount || 0,
          deletedLikes: likeRes?.deletedCount || 0,
          deletedBookmarks: bookmarkRes?.deletedCount || 0,
        };
      }
    );

    return res.status(200).json({
      success: true,
      message: "Blog and associated engagement records deleted successfully.",
      data: {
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
 * PATCH /api/blogs/:id/status
 * Authenticated owner: transitions blog between 'draft' and 'published'.
 */
async function updateBlogStatus(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(createHttpError("Invalid blog ID.", 400));
    }

    const rawStatus = req.body?.status;
    if (typeof rawStatus !== "string") {
      return next(createHttpError("Status is required ('draft' or 'published').", 400));
    }

    const nextStatus = rawStatus.trim().toLowerCase();
    if (!ALLOWED_STATUSES.includes(nextStatus)) {
      return next(createHttpError("Status must be either 'draft' or 'published'.", 400));
    }

    const blog = await Blog.findById(id);
    if (!blog) {
      return next(createHttpError("Blog not found.", 404));
    }

    if (String(blog.author) !== String(req.user.id)) {
      return next(
        createHttpError("You are not authorized to change this blog's status.", 403)
      );
    }

    blog.status = nextStatus;
    blog.publishedAt =
      nextStatus === "published" ? blog.publishedAt || new Date() : null;

    await blog.save();

    const updated = await Blog.findById(blog._id)
      .populate("author", AUTHOR_PUBLIC_FIELDS)
      .populate("category", CATEGORY_PUBLIC_FIELDS);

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
 * GET /api/blogs/my/drafts & GET /api/v1/blogs/my/drafts
 * Authenticated: returns only the current user's draft blogs.
 */
async function getMyDrafts(req, res, next) {
  try {
    const blogs = await Blog.find({ author: req.user.id, status: "draft" })
      .populate("category", CATEGORY_PUBLIC_FIELDS)
      .sort({ updatedAt: -1, createdAt: -1 });

    return res.status(200).json({
      success: true,
      data: {
        blogs,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/blogs/my/stats & GET /api/v1/blogs/my/stats
 * Authenticated: returns personal blog totals (total, published, drafts, views, likes).
 */
async function getMyBlogStats(req, res, next) {
  try {
    const myBlogs = await Blog.find({ author: req.user.id }).select(
      "_id status views"
    );

    const blogIds = myBlogs.map((b) => b._id);
    const publishedBlogs = myBlogs.filter((b) => b.status === "published").length;
    const draftBlogs = myBlogs.filter((b) => b.status === "draft").length;
    const totalViews = myBlogs.reduce(
      (sum, b) => sum + (Number(b.views) || 0),
      0
    );
    const totalLikes =
      blogIds.length > 0
        ? await Like.countDocuments({ blog: { $in: blogIds } })
        : 0;

    return res.status(200).json({
      success: true,
      data: {
        stats: {
          totalBlogs: myBlogs.length,
          publishedBlogs,
          draftBlogs,
          totalViews,
          totalLikes,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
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
};
