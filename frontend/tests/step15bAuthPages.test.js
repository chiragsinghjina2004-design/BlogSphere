import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function runTests() {
  console.log("Running Frontend Step 15B Authentication Pages Tests...");

  const loginSrc = readSrc("../src/pages/auth/LoginPage.jsx");
  const registerSrc = readSrc("../src/pages/auth/RegisterPage.jsx");
  const forgotSrc = readSrc("../src/pages/auth/ForgotPasswordPage.jsx");
  const resetSrc = readSrc("../src/pages/auth/ResetPasswordPage.jsx");
  const pagesCss = readSrc("../src/styles/pages.css");
  const authContextSrc = readSrc("../src/context/AuthContext.jsx");
  const inputSrc = readSrc("../src/components/common/Input.jsx");

  // 1 & 2. All 4 pages preserve exact className="auth-form" and adopt .auth-container
  assert.match(
    pagesCss,
    /\.auth-container\s*\{\s*display:\s*flex;\s*justify-content:\s*center;\s*\}/s
  );
  for (const [name, src] of [
    ["LoginPage", loginSrc],
    ["RegisterPage", registerSrc],
    ["ForgotPasswordPage", forgotSrc],
    ["ResetPasswordPage", resetSrc],
  ]) {
    assert.match(src, /className="auth-form"/, `${name} must retain className="auth-form"`);
    assert.match(src, /className="container auth-container"/, `${name} must use .auth-container`);
    assert.doesNotMatch(
      src,
      /style=\{\{\s*display:\s*"flex",\s*justifyContent:\s*"center"\s*\}\}/,
      `${name} should not retain inline container centering`
    );
  }

  // 3 & 4. .auth-footer-text a & .auth-link minimum 44px touch targets
  assert.match(
    pagesCss,
    /\.auth-footer-text a\s*\{[^}]*display:\s*inline-flex;[^}]*align-items:\s*center;[^}]*min-height:\s*44px;[^}]*color:\s*var\(--color-primary-text\);/s
  );
  assert.match(
    pagesCss,
    /\.auth-link\s*\{[^}]*min-height:\s*44px;[^}]*color:\s*var\(--color-primary-text\);/s
  );

  // 5. .auth-notice--spaced, multi-line notice wrapping & clean class usage in Forgot/Reset
  assert.match(pagesCss, /\.auth-notice--spaced\s*\{\s*margin-bottom:\s*var\(--space-4\);\s*\}/s);
  assert.match(pagesCss, /\.notice-banner-text--top\s*\{\s*align-items:\s*flex-start;\s*\}/s);
  assert.match(pagesCss, /\.notice-banner-body\s*\{[^}]*min-width:\s*0;[^}]*overflow-wrap:\s*anywhere;/s);
  assert.match(pagesCss, /\.notice-banner-subtext\s*\{[^}]*overflow-wrap:\s*anywhere;/s);
  assert.match(pagesCss, /\.auth-card \.notice-banner-text\s*\{[^}]*min-width:\s*0;[^}]*overflow-wrap:\s*anywhere;/s);

  assert.match(forgotSrc, /notice-banner-text notice-banner-text--top/);
  assert.match(forgotSrc, /className="notice-banner-body"/);
  assert.match(forgotSrc, /className="notice-banner-subtext"/);
  assert.match(resetSrc, /notice-banner notice-warning auth-notice--spaced/);
  assert.match(resetSrc, /notice-banner-text notice-banner-text--top/);
  assert.match(resetSrc, /className="notice-banner-subtext"/);

  // 6. Mobile auth-page padding & preserved .checkbox-label contract
  assert.match(
    pagesCss,
    /@media\s*\(max-width:\s*680px\)[\s\S]*?\.auth-page\s*\{\s*padding:\s*var\(--space-8\) 0;\s*\}[\s\S]*?\.auth-card\s*\{\s*padding:\s*var\(--space-6\);\s*\}/s
  );
  assert.match(
    pagesCss,
    /\.checkbox-label\s*\{[^}]*display:\s*flex;[^}]*align-items:\s*center;[^}]*min-height:\s*44px;/s
  );

  // 7, 8, 9 & 10. Preserved reg-terms-error, password visibility, remember-me & reset contracts
  assert.match(registerSrc, /id="reg-terms-error"/);
  assert.match(registerSrc, /aria-describedby=\{\s*errors\.acceptedTerms \? "reg-terms-error" : undefined\s*\}/s);
  assert.match(loginSrc, /showPasswordToggle/);
  assert.match(registerSrc, /showPasswordToggle/);
  assert.match(resetSrc, /showPasswordToggle/);
  assert.match(inputSrc, /aria-pressed=\{showPassword\}/);
  assert.match(loginSrc, /login\(\{\s*email:\s*trimmedEmail,\s*password,\s*rememberMe,?\s*\}\)/s);
  assert.match(authContextSrc, /rememberMe/);
  assert.match(forgotSrc, /requestPasswordReset/);
  assert.match(resetSrc, /confirmPasswordReset/);
  assert.match(resetSrc, /searchParams\.get\("token"\)/);

  console.log("ALL FRONTEND STEP 15B AUTHENTICATION PAGES TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND STEP 15B TEST FAILED:", err);
  process.exit(1);
});
