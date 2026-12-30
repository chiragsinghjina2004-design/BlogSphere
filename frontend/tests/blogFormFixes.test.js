import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isValidHttpUrl } from "../src/utils/formatters.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function runTests() {
  console.log("Running Frontend Blog Form Bug-Fix Tests...");

  const blogFormSrc = readSrc("../src/components/dashboard/BlogForm.jsx");
  const createPageSrc = readSrc("../src/pages/dashboard/CreateBlogPage.jsx");
  const editPageSrc = readSrc("../src/pages/dashboard/EditBlogPage.jsx");
  const myBlogsPageSrc = readSrc("../src/pages/dashboard/MyBlogsPage.jsx");
  const profilePageSrc = readSrc("../src/pages/dashboard/ProfilePage.jsx");
  const blogServiceSrc = readSrc("../src/services/blogService.js");

  // 1. Custom Slug Persistence across Create & Edit pages
  assert.match(createPageSrc, /slug:\s*payload\.slug/);
  assert.match(editPageSrc, /slug:\s*payload\.slug/);
  assert.match(editPageSrc, /setInitialValues\(\{\s*title:\s*result\.blog\.title,\s*slug:\s*result\.blog\.slug/s);

  // 2. Duplicate Submission Prevention + Success Navigation
  assert.match(blogFormSrc, /submitLockRef/);
  assert.match(blogFormSrc, /if\s*\(isSubmitting\s*\|\|\s*submitLockRef\.current\)\s*return/);
  assert.match(blogFormSrc, /disabled=\{isSubmitting\}/);
  assert.match(createPageSrc, /submittingRef/);
  assert.match(createPageSrc, /navigate\("\/dashboard\/blogs",\s*\{\s*replace:\s*true/s);
  assert.match(myBlogsPageSrc, /statusMessage/);
  assert.match(editPageSrc, /submittingRef/);

  // 3. Consistent 401/403 Session Expiry Handling
  assert.match(
    createPageSrc,
    /if\s*\(error\.status\s*===\s*401\s*\|\|\s*error\.status\s*===\s*403\)\s*\{\s*logout\(\);\s*navigate\("\/login"/s
  );
  const editAuthHandlers = editPageSrc.match(
    /if\s*\(error\.status\s*===\s*401\s*\|\|\s*error\.status\s*===\s*403\)\s*\{\s*logout\(\);\s*navigate\("\/login"/gs
  );
  assert.equal(editAuthHandlers?.length, 2, "EditBlogPage must handle 401/403 on both load and submit");

  // 4. Client-side Max Length Validation (title <= 180, excerpt <= 400, slug <= 200)
  assert.match(blogFormSrc, /trimmedTitle\.length\s*<\s*5/);
  assert.match(blogFormSrc, /trimmedTitle\.length\s*>\s*180/);
  assert.match(blogFormSrc, /Blog title cannot exceed 180 characters\./);
  assert.match(blogFormSrc, /trimmedExcerpt\.length\s*<\s*15/);
  assert.match(blogFormSrc, /trimmedExcerpt\.length\s*>\s*400/);
  assert.match(blogFormSrc, /Short description cannot exceed 400 characters\./);
  assert.match(blogFormSrc, /trimmedSlug\.length\s*>\s*200/);

  // 5. Safe HTTP/HTTPS Avatar & Cover Image URL Validation
  assert.equal(isValidHttpUrl("https://cdn.example.com/photo.jpg?size=large"), true);
  assert.equal(isValidHttpUrl("http://example.com/avatar.png"), true);
  assert.equal(isValidHttpUrl("  https://example.com/a.png  "), true);
  assert.equal(isValidHttpUrl("javascript:alert(1)"), false);
  assert.equal(isValidHttpUrl("data:text/html,<script>1</script>"), false);
  assert.equal(isValidHttpUrl("vbscript:msgbox(1)"), false);
  assert.equal(isValidHttpUrl("not-a-url"), false);
  assert.equal(isValidHttpUrl(""), false);
  assert.match(profilePageSrc, /Avatar URL must be a valid HTTP or HTTPS URL\./);
  assert.match(blogFormSrc, /Cover image URL must be a valid HTTP or HTTPS URL\./);
  assert.match(blogServiceSrc, /rawCoverImage:\s*blog\.coverImage\s*\|\|\s*""/);
  assert.match(editPageSrc, /apiBlog\.rawCoverImage/);

  console.log("ALL FRONTEND BLOG FORM BUG-FIX TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND BLOG FORM BUG-FIX TEST FAILED:", err);
  process.exit(1);
});
