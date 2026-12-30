import { apiRequest } from "./apiClient";
import { normalizeApiBlog } from "./blogService";

function normalizePublicAuthor(author) {
  if (!author) return null;
  return {
    id: author.id || author._id || "",
    name: author.name || "BlogSphere Author",
    avatar: author.avatar || "",
    bio: author.bio || "",
    website: author.website || "",
    socialLinks: {
      twitter: author.socialLinks?.twitter || "",
      github: author.socialLinks?.github || "",
      linkedin: author.socialLinks?.linkedin || "",
    },
    role: author.role || "user",
    createdAt: author.createdAt || null,
    publishedBlogsCount:
      typeof author.publishedBlogsCount === "number"
        ? author.publishedBlogsCount
        : 0,
    totalReads: typeof author.totalReads === "number" ? author.totalReads : 0,
  };
}

export async function fetchPublicAuthors({ limit = 4 } = {}) {
  const params = new URLSearchParams();
  params.set("limit", String(limit));
  const response = await apiRequest(`/authors?${params.toString()}`);
  const authors = Array.isArray(response?.data?.authors)
    ? response.data.authors
    : [];
  return authors.map(normalizePublicAuthor).filter(Boolean);
}

export async function fetchPublicAuthorById(authorId) {
  const response = await apiRequest(
    `/authors/${encodeURIComponent(authorId)}`
  );
  const author = normalizePublicAuthor(response?.data?.author);
  const blogs = Array.isArray(response?.data?.blogs)
    ? response.data.blogs.map(normalizeApiBlog).filter(Boolean)
    : [];
  const stats = response?.data?.stats || {
    publishedBlogsCount: blogs.length,
    totalViews: 0,
    totalLikes: 0,
  };

  return {
    author,
    stats,
    blogs,
  };
}
