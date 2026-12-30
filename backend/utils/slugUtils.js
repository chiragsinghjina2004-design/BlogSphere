const Blog = require("../models/Blog");

/**
 * Converts a string into a URL-friendly lowercase slug.
 */
function slugify(text) {
  const cleaned = String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  return cleaned || "story";
}

/**
 * Generates a unique slug in the Blog collection from a title.
 * Appends an incrementing numeric suffix when collisions occur.
 */
async function generateUniqueSlug(title, excludeBlogId = null) {
  const baseSlug = slugify(title);
  let candidate = baseSlug;
  let suffix = 2;

  while (true) {
    const query = { slug: candidate };
    if (excludeBlogId) {
      query._id = { $ne: excludeBlogId };
    }

    const existing = await Blog.findOne(query).select("_id");
    if (!existing) {
      return candidate;
    }

    candidate = `${baseSlug}-${suffix}`;
    suffix += 1;
  }
}

/**
 * Estimates reading time in whole minutes (minimum 1 minute).
 */
function calculateReadingTime(content) {
  const words = String(content || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

module.exports = {
  slugify,
  generateUniqueSlug,
  calculateReadingTime,
};
