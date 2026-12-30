import { apiRequest } from "./apiClient";

/* Dashboard */
export async function fetchAdminDashboardStats() {
  const response = await apiRequest("/admin/dashboard/stats");
  return response?.data || { stats: {}, recentUsers: [], recentBlogs: [] };
}

/* Users */
export async function fetchAdminUsers({
  page = 1,
  limit = 10,
  search = "",
  role = "",
  status = "",
} = {}) {
  const params = new URLSearchParams();
  params.set("page", String(page));
  params.set("limit", String(limit));
  if (search.trim()) params.set("search", search.trim());
  if (role) params.set("role", role);
  if (status) params.set("status", status);

  const response = await apiRequest(`/admin/users?${params.toString()}`);
  return response?.data || { users: [], pagination: {} };
}

export async function updateAdminUserStatus(userId, status) {
  const response = await apiRequest(
    `/admin/users/${encodeURIComponent(userId)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }
  );
  return response?.data?.user;
}

export async function updateAdminUserRole(userId, role) {
  const response = await apiRequest(
    `/admin/users/${encodeURIComponent(userId)}/role`,
    {
      method: "PATCH",
      body: JSON.stringify({ role }),
    }
  );
  return response?.data?.user;
}

export async function deleteAdminUser(userId) {
  return apiRequest(`/admin/users/${encodeURIComponent(userId)}`, {
    method: "DELETE",
  });
}

/* Blogs */
export async function fetchAdminBlogs({
  page = 1,
  limit = 10,
  search = "",
  status = "",
  category = "",
} = {}) {
  const params = new URLSearchParams();
  params.set("page", String(page));
  params.set("limit", String(limit));
  if (search.trim()) params.set("search", search.trim());
  if (status && status !== "all") params.set("status", status);
  if (category && category !== "all") params.set("category", category);

  const response = await apiRequest(`/admin/blogs?${params.toString()}`);
  return response?.data || { blogs: [], pagination: {} };
}

export async function updateAdminBlogStatus(blogId, status) {
  const response = await apiRequest(
    `/admin/blogs/${encodeURIComponent(blogId)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }
  );
  return response?.data?.blog;
}

export async function toggleAdminBlogFeatured(blogId, isFeatured) {
  const response = await apiRequest(
    `/admin/blogs/${encodeURIComponent(blogId)}/featured`,
    {
      method: "PATCH",
      body: JSON.stringify(
        typeof isFeatured === "boolean" ? { isFeatured } : {}
      ),
    }
  );
  return response?.data?.blog;
}

export async function deleteAdminBlog(blogId) {
  return apiRequest(`/admin/blogs/${encodeURIComponent(blogId)}`, {
    method: "DELETE",
  });
}

/* Categories */
export async function fetchAdminCategories() {
  const response = await apiRequest("/admin/categories");
  return response?.data?.categories || [];
}

export async function createAdminCategory(payload) {
  const response = await apiRequest("/admin/categories", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return response?.data?.category;
}

export async function updateAdminCategory(categoryId, payload) {
  const response = await apiRequest(
    `/admin/categories/${encodeURIComponent(categoryId)}`,
    {
      method: "PUT",
      body: JSON.stringify(payload),
    }
  );
  return response?.data?.category;
}

export async function deleteAdminCategory(categoryId) {
  return apiRequest(`/admin/categories/${encodeURIComponent(categoryId)}`, {
    method: "DELETE",
  });
}

/* Contact Messages */
export async function fetchAdminContacts({
  page = 1,
  limit = 10,
  status = "",
} = {}) {
  const params = new URLSearchParams();
  params.set("page", String(page));
  params.set("limit", String(limit));
  if (status && status !== "all") params.set("status", status);

  const response = await apiRequest(`/admin/contacts?${params.toString()}`);
  return response?.data || { messages: [], pagination: {} };
}

export async function updateAdminContactStatus(messageId, status) {
  const response = await apiRequest(
    `/admin/contacts/${encodeURIComponent(messageId)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }
  );
  return response?.data?.contactMessage;
}

export async function deleteAdminContact(messageId) {
  return apiRequest(`/admin/contacts/${encodeURIComponent(messageId)}`, {
    method: "DELETE",
  });
}

/* Comments */
export async function fetchAdminComments({
  page = 1,
  limit = 10,
  search = "",
  status = "",
} = {}) {
  const params = new URLSearchParams();
  params.set("page", String(page));
  params.set("limit", String(limit));
  if (search.trim()) params.set("search", search.trim());
  if (status && status !== "all") params.set("status", status);

  const response = await apiRequest(`/admin/comments?${params.toString()}`);
  return response?.data || { comments: [], pagination: {} };
}

export async function hideAdminComment(commentId) {
  const response = await apiRequest(
    `/admin/comments/${encodeURIComponent(commentId)}/hide`,
    { method: "PATCH" }
  );
  return response?.data?.comment;
}

export async function restoreAdminComment(commentId) {
  const response = await apiRequest(
    `/admin/comments/${encodeURIComponent(commentId)}/restore`,
    { method: "PATCH" }
  );
  return response?.data?.comment;
}

export async function deleteAdminComment(commentId) {
  return apiRequest(`/admin/comments/${encodeURIComponent(commentId)}`, {
    method: "DELETE",
  });
}
