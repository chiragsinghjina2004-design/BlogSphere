import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
    size() {
      return store.size;
    },
  };
}

globalThis.localStorage = createMemoryStorage();
globalThis.sessionStorage = createMemoryStorage();

const apiClient = await import("../src/services/apiClient.js");
const {
  API_BASE_URL,
  TOKEN_STORAGE_KEY,
  clearAuthToken,
  getAuthToken,
  getAuthTokenStorageType,
  setAuthToken,
  apiRequest,
} = apiClient;

function resetStorages() {
  globalThis.localStorage.clear();
  globalThis.sessionStorage.clear();
}

async function runTests() {
  console.log("Running Frontend Auth Storage & Remember Me Tests...");

  // 1. Verify API base URL defaults to /api/v1
  assert.equal(API_BASE_URL, "http://localhost:5000/api/v1");

  // 2. Remember Me checked -> stores ONLY in localStorage
  resetStorages();
  setAuthToken("token-local-only", { rememberMe: true });
  assert.equal(globalThis.localStorage.getItem(TOKEN_STORAGE_KEY), "token-local-only");
  assert.equal(globalThis.sessionStorage.getItem(TOKEN_STORAGE_KEY), null);
  assert.equal(getAuthToken(), "token-local-only");
  assert.equal(getAuthTokenStorageType(), "local");

  // 3. Switching to Remember Me unchecked -> clears localStorage, stores ONLY in sessionStorage
  setAuthToken("token-session-only", { rememberMe: false });
  assert.equal(globalThis.localStorage.getItem(TOKEN_STORAGE_KEY), null);
  assert.equal(globalThis.sessionStorage.getItem(TOKEN_STORAGE_KEY), "token-session-only");
  assert.equal(getAuthToken(), "token-session-only");
  assert.equal(getAuthTokenStorageType(), "session");

  // 4. Switching back to Remember Me checked -> clears sessionStorage, stores ONLY in localStorage
  setAuthToken("token-local-again", { rememberMe: true });
  assert.equal(globalThis.sessionStorage.getItem(TOKEN_STORAGE_KEY), null);
  assert.equal(globalThis.localStorage.getItem(TOKEN_STORAGE_KEY), "token-local-again");
  assert.equal(getAuthToken(), "token-local-again");
  assert.equal(getAuthTokenStorageType(), "local");

  // 5. Page refresh & browser session end simulation
  // 5a. With Remember Me unchecked, closing browser session drops sessionStorage -> no token
  setAuthToken("token-ephemeral", { rememberMe: false });
  assert.equal(getAuthToken(), "token-ephemeral"); // page refresh preserves sessionStorage
  globalThis.sessionStorage.clear(); // browser session ends
  assert.equal(getAuthToken(), "");
  assert.equal(getAuthTokenStorageType(), null);

  // 5b. With Remember Me checked, clearing sessionStorage leaves localStorage intact across browser restarts
  setAuthToken("token-persistent", { rememberMe: true });
  globalThis.sessionStorage.clear();
  assert.equal(getAuthToken(), "token-persistent");
  assert.equal(getAuthTokenStorageType(), "local");

  // 6. Logout (clearAuthToken) removes token from BOTH localStorage and sessionStorage
  globalThis.localStorage.setItem(TOKEN_STORAGE_KEY, "stale-local");
  globalThis.sessionStorage.setItem(TOKEN_STORAGE_KEY, "stale-session");
  clearAuthToken();
  assert.equal(globalThis.localStorage.getItem(TOKEN_STORAGE_KEY), null);
  assert.equal(globalThis.sessionStorage.getItem(TOKEN_STORAGE_KEY), null);
  assert.equal(getAuthToken(), "");
  assert.equal(getAuthTokenStorageType(), null);

  // 7. Blank / whitespace tokens are ignored and clear existing storage safely
  setAuthToken("valid-token", { rememberMe: true });
  setAuthToken("   ", { rememberMe: false });
  assert.equal(getAuthToken(), "");
  assert.equal(globalThis.localStorage.getItem(TOKEN_STORAGE_KEY), null);
  assert.equal(globalThis.sessionStorage.getItem(TOKEN_STORAGE_KEY), null);

  // 8. Storage read errors never crash getAuthToken
  const originalSession = globalThis.sessionStorage;
  globalThis.sessionStorage = {
    getItem() {
      throw new Error("SecurityError");
    },
    removeItem() {
      throw new Error("SecurityError");
    },
  };
  globalThis.localStorage.setItem(TOKEN_STORAGE_KEY, "fallback-local-token");
  assert.equal(getAuthToken(), "fallback-local-token");
  globalThis.sessionStorage = originalSession;
  resetStorages();

  // 9. apiRequest sends Bearer token from active storage and surfaces 401 on stale token
  const originalFetch = globalThis.fetch;
  let capturedAuthHeader = "";
  let capturedUrl = "";
  globalThis.fetch = async (url, options) => {
    capturedUrl = url;
    capturedAuthHeader = options?.headers?.Authorization || "";
    return {
      ok: true,
      status: 200,
      async json() {
        return { success: true, data: { ok: true } };
      },
    };
  };

  setAuthToken("session-jwt-123", { rememberMe: false });
  const okResult = await apiRequest("/auth/me");
  assert.equal(okResult.success, true);
  assert.equal(capturedUrl, "http://localhost:5000/api/v1/auth/me");
  assert.equal(capturedAuthHeader, "Bearer session-jwt-123");

  globalThis.fetch = async () => ({
    ok: false,
    status: 401,
    async json() {
      return { success: false, message: "Invalid authentication token." };
    },
  });
  await assert.rejects(() => apiRequest("/auth/me"), (err) => {
    assert.equal(err.status, 401);
    clearAuthToken();
    return true;
  });
  assert.equal(getAuthToken(), "");
  globalThis.fetch = originalFetch;

  // 10. Verify LoginPage & AuthContext wire rememberMe safely without storing passwords
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const loginSource = fs.readFileSync(
    path.resolve(__dirname, "../src/pages/auth/LoginPage.jsx"),
    "utf8"
  );
  const authContextSource = fs.readFileSync(
    path.resolve(__dirname, "../src/context/AuthContext.jsx"),
    "utf8"
  );
  assert.match(loginSource, /login\(\{\s*email:\s*trimmedEmail,\s*password,\s*rememberMe,?\s*\}\)/s);
  assert.match(authContextSource, /setAuthToken\(result\.token,\s*\{\s*rememberMe:\s*Boolean\(rememberMe\)\s*\}\)/);
  assert.match(authContextSource, /const activeToken = getAuthToken\(\);\s*clearAuthToken\(\);\s*setToken\(""\);\s*setUser\(null\);[\s\S]*logoutUser\(activeToken\)/);
  assert.doesNotMatch(loginSource, /localStorage|sessionStorage/);
  assert.doesNotMatch(authContextSource, /localStorage\.setItem|sessionStorage\.setItem/);

  console.log("ALL FRONTEND AUTH STORAGE & REMEMBER ME TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND AUTH STORAGE TEST FAILED:", err);
  process.exit(1);
});
