import { apiRequest } from "./apiClient.js";

export async function loginUser({ email, password }) {
  const response = await apiRequest("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });

  return {
    message: response?.message || "Login successful.",
    user: response?.data?.user || null,
    token: response?.data?.token || "",
  };
}

export async function registerUser({ name, email, password }) {
  const response = await apiRequest("/auth/register", {
    method: "POST",
    body: JSON.stringify({ name, email, password }),
  });

  return {
    message: response?.message || "Registration successful.",
    user: response?.data?.user || null,
    token: response?.data?.token || "",
  };
}

export async function fetchCurrentAuthUser() {
  const response = await apiRequest("/auth/me");
  return response?.data?.user || null;
}

export async function updateCurrentAuthProfile({
  name,
  avatar,
  bio,
  website,
  socialLinks,
}) {
  const response = await apiRequest("/auth/me", {
    method: "PUT",
    body: JSON.stringify({
      name,
      avatar,
      bio,
      website,
      socialLinks,
    }),
  });

  return {
    message: response?.message || "Profile updated successfully.",
    user: response?.data?.user || null,
  };
}

export async function logoutUser(tokenOverride = "") {
  const headers = tokenOverride
    ? { Authorization: `Bearer ${tokenOverride}` }
    : undefined;
  return apiRequest("/auth/logout", {
    method: "POST",
    ...(headers ? { headers } : {}),
  });
}

export async function changeCurrentAuthPassword({
  currentPassword,
  newPassword,
}) {
  return apiRequest("/auth/change-password", {
    method: "PUT",
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export async function requestPasswordReset({ email }) {
  const response = await apiRequest("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });

  return {
    message:
      response?.message ||
      "If an active account exists for that email, a password reset request has been recorded.",
    emailConfigured: Boolean(response?.data?.emailConfigured),
  };
}

export async function confirmPasswordReset({ token, newPassword }) {
  const response = await apiRequest("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ token, newPassword }),
  });

  return {
    message: response?.message || "Password has been reset successfully.",
  };
}
