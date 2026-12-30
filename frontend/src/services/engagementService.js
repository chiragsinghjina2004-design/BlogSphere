import { apiRequest } from "./apiClient";
import { normalizeApiBlog } from "./blogService";

export function normalizeApiComment(comment) {
  if (!comment) return null;

  const authorObj =
    typeof comment.author === "object" && comment.author !== null
      ? comment.author
      : null;

  return {
    id: comment._id || comment.id,
    blogId: comment.blog,
    authorId: authorObj?._id || authorObj?.id || comment.author || "",
    authorName: authorObj?.name || "BlogSphere Reader",
    authorAvatar: authorObj?.avatar || "",
    createdAt: comment.createdAt,
    body: comment.content || "",
    isFromApi: true,
  };
}

export async function fetchCurrentUser() {
  const response = await apiRequest("/auth/me");
  return response?.data?.user || null;
}

/* Likes */
export async function fetchBlogLikes(blogId) {
  const response = await apiRequest(
    `/blogs/${encodeURIComponent(blogId)}/likes`
  );
  return {
    likesCount: response?.data?.likesCount ?? 0,
    isLiked: Boolean(response?.data?.isLiked),
  };
}

export async function likeBlog(blogId) {
  const response = await apiRequest(
    `/blogs/${encodeURIComponent(blogId)}/like`,
    { method: "POST" }
  );
  return {
    likesCount: response?.data?.likesCount ?? 0,
    isLiked: Boolean(response?.data?.isLiked),
  };
}

export async function unlikeBlog(blogId) {
  const response = await apiRequest(
    `/blogs/${encodeURIComponent(blogId)}/like`,
    { method: "DELETE" }
  );
  return {
    likesCount: response?.data?.likesCount ?? 0,
    isLiked: Boolean(response?.data?.isLiked),
  };
}

/* Comments */
export async function fetchBlogComments(blogId) {
  const response = await apiRequest(
    `/blogs/${encodeURIComponent(blogId)}/comments`
  );
  const items = Array.isArray(response?.data?.comments)
    ? response.data.comments
    : [];
  return items.map(normalizeApiComment);
}

export async function createComment(blogId, content) {
  const response = await apiRequest(
    `/blogs/${encodeURIComponent(blogId)}/comments`,
    {
      method: "POST",
      body: JSON.stringify({ content }),
    }
  );
  return normalizeApiComment(response?.data?.comment);
}

export async function updateComment(commentId, content) {
  const response = await apiRequest(
    `/comments/${encodeURIComponent(commentId)}`,
    {
      method: "PUT",
      body: JSON.stringify({ content }),
    }
  );
  return normalizeApiComment(response?.data?.comment);
}

export async function deleteComment(commentId) {
  return apiRequest(`/comments/${encodeURIComponent(commentId)}`, {
    method: "DELETE",
  });
}

/* Bookmarks */
export async function fetchBookmarkStatus(blogId) {
  const response = await apiRequest(
    `/blogs/${encodeURIComponent(blogId)}/bookmark`
  );
  return Boolean(response?.data?.bookmarked);
}

export async function bookmarkBlog(blogId) {
  const response = await apiRequest(
    `/blogs/${encodeURIComponent(blogId)}/bookmark`,
    { method: "POST" }
  );
  return Boolean(response?.data?.bookmarked);
}

export async function removeBookmark(blogId) {
  const response = await apiRequest(
    `/blogs/${encodeURIComponent(blogId)}/bookmark`,
    { method: "DELETE" }
  );
  return Boolean(response?.data?.bookmarked);
}

export async function fetchMyBookmarks() {
  const response = await apiRequest("/bookmarks");
  const records = Array.isArray(response?.data?.bookmarks)
    ? response.data.bookmarks
    : [];
  return records
    .map((record) => normalizeApiBlog(record.blog))
    .filter(Boolean);
}
