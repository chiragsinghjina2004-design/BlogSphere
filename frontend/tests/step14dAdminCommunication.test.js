import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function runTests() {
  console.log("Running Frontend Step 14D Admin Comments & Contacts Tests...");

  const commentsSrc = readSrc("../src/pages/admin/ManageCommentsPage.jsx");
  const contactsSrc = readSrc("../src/pages/admin/ManageContactsPage.jsx");
  const usersSrc = readSrc("../src/pages/admin/ManageUsersPage.jsx");
  const blogsSrc = readSrc("../src/pages/admin/ManageBlogsPage.jsx");
  const categoriesSrc = readSrc("../src/pages/admin/ManageCategoriesPage.jsx");
  const componentsCss = readSrc("../src/styles/components.css");
  const pagesCss = readSrc("../src/styles/pages.css");

  // 1 & 2. Long comment preview wrapping & date cell wrapping
  assert.match(
    pagesCss,
    /\.admin-comment-cell\s*\{[^}]*overflow-wrap:\s*anywhere;[^}]*word-break:\s*break-word;/s
  );
  assert.match(pagesCss, /\.admin-blog-link-cell\s*\{[^}]*overflow-wrap:\s*anywhere;/s);
  assert.match(
    pagesCss,
    /\.table-date-cell\s*\{[^}]*white-space:\s*nowrap;[^}]*font-variant-numeric:\s*tabular-nums;/s
  );
  assert.match(commentsSrc, /<td className="admin-comment-cell">/);
  assert.match(commentsSrc, /<td className="admin-author-cell">/);
  assert.match(commentsSrc, /<td className="admin-blog-link-cell">/);
  assert.match(commentsSrc, /<td className="table-date-cell">/);

  // 3. Comment Reset Filters behavior
  assert.match(commentsSrc, /function handleResetFilters\(\)/);
  assert.match(
    commentsSrc,
    /setQuery\(""\);\s*setDebouncedQuery\(""\);\s*setStatusFilter\("all"\);\s*setPage\(1\);/s
  );
  assert.match(
    commentsSrc,
    /action=\{\s*hasFilters \? \(\s*<Button variant="secondary" onClick=\{handleResetFilters\}>\s*Reset Filters\s*<\/Button>\s*\) : undefined\s*\}/s
  );

  // 4, 5, 6 & 7. Contact wrapping, user-friendly status labels with unchanged API values, modal & reset
  assert.match(pagesCss, /\.admin-subject-cell\s*\{[^}]*overflow-wrap:\s*anywhere;/s);
  assert.match(pagesCss, /\.admin-contact-name\s*\{[^}]*overflow-wrap:\s*anywhere;/s);
  assert.match(pagesCss, /\.admin-inline-select\s*\{[^}]*min-height:\s*44px;/s);
  assert.match(pagesCss, /\.admin-modal-stack\s*\{/);
  assert.match(
    pagesCss,
    /\.admin-modal-content\s*\{[^}]*white-space:\s*pre-wrap;[^}]*overflow-wrap:\s*anywhere;[^}]*max-height:\s*42dvh;[^}]*overflow-y:\s*auto;/s
  );

  assert.match(contactsSrc, /<td className="admin-email-cell">/);
  assert.match(contactsSrc, /className="admin-contact-name"/);
  assert.match(contactsSrc, /className="admin-cell-subtext"/);
  assert.match(contactsSrc, /<td className="admin-subject-cell">\{msg\.subject\}<\/td>/);
  assert.match(contactsSrc, /<td className="table-date-cell">/);
  assert.match(contactsSrc, /className="form-select admin-inline-select"/);

  assert.match(
    contactsSrc,
    /const CONTACT_STATUS_LABELS = \{\s*new:\s*"New",\s*read:\s*"Read",\s*resolved:\s*"Resolved",\s*\};/s
  );
  assert.match(contactsSrc, /<option value="new">New<\/option>/);
  assert.match(contactsSrc, /<option value="read">Read<\/option>/);
  assert.match(contactsSrc, /<option value="resolved">Resolved<\/option>/);

  assert.match(contactsSrc, /<div className="form-stack">/);
  assert.match(contactsSrc, /<div className="admin-modal-stack">/);
  assert.match(contactsSrc, /<div className="admin-modal-content">\{viewTarget\?\.message\}<\/div>/);
  assert.match(contactsSrc, /<strong>Received:<\/strong>/);
  assert.match(
    contactsSrc,
    /function handleResetFilters\(\)\s*\{\s*setStatusFilter\("all"\);\s*setPage\(1\);\s*\}/s
  );
  assert.match(
    contactsSrc,
    /action=\{\s*hasFilters \? \(\s*<Button variant="secondary" onClick=\{handleResetFilters\}>\s*Reset Filters\s*<\/Button>\s*\) : undefined\s*\}/s
  );

  // 8, 9, 10, 11 & 12. Comments visibility/delete, Contacts status/delete, Step 9A locks & Step 9B race protection
  assert.match(commentsSrc, /async function handleToggleVisibility\(/);
  assert.match(commentsSrc, /hideAdminComment\(comment\._id\)/);
  assert.match(commentsSrc, /restoreAdminComment\(comment\._id\)/);
  assert.match(commentsSrc, /deleteAdminComment\(targetId\)/);
  assert.match(commentsSrc, /setViewTarget\(\(prev\) =>\s*prev\?\._id === comment\._id \? updated : prev/s);
  assert.match(commentsSrc, /setViewTarget\(\(prev\) =>\s*prev\?\._id === targetId \? null : prev/s);

  assert.match(contactsSrc, /updateAdminContactStatus\(messageId,\s*nextStatus\)/);
  assert.match(contactsSrc, /deleteAdminContact\(targetId\)/);
  assert.match(contactsSrc, /setViewTarget\(\(prev\) =>\s*prev\?\._id === messageId \? updated : prev/s);
  assert.match(contactsSrc, /setViewTarget\(\(prev\) =>\s*prev\?\._id === targetId \? null : prev/s);

  for (const [label, src] of [
    ["ManageCommentsPage", commentsSrc],
    ["ManageContactsPage", contactsSrc],
  ]) {
    assert.match(src, /usePendingRecordLocks/, label);
    assert.match(src, /requestCounterRef/, label);
    assert.match(src, /isMountedRef/, label);
    assert.match(src, /disableClose=\{isDeletingTarget\}/, label);
  }

  // 13, 14 & 15. Step 13B .table-link & .form-stack, Step 14A modal, Step 14B/14C contracts
  assert.match(commentsSrc, /to=\{`\/blogs\/\$\{comment\.blog\.slug\}`\}\s+className="table-link"/);
  assert.match(
    componentsCss,
    /\.modal-panel\s*\{[^}]*max-height:\s*calc\(100dvh - 2rem\);/s
  );
  assert.match(usersSrc, /className="admin-primary-cell"/);
  assert.match(blogsSrc, /className="table-title-cell"/);
  assert.match(categoriesSrc, /className="admin-categories-grid"/);

  console.log("ALL FRONTEND STEP 14D ADMIN COMMENTS & CONTACTS TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND STEP 14D TEST FAILED:", err);
  process.exit(1);
});
