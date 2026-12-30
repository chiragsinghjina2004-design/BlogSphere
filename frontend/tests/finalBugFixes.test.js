import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function runTests() {
  console.log("Running Frontend Final Bug-Fix Tests...");

  const commentCardSrc = readSrc("../src/components/blog/CommentCard.jsx");
  const blogDetailsSrc = readSrc("../src/pages/public/BlogDetailsPage.jsx");
  const manageCategoriesSrc = readSrc("../src/pages/admin/ManageCategoriesPage.jsx");

  // 1. CommentCard renders non-edit deletion errors visibly and guards concurrent actions
  assert.match(commentCardSrc, /async function handleDelete\(\)\s*\{\s*if\s*\(isBusy\)\s*return;\s*setEditError\(""\)/s);
  assert.match(commentCardSrc, /<p className="comment-body">\{comment\.body\}<\/p>[\s\S]*\{editError && \(/);
  assert.match(commentCardSrc, /disabled=\{isBusy\}[\s\S]*Edit/);

  // 2. BlogDetailsPage prevents concurrent Like / Bookmark toggle requests
  assert.match(blogDetailsSrc, /const \[isLikePending, setIsLikePending\] = useState\(false\)/);
  assert.match(blogDetailsSrc, /const \[isBookmarkPending, setIsBookmarkPending\] = useState\(false\)/);
  assert.match(blogDetailsSrc, /if \(isLikePending\) return;/);
  assert.match(blogDetailsSrc, /if \(isBookmarkPending\) return;/);
  assert.match(blogDetailsSrc, /disabled=\{isLikePending\}/);
  assert.match(blogDetailsSrc, /disabled=\{isBookmarkPending\}/);

  // 3. ManageCategoriesPage prevents duplicate submits and displays edit validation errors
  assert.match(manageCategoriesSrc, /const \[isCreating, setIsCreating\] = useState\(false\)/);
  assert.match(manageCategoriesSrc, /const \[isUpdating, setIsUpdating\] = useState\(false\)/);
  assert.match(manageCategoriesSrc, /const \[isDeleting, setIsDeleting\] = useState\(false\)/);
  assert.match(manageCategoriesSrc, /if \(isCreating\) return;/);
  assert.match(manageCategoriesSrc, /disabled=\{isCreating\}/);
  assert.match(manageCategoriesSrc, /setEditError\("Please enter a category name \(at least 2 characters\)\."\)/);
  assert.match(manageCategoriesSrc, /error=\{editError\}/);
  assert.match(manageCategoriesSrc, /disabled=\{isUpdating\}/);
  assert.match(manageCategoriesSrc, /disabled=\{isDeleting\}/);

  console.log("ALL FRONTEND FINAL BUG-FIX TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND FINAL BUG-FIX TEST FAILED:", err);
  process.exit(1);
});
