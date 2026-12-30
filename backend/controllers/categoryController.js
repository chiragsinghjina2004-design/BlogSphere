const Category = require("../models/Category");
const Blog = require("../models/Blog");

/**
 * GET /api/categories
 * Public: returns available blog categories sorted alphabetically by name,
 * along with genuine published blog counts.
 */
async function getPublicCategories(req, res, next) {
  try {
    const [categories, counts] = await Promise.all([
      Category.find({}).sort({ name: 1 }).select("name slug description"),
      Blog.aggregate([
        { $match: { status: "published" } },
        { $group: { _id: "$category", count: { $sum: 1 } } },
      ]),
    ]);

    const countMap = new Map(
      (counts || []).map((item) => [String(item._id), item.count])
    );

    const enriched = categories.map((cat) => {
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
 * GET /api/categories/:slug & GET /api/v1/categories/:slug
 * Public: returns a single category by slug along with published blog count.
 */
async function getPublicCategoryBySlug(req, res, next) {
  try {
    const rawSlug = String(req.params.slug || "").trim().toLowerCase();
    if (!rawSlug) {
      const error = new Error("Category slug is required.");
      error.statusCode = 400;
      return next(error);
    }

    const category = await Category.findOne({ slug: rawSlug }).select(
      "name slug description createdAt updatedAt"
    );

    if (!category) {
      const error = new Error("Category not found.");
      error.statusCode = 404;
      return next(error);
    }

    const blogCount = await Blog.countDocuments({
      category: category._id,
      status: "published",
    });

    const obj =
      typeof category.toObject === "function"
        ? category.toObject()
        : { ...category };
    obj.blogCount = blogCount;

    return res.status(200).json({
      success: true,
      data: {
        category: obj,
      },
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getPublicCategories,
  getPublicCategoryBySlug,
};
