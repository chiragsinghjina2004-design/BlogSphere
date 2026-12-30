import defaultCover from "../assets/covers/cover-architecture.svg";
import { apiRequest } from "./apiClient";

/**
 * Normalizes a backend Blog document for shared UI cards and detail views.
 */
export function normalizeApiBlog(blog) {
  if (!blog) return null;

  const categoryName =
    typeof blog.category === "object" && blog.category !== null
      ? blog.category.name
      : blog.category || "General";

  const categoryId =
    typeof blog.category === "object" && blog.category !== null
      ? blog.category._id || blog.category.id
      : blog.category || "";

  const authorObj =
    typeof blog.author === "object" && blog.author !== null
      ? {
          id: blog.author._id || blog.author.id || "author",
          name: blog.author.name || "BlogSphere Author",
          role: blog.author.role || "Author",
          avatar: blog.author.avatar || "",
          bio: blog.author.bio || "",
          followers: 0,
          totalReads: blog.views || 0,
        }
      : null;

  return {
    id: blog._id || blog.id,
    title: blog.title,
    slug: blog.slug,
    excerpt: blog.excerpt,
    content: blog.content || "",
    coverImage: blog.coverImage || defaultCover,
    rawCoverImage: blog.coverImage || "",
    category: categoryName,
    categoryId,
    tags: Array.isArray(blog.tags) ? blog.tags : [],
    author: authorObj,
    authorId: authorObj?.id || blog.author || "",
    publishedAt: blog.publishedAt || blog.createdAt,
    updatedAt: blog.updatedAt || blog.publishedAt || blog.createdAt,
    readTime: blog.readingTime ? `${blog.readingTime} min read` : "1 min read",
    likes:
      typeof blog.likesCount === "number"
        ? blog.likesCount
        : typeof blog.likes === "number"
          ? blog.likes
          : 0,
    views: typeof blog.views === "number" ? blog.views : 0,
    status:
      blog.status === "published"
        ? "Published"
        : blog.status === "draft"
          ? "Draft"
          : blog.status,
    rawStatus: blog.status,
    isFeatured: Boolean(blog.isFeatured),
    isFromApi: true,
  };
}

export async function fetchPublishedBlogs({
  search = "",
  category = "",
  tag = "",
  author = "",
  featured,
  sort = "newest",
  page = 1,
  limit = 9,
  signal,
} = {}) {
  const params = new URLSearchParams();

  if (search && search.trim()) {
    params.set("search", search.trim());
  }
  if (category && category !== "All") {
    params.set("category", category);
  }
  if (tag && tag.trim()) {
    params.set("tag", tag.trim());
  }
  if (author && author.trim()) {
    params.set("author", author.trim());
  }
  if (typeof featured === "boolean") {
    params.set("featured", String(featured));
  }
  if (sort) {
    params.set("sort", sort);
  }
  params.set("page", String(page));
  params.set("limit", String(limit));

  const queryString = params.toString();
  const response = await apiRequest(
    `/blogs${queryString ? `?${queryString}` : ""}`,
    signal ? { signal } : undefined
  );
  const blogs = Array.isArray(response?.data?.blogs)
    ? response.data.blogs.map(normalizeApiBlog)
    : [];

  const categories = Array.isArray(response?.data?.categories)
    ? response.data.categories.map((cat) => ({
        id: cat._id || cat.id || cat.slug || cat.name,
        name: cat.name,
        slug: cat.slug || "",
      }))
    : null;

  const pagination = response?.data?.pagination || {
    currentPage: page,
    totalPages: blogs.length === 0 ? 0 : 1,
    totalBlogs: blogs.length,
    limit,
    hasNextPage: false,
    hasPrevPage: false,
  };

  return {
    blogs,
    categories,
    pagination,
    filters: response?.data?.filters || null,
  };
}

export async function fetchCategories() {
  const response = await apiRequest("/categories");
  const categories = Array.isArray(response?.data?.categories)
    ? response.data.categories
    : [];
  return categories.map((cat) => ({
    id: cat._id || cat.id,
    name: cat.name,
    slug: cat.slug || "",
    description: cat.description || "",
    blogCount: typeof cat.blogCount === "number" ? cat.blogCount : null,
  }));
}

export async function fetchPublishedBlogBySlug(slug) {
  const response = await apiRequest(`/blogs/${encodeURIComponent(slug)}`);
  return normalizeApiBlog(response?.data?.blog);
}

export async function fetchMyBlogs() {
  const response = await apiRequest("/blogs/my-blogs");
  const blogs = Array.isArray(response?.data?.blogs)
    ? response.data.blogs.map(normalizeApiBlog)
    : [];
  return blogs;
}

export async function fetchTags() {
  const response = await apiRequest("/tags");
  return Array.isArray(response?.data?.tags) ? response.data.tags : [];
}

export async function fetchMyDrafts() {
  const response = await apiRequest("/blogs/my/drafts");
  return Array.isArray(response?.data?.blogs)
    ? response.data.blogs.map(normalizeApiBlog)
    : [];
}

export async function fetchMyBlogStats() {
  const response = await apiRequest("/blogs/my/stats");
  const stats = response?.data?.stats || {};
  return {
    totalBlogs: Number(stats.totalBlogs) || 0,
    publishedBlogs: Number(stats.publishedBlogs) || 0,
    draftBlogs: Number(stats.draftBlogs) || 0,
    totalViews: Number(stats.totalViews) || 0,
    totalLikes: Number(stats.totalLikes) || 0,
  };
}

export async function fetchMyBlogById(id) {
  const response = await apiRequest(
    `/blogs/my-blogs/${encodeURIComponent(id)}`
  );
  return normalizeApiBlog(response?.data?.blog);
}

export async function createBlog(payload) {
  const response = await apiRequest("/blogs", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return {
    message: response?.message || "Blog created.",
    blog: normalizeApiBlog(response?.data?.blog),
  };
}

export async function updateBlog(id, payload) {
  const response = await apiRequest(`/blogs/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  return {
    message: response?.message || "Blog updated.",
    blog: normalizeApiBlog(response?.data?.blog),
  };
}

export async function deleteBlog(id) {
  const response = await apiRequest(`/blogs/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  return response;
}

export async function updateBlogStatus(id, status) {
  const response = await apiRequest(
    `/blogs/${encodeURIComponent(id)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }
  );
  return {
    message: response?.message || "Blog status updated.",
    blog: normalizeApiBlog(response?.data?.blog),
  };
}
