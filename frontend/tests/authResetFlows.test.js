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
  };
}

globalThis.localStorage = createMemoryStorage();
globalThis.sessionStorage = createMemoryStorage();

const { confirmPasswordReset, requestPasswordReset } = await import(
  "../src/services/authService.js"
);

async function runTests() {
  console.log("Running Frontend Forgot & Reset Password Flow Tests...");

  const originalFetch = globalThis.fetch;

  // 1. requestPasswordReset calls POST /api/v1/auth/forgot-password and preserves emailConfigured: false
  let capturedCall = null;
  globalThis.fetch = async (url, options) => {
    capturedCall = { url, method: options?.method, body: JSON.parse(options?.body || "{}") };
    return {
      ok: true,
      status: 200,
      async json() {
        return {
          success: true,
          message:
            "If an active account exists for that email, a password reset request has been recorded. Outbound email delivery is not configured in this environment.",
          data: { emailConfigured: false },
        };
      },
    };
  };

  const forgotRes = await requestPasswordReset({ email: "user@example.com" });
  assert.equal(capturedCall.url, "http://localhost:5000/api/v1/auth/forgot-password");
  assert.equal(capturedCall.method, "POST");
  assert.deepEqual(capturedCall.body, { email: "user@example.com" });
  assert.equal(forgotRes.emailConfigured, false);
  assert.match(forgotRes.message, /not configured/i);

  // 2. requestPasswordReset surfaces 400 validation errors cleanly
  globalThis.fetch = async () => ({
    ok: false,
    status: 400,
    async json() {
      return { success: false, message: "Please provide a valid email address." };
    },
  });
  await assert.rejects(
    () => requestPasswordReset({ email: "bad-email" }),
    (err) => {
      assert.equal(err.status, 400);
      assert.equal(err.message, "Please provide a valid email address.");
      return true;
    }
  );

  // 3. confirmPasswordReset calls POST /api/v1/auth/reset-password with token + newPassword
  globalThis.fetch = async (url, options) => {
    capturedCall = { url, method: options?.method, body: JSON.parse(options?.body || "{}") };
    return {
      ok: true,
      status: 200,
      async json() {
        return {
          success: true,
          message: "Password has been reset successfully.",
        };
      },
    };
  };

  const resetRes = await confirmPasswordReset({
    token: "raw-reset-token-abc",
    newPassword: "NewStrongPassword123",
  });
  assert.equal(capturedCall.url, "http://localhost:5000/api/v1/auth/reset-password");
  assert.equal(capturedCall.method, "POST");
  assert.deepEqual(capturedCall.body, {
    token: "raw-reset-token-abc",
    newPassword: "NewStrongPassword123",
  });
  assert.equal(resetRes.message, "Password has been reset successfully.");

  // 4. confirmPasswordReset rejects invalid/expired/already-used tokens cleanly (400)
  globalThis.fetch = async () => ({
    ok: false,
    status: 400,
    async json() {
      return {
        success: false,
        message: "Password reset token is invalid or has expired.",
      };
    },
  });
  await assert.rejects(
    () =>
      confirmPasswordReset({
        token: "expired-or-used-token",
        newPassword: "NewStrongPassword123",
      }),
    (err) => {
      assert.equal(err.status, 400);
      assert.equal(
        err.message,
        "Password reset token is invalid or has expired."
      );
      return true;
    }
  );

  globalThis.fetch = originalFetch;

  // 5. Router & UI contract checks (no informational modal, dedicated routes, no token leaks)
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const appSource = fs.readFileSync(
    path.resolve(__dirname, "../src/App.jsx"),
    "utf8"
  );
  const loginSource = fs.readFileSync(
    path.resolve(__dirname, "../src/pages/auth/LoginPage.jsx"),
    "utf8"
  );
  const forgotSource = fs.readFileSync(
    path.resolve(__dirname, "../src/pages/auth/ForgotPasswordPage.jsx"),
    "utf8"
  );
  const resetSource = fs.readFileSync(
    path.resolve(__dirname, "../src/pages/auth/ResetPasswordPage.jsx"),
    "utf8"
  );

  assert.match(appSource, /path="\/forgot-password"/);
  assert.match(appSource, /path="\/reset-password"/);
  assert.match(loginSource, /to="\/forgot-password"/);
  assert.doesNotMatch(loginSource, /Self-service password recovery via email is not enabled/);
  assert.match(forgotSource, /requestPasswordReset/);
  assert.match(forgotSource, /emailConfigured/);
  assert.match(resetSource, /searchParams\.get\("token"\)/);
  assert.match(resetSource, /confirmPasswordReset/);
  assert.match(resetSource, /navigate\("\/login"/);
  assert.doesNotMatch(resetSource, /localStorage|sessionStorage|console\.log/);

  // 4. Phase 4A: Unified 8-128 character letter + digit password policy across Register, Reset, Change; Login stays backward-compatible
  const registerSource = fs.readFileSync(
    path.resolve(__dirname, "../src/pages/auth/RegisterPage.jsx"),
    "utf8"
  );
  const profileSource = fs.readFileSync(
    path.resolve(__dirname, "../src/pages/dashboard/ProfilePage.jsx"),
    "utf8"
  );

  for (const [label, src] of [
    ["RegisterPage", registerSource],
    ["ResetPasswordPage", resetSource],
    ["ProfilePage", profileSource],
  ]) {
    assert.match(src, /\.length\s*<\s*8/, `${label} must enforce min length 8`);
    assert.match(src, /\.length\s*>\s*128/, `${label} must enforce max length 128`);
    assert.match(src, /\[A-Za-z\]/, `${label} must require an English letter`);
    assert.match(src, /\\d/, `${label} must require a digit`);
  }

  assert.match(registerSource, /At least 8 characters \(letter \+ number\)/);
  assert.match(registerSource, /Use 8–128 characters with at least one letter and one number\./);
  assert.match(loginSource, /password\.length\s*<\s*6/, "LoginPage keeps 6-char legacy compatibility");

  console.log("ALL FRONTEND FORGOT & RESET PASSWORD FLOW TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND RESET FLOW TEST FAILED:", err);
  process.exit(1);
});
