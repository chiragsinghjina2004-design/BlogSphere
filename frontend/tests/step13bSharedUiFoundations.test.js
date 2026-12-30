import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function runTests() {
  console.log("Running Frontend Step 13B Accessibility & Shared UI Foundations Tests...");

  const globalCss = readSrc("../src/styles/global.css");
  const pagesCss = readSrc("../src/styles/pages.css");
  const loginSrc = readSrc("../src/pages/auth/LoginPage.jsx");
  const registerSrc = readSrc("../src/pages/auth/RegisterPage.jsx");
  const forgotSrc = readSrc("../src/pages/auth/ForgotPasswordPage.jsx");
  const resetSrc = readSrc("../src/pages/auth/ResetPasswordPage.jsx");
  const commentsAdminSrc = readSrc("../src/pages/admin/ManageCommentsPage.jsx");

  // 1 & 2. .auth-link and .table-link use var(--color-primary-text) with hover/focus underlines
  assert.match(
    pagesCss,
    /\.auth-link\s*\{[^}]*min-height:\s*44px;[^}]*color:\s*var\(--color-primary-text\);/s
  );
  assert.match(pagesCss, /\.auth-link:hover,\s*\.auth-link:focus-visible/);
  assert.match(
    globalCss,
    /\.table-link\s*\{[^}]*color:\s*var\(--color-primary-text\);/s
  );
  assert.match(globalCss, /\.table-link:hover,\s*\.table-link:focus-visible/);
  assert.match(globalCss, /\.notice-banner a\s*\{[^}]*text-decoration:\s*underline;/s);

  // 3. No dark-surface link uses unsafe inline var(--color-primary)
  assert.match(loginSrc, /to="\/forgot-password"\s+className="auth-link"/);
  assert.doesNotMatch(loginSrc, /var\(--color-primary\)/);
  assert.match(commentsAdminSrc, /to=\{`\/blogs\/\$\{comment\.blog\.slug\}`\}\s+className="table-link"/);
  assert.doesNotMatch(commentsAdminSrc, /var\(--color-primary\)/);

  // 4. .checkbox-label min-height 44px and RegisterPage reg-terms-error preserved
  assert.match(
    pagesCss,
    /\.checkbox-label\s*\{[^}]*display:\s*flex;[^}]*align-items:\s*center;[^}]*min-height:\s*44px;/s
  );
  assert.match(pagesCss, /\.auth-row\s*\{[^}]*flex-wrap:\s*wrap;/s);
  assert.match(registerSrc, /id="reg-terms-error"/);

  // 5 & 6. Mobile .activity-item & .activity-time wrap cleanly without breaking tabular-nums
  assert.match(
    pagesCss,
    /\.activity-item\s*>\s*\*:first-child\s*\{\s*min-width:\s*0;\s*\}/
  );
  assert.match(
    pagesCss,
    /\.activity-time\s*\{[^}]*font-variant-numeric:\s*tabular-nums;/s
  );
  assert.match(
    pagesCss,
    /@media\s*\(max-width:\s*680px\)[\s\S]*?\.activity-item\s*\{[^}]*flex-direction:\s*column;[^}]*align-items:\s*flex-start;/s
  );
  assert.match(
    pagesCss,
    /@media\s*\(max-width:\s*680px\)[\s\S]*?\.activity-time\s*\{[^}]*white-space:\s*normal;/s
  );

  // 7 & 8. .form-stack vertical spacing & limited approved non-auth replacements
  assert.match(
    globalCss,
    /\.form-stack\s*\{[^}]*display:\s*flex;[^}]*flex-direction:\s*column;[^}]*gap:\s*var\(--space-4\);/s
  );
  assert.match(
    pagesCss,
    /\.auth-form\s*\{[^}]*display:\s*flex;[^}]*flex-direction:\s*column;[^}]*gap:\s*var\(--space-4\);/s
  );

  for (const rel of [
    "../src/pages/public/ContactPage.jsx",
    "../src/components/blog/CommentCard.jsx",
    "../src/components/dashboard/BlogForm.jsx",
    "../src/pages/dashboard/ProfilePage.jsx",
    "../src/pages/admin/ManageCategoriesPage.jsx",
    "../src/pages/admin/ManageContactsPage.jsx",
  ]) {
    const src = readSrc(rel);
    assert.match(src, /className="form-stack"/, `${rel} must use .form-stack`);
    assert.doesNotMatch(src, /className="auth-form"/, `${rel} must not retain .auth-form`);
  }

  for (const authSrc of [loginSrc, registerSrc, forgotSrc, resetSrc]) {
    assert.match(authSrc, /className="auth-form"/);
  }

  // Preserved Step 4 skeleton & Step 12B/12C markers
  assert.match(readSrc("../src/pages/dashboard/DashboardPage.jsx"), /ActivityListSkeleton/);
  assert.match(readSrc("../src/pages/public/HomePage.jsx"), /className="featured-editorial-grid"/);
  assert.match(readSrc("../src/components/blog/BlogCard.jsx"), /formatCompactNumber/);

  console.log("ALL FRONTEND STEP 13B SHARED UI FOUNDATIONS TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND STEP 13B TEST FAILED:", err);
  process.exit(1);
});
