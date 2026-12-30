import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function runTests() {
  console.log("Running Frontend Step 14C Admin Categories Tests...");

  const categoriesSrc = readSrc("../src/pages/admin/ManageCategoriesPage.jsx");
  const commentsSrc = readSrc("../src/pages/admin/ManageCommentsPage.jsx");
  const contactsSrc = readSrc("../src/pages/admin/ManageContactsPage.jsx");
  const usersSrc = readSrc("../src/pages/admin/ManageUsersPage.jsx");
  const blogsSrc = readSrc("../src/pages/admin/ManageBlogsPage.jsx");
  const componentsCss = readSrc("../src/styles/components.css");
  const pagesCss = readSrc("../src/styles/pages.css");

  // 1 & 2. Scoped .admin-categories-grid responsive layout & safe min-width: 0 children
  assert.match(
    pagesCss,
    /\.admin-categories-grid\s*\{[^}]*display:\s*grid;[^}]*grid-template-columns:\s*minmax\(280px,\s*350px\)\s*minmax\(0,\s*1fr\);/s
  );
  assert.match(
    pagesCss,
    /\.admin-categories-grid\s*>\s*\*\s*\{\s*min-width:\s*0;\s*\}/s
  );
  assert.match(
    pagesCss,
    /@media\s*\(max-width:\s*1024px\)[\s\S]*?\.admin-categories-grid\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1fr\);\s*\}/s
  );
  assert.match(
    pagesCss,
    /\.two-col-grid\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/s
  );
  assert.match(categoriesSrc, /<div className="admin-categories-grid">/);
  assert.doesNotMatch(categoriesSrc, /className="two-col-grid"/);

  // 3, 4 & 5. Category title, description, slug wrapping & empty description fallback
  assert.match(pagesCss, /\.admin-category-name\s*\{[^}]*overflow-wrap:\s*anywhere;/s);
  assert.match(pagesCss, /\.admin-cell-subtext\s*\{[^}]*overflow-wrap:\s*anywhere;/s);
  assert.match(pagesCss, /\.admin-cell-subtext--muted\s*\{[^}]*color:\s*var\(--color-text-muted\);/s);
  assert.match(pagesCss, /\.admin-slug-cell\s*\{[^}]*max-width:\s*180px;/s);
  assert.match(pagesCss, /\.badge\.badge--wrap\s*\{[^}]*overflow-wrap:\s*anywhere;/s);

  assert.match(categoriesSrc, /className="data-table admin-categories-table"/);
  assert.doesNotMatch(categoriesSrc, /style=\{\{\s*minWidth:\s*"460px"\s*\}\}/);
  assert.match(categoriesSrc, /className="admin-category-name"/);
  assert.match(categoriesSrc, /trimmedDescription \|\| "No description provided\."/);
  assert.match(categoriesSrc, /badge badge-neutral badge--wrap admin-slug-badge/);
  assert.match(
    categoriesSrc,
    /<th>Name<\/th>\s*<th>Slug<\/th>\s*<th>Actions<\/th>/s
  );

  // 6, 7, 8, 9 & 11. .form-stack, validation, API payloads, Step 9A locks & pending-close guard
  const formStackMatches = categoriesSrc.match(/className="form-stack"/g) || [];
  assert.equal(formStackMatches.length, 2, "Add and Edit forms must keep .form-stack");
  assert.match(categoriesSrc, /!newName\.trim\(\) \|\| newName\.trim\(\)\.length < 2/);
  assert.match(categoriesSrc, /!editName\.trim\(\) \|\| editName\.trim\(\)\.length < 2/);
  assert.match(categoriesSrc, /createAdminCategory\(\{\s*name:\s*newName\.trim\(\),\s*description:\s*newDescription\.trim\(\),\s*\}\)/s);
  assert.match(categoriesSrc, /updateAdminCategory\(editTarget\._id,\s*\{\s*name:\s*editName\.trim\(\),\s*description:\s*editDescription\.trim\(\),\s*\}\)/s);
  assert.match(categoriesSrc, /creatingRef\.current = true;/);
  assert.match(categoriesSrc, /runWithLock\(\s*"update",\s*editTarget\._id,\s*\["update",\s*"delete"\]/s);
  assert.match(categoriesSrc, /runWithLock\(\s*"delete",\s*targetId,\s*\["update",\s*"delete"\]/s);
  assert.match(categoriesSrc, /disableClose=\{isUpdating\}/);
  assert.match(categoriesSrc, /disableClose=\{isDeleting\}/);

  // 10 & 12. Preserved comments/contacts functional updates & Step 13B/14A/14B contracts
  assert.match(commentsSrc, /async function handleToggleVisibility\(/);
  assert.match(commentsSrc, /async function confirmDelete\(/);
  assert.match(commentsSrc, /setViewTarget\(\(prev\) =>\s*prev\?\._id === comment\._id \? updated : prev/s);
  assert.match(commentsSrc, /setViewTarget\(\(prev\) =>\s*prev\?\._id === targetId \? null : prev/s);
  assert.match(commentsSrc, /className="table-link"/);
  assert.match(contactsSrc, /setViewTarget\(\(prev\) =>\s*prev\?\._id === messageId \? updated : prev/s);
  assert.match(componentsCss, /\.modal-panel\s*\{[^}]*max-height:\s*calc\(100dvh - 2rem\);/s);
  assert.match(usersSrc, /className="admin-primary-cell"/);
  assert.match(blogsSrc, /className="table-title-cell"/);

  console.log("ALL FRONTEND STEP 14C ADMIN CATEGORIES TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND STEP 14C TEST FAILED:", err);
  process.exit(1);
});
