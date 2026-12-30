const API_BASE_URL = (
  (typeof import.meta !== "undefined" &&
    import.meta.env &&
    import.meta.env.VITE_API_URL) ||
  "http://localhost:5000/api/v1"
).replace(/\/+$/, "");

export const TOKEN_STORAGE_KEY = "blogsphere_token";

function getStorageSafe(type) {
  try {
    return type === "session" ? sessionStorage : localStorage;
  } catch {
    return null;
  }
}

function readStorageItem(storage) {
  if (!storage) return "";
  try {
    const raw = storage.getItem(TOKEN_STORAGE_KEY);
    return typeof raw === "string" ? raw.trim() : "";
  } catch {
    return "";
  }
}

function removeStorageItem(storage) {
  if (!storage) return;
  try {
    storage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function getAuthTokenStorageType() {
  if (readStorageItem(getStorageSafe("session"))) {
    return "session";
  }
  if (readStorageItem(getStorageSafe("local"))) {
    return "local";
  }
  return null;
}

export function getAuthToken() {
  const sessionToken = readStorageItem(getStorageSafe("session"));
  if (sessionToken) {
    return sessionToken;
  }
  return readStorageItem(getStorageSafe("local"));
}

export function setAuthToken(token, options = {}) {
  const rememberMe =
    typeof options === "boolean"
      ? options
      : options?.rememberMe !== false;

  clearAuthToken();

  const normalized = typeof token === "string" ? token.trim() : "";
  if (!normalized) {
    return;
  }

  const targetStorage = getStorageSafe(rememberMe ? "local" : "session");
  if (!targetStorage) return;

  try {
    targetStorage.setItem(TOKEN_STORAGE_KEY, normalized);
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function clearAuthToken() {
  removeStorageItem(getStorageSafe("local"));
  removeStorageItem(getStorageSafe("session"));
}

export async function apiRequest(path, options = {}) {
  const token = getAuthToken();
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const error = new Error(
      payload?.message || `Request failed with status ${response.status}`
    );
    error.status = response.status;
    error.data = payload;
    throw error;
  }

  return payload;
}

export { API_BASE_URL };
