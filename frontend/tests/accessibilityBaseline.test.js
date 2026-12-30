import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function runTests() {
  console.log("Running Frontend Step 1 Accessibility Baseline Tests...");

  const mainLayout = readSrc("../src/layouts/MainLayout.jsx");
  const dashLayout = readSrc("../src/layouts/DashboardLayout.jsx");
  const adminLayout = readSrc("../src/layouts/AdminLayout.jsx");
  const globalCss = readSrc("../src/styles/global.css");
  const inputSrc = readSrc("../src/components/common/Input.jsx");
  const textareaSrc = readSrc("../src/components/common/Textarea.jsx");
  const modalSrc = readSrc("../src/components/common/Modal.jsx");
  const blogFormSrc = readSrc("../src/components/dashboard/BlogForm.jsx");
  const loginSrc = readSrc("../src/pages/auth/LoginPage.jsx");
  const registerSrc = readSrc("../src/pages/auth/RegisterPage.jsx");
  const forgotSrc = readSrc("../src/pages/auth/ForgotPasswordPage.jsx");
  const resetSrc = readSrc("../src/pages/auth/ResetPasswordPage.jsx");
  const profileSrc = readSrc("../src/pages/dashboard/ProfilePage.jsx");
  const contactSrc = readSrc("../src/pages/public/ContactPage.jsx");

  // 1. Skip links & main landmarks across all three layouts
  for (const [name, src] of [
    ["MainLayout", mainLayout],
    ["DashboardLayout", dashLayout],
    ["AdminLayout", adminLayout],
  ]) {
    assert.match(src, /href="#main-content"[\s\S]*className="skip-link"/, `${name} must include skip link`);
    assert.match(src, /<main\s+id="main-content"[\s\S]*tabIndex=\{-1\}/, `${name} must include focusable #main-content`);
  }

  // 2. CSS baseline: scroll-padding-top, skip-link, :focus-visible, reduced-motion
  assert.match(globalCss, /scroll-padding-top:/);
  assert.match(globalCss, /\.skip-link\s*\{[\s\S]*\.skip-link:focus\s*\{/);
  assert.match(globalCss, /a:focus-visible,[\s\S]*button:focus-visible,[\s\S]*select:focus-visible/);
  assert.match(
    globalCss,
    /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*scroll-behavior:\s*auto[\s\S]*\.spinner\s*\{[\s\S]*animation:\s*none/
  );

  // 3. Form accessibility wiring & autoComplete attributes
  for (const [name, src] of [
    ["Input", inputSrc],
    ["Textarea", textareaSrc],
  ]) {
    assert.match(src, /aria-invalid=\{error \? "true" : undefined\}/, `${name} must expose aria-invalid`);
    assert.match(src, /aria-describedby=\{feedbackId\}/, `${name} must expose aria-describedby`);
    assert.match(src, /className="form-error"\s+role="alert"/, `${name} errors must use role="alert"`);
  }
  assert.match(inputSrc, /aria-pressed=\{showPassword\}/);
  assert.match(blogFormSrc, /id="blog-category"[\s\S]*aria-invalid=[\s\S]*aria-describedby=/);
  assert.match(blogFormSrc, /autoComplete="url"/);
  assert.match(loginSrc, /autoComplete="email"[\s\S]*autoComplete="current-password"/);
  assert.match(registerSrc, /autoComplete="name"[\s\S]*autoComplete="email"[\s\S]*autoComplete="new-password"/);
  assert.match(forgotSrc, /autoComplete="email"/);
  assert.match(resetSrc, /autoComplete="new-password"/);
  assert.match(profileSrc, /autoComplete="current-password"[\s\S]*autoComplete="new-password"/);
  assert.match(contactSrc, /autoComplete="name"[\s\S]*autoComplete="email"/);

  // 4. Modal focus trap (visible/enabled only, empty fallback) & body scroll/focus restoration
  assert.match(modalSrc, /getVisibleFocusableElements/);
  assert.match(modalSrc, /window\.getComputedStyle\(el\)/);
  assert.match(modalSrc, /offsetParent !== null \|\| el\.getClientRects\(\)\.length > 0/);
  assert.match(modalSrc, /if \(focusable\.length === 0\)[\s\S]*panelRef\.current\.focus\(\)/);
  assert.match(modalSrc, /document\.body\.style\.overflow = "hidden"/);
  assert.match(modalSrc, /document\.body\.style\.overflow = previousOverflow/);
  assert.match(modalSrc, /previousFocus\.focus\(\)/);
  assert.match(modalSrc, /\}, \[isOpen\]\);/);

  console.log("ALL FRONTEND STEP 1 ACCESSIBILITY BASELINE TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND ACCESSIBILITY BASELINE TEST FAILED:", err);
  process.exit(1);
});
