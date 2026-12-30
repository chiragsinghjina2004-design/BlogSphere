import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isValidHttpUrl } from "../src/utils/formatters.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function runTests() {
  console.log("Running Frontend Step 13C-3 Blog Editor & My Blogs Tests...");

  const blogFormSrc = readSrc("../src/components/dashboard/BlogForm.jsx");
  const myBlogsSrc = readSrc("../src/pages/dashboard/MyBlogsPage.jsx");
  const editBlogSrc = readSrc("../src/pages/dashboard/EditBlogPage.jsx");
  const pagesCss = readSrc("../src/styles/pages.css");

  // A. Title (180) and Excerpt (400) live character counters + screen-reader accessibility
  assert.match(blogFormSrc, /const titleLength = title\.trim\(\)\.length;/);
  assert.match(blogFormSrc, /const excerptLength = excerpt\.trim\(\)\.length;/);
  assert.match(blogFormSrc, /\{titleLength\} \/ 180/);
  assert.match(blogFormSrc, /Title length: \{titleLength\} of 180 characters maximum/);
  assert.match(blogFormSrc, /\{excerptLength\} \/ 400/);
  assert.match(
    blogFormSrc,
    /Short description length: \{excerptLength\} of 400 characters maximum/
  );
  assert.match(blogFormSrc, /aria-live="polite"/);
  assert.match(blogFormSrc, /!errors\.title \?/);
  assert.match(blogFormSrc, /!errors\.excerpt \?/);
  assert.match(pagesCss, /\.editor-char-count\s*\{[^}]*font-variant-numeric:\s*tabular-nums;/s);
  assert.match(pagesCss, /\.editor-char-count\.is-over\s*\{\s*color:\s*var\(--color-danger\);\s*\}/);

  // B. Safe 16:9 cover image preview gated by HTTP/HTTPS + graceful fallback
  assert.equal(isValidHttpUrl("https://images.example.com/cover.jpg"), true);
  assert.equal(isValidHttpUrl("http://images.example.com/cover.jpg"), true);
  assert.equal(isValidHttpUrl("javascript:alert(1)"), false);
  assert.equal(isValidHttpUrl("data:image/svg+xml,<svg/>"), false);
  assert.equal(isValidHttpUrl("vbscript:msgbox(1)"), false);

  assert.match(blogFormSrc, /isValidHttpUrl\(trimmedCoverUrl\)/);
  assert.match(blogFormSrc, /coverPreviewError,\s*setCoverPreviewError/);
  assert.match(
    blogFormSrc,
    /useEffect\(\(\)\s*=>\s*\{\s*setCoverPreviewError\(false\);\s*\},\s*\[trimmedCoverUrl\]\);/s
  );
  assert.match(blogFormSrc, /onError=\{\(\)\s*=>\s*setCoverPreviewError\(true\)\}/);
  assert.match(blogFormSrc, /className="editor-cover-preview-fallback"/);
  assert.doesNotMatch(blogFormSrc, /dangerouslySetInnerHTML/);
  assert.match(pagesCss, /\.editor-cover-frame\s*\{[^}]*aspect-ratio:\s*16\s*\/\s*9;/s);

  // C. Scoped form layout classes & preserved Step 13B/Step 6 contracts
  assert.match(blogFormSrc, /<div className="form-stack">/);
  assert.match(blogFormSrc, /id="blog-category-feedback"\s+className="field-error-row"/);
  assert.match(blogFormSrc, /aria-describedby=\{[\s\S]*?"blog-category-feedback"/s);
  assert.match(blogFormSrc, /<div className="form-actions-bar">/);
  assert.match(blogFormSrc, /Save as Draft/);
  assert.match(blogFormSrc, /loading=\{isSubmitting\}/);
  assert.match(pagesCss, /\.field-error-row\s*\{/);
  assert.match(pagesCss, /\.form-actions-bar\s*\{/);

  // D. My Blogs table polish & preserved Step 9A mutation locks
  assert.match(myBlogsSrc, /<td className="table-title-cell">\{blog\.title\}<\/td>/);
  assert.match(myBlogsSrc, /<td className="table-date-cell">/);
  assert.match(myBlogsSrc, /usePendingRecordLocks/);
  assert.match(myBlogsSrc, /isRecordBusy\(blog\.id,\s*\["status",\s*"delete"\]\)/);
  assert.match(myBlogsSrc, /title="Delete Story\?"/);
  assert.match(pagesCss, /\.table-title-cell\s*\{[^}]*overflow-wrap:\s*anywhere;/s);
  assert.match(
    pagesCss,
    /\.table-date-cell\s*\{[^}]*white-space:\s*nowrap;[^}]*font-variant-numeric:\s*tabular-nums;/s
  );
  assert.match(
    pagesCss,
    /@media\s*\(max-width:\s*680px\)[\s\S]*?\.table-title-cell\s*\{[\s\S]*?\.table-actions\s*\{[\s\S]*?\.form-actions-bar\s*\{/s
  );

  // E. EditBlogPage consistent PageHeader above error/not-found EmptyState
  assert.match(
    editBlogSrc,
    /if\s*\(loadError\s*\|\|\s*!initialValues\)\s*\{\s*return\s*\(\s*<div>\s*<PageHeader[\s\S]*?eyebrow="Edit Story"[\s\S]*?title="Edit Blog"[\s\S]*?<EmptyState/s
  );

  console.log("ALL FRONTEND STEP 13C-3 BLOG EDITOR & MY BLOGS TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND STEP 13C-3 TEST FAILED:", err);
  process.exit(1);
});
