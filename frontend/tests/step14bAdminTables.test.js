import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function runTests() {
  console.log("Running Frontend Step 14B Admin Users & Blogs Table Tests...");

  const usersSrc = readSrc("../src/pages/admin/ManageUsersPage.jsx");
  const blogsSrc = readSrc("../src/pages/admin/ManageBlogsPage.jsx");
  const commentsSrc = readSrc("../src/pages/admin/ManageCommentsPage.jsx");
  const componentsCss = readSrc("../src/styles/components.css");
  const pagesCss = readSrc("../src/styles/pages.css");

  // 1. User name and email wrapping classes + total count display
  assert.match(pagesCss, /\.admin-primary-cell\s*\{[^}]*overflow-wrap:\s*anywhere;/s);
  assert.match(
    pagesCss,
    /\.admin-email-cell\s*\{[^}]*overflow-wrap:\s*anywhere;[^}]*word-break:\s*break-word;/s
  );
  assert.match(pagesCss, /\.admin-table-meta\s*\{[^}]*font-variant-numeric:\s*tabular-nums;/s);
  assert.match(usersSrc, /<td className="admin-primary-cell">\{user\.name\}<\/td>/);
  assert.match(usersSrc, /<td className="admin-email-cell">\{user\.email\}<\/td>/);
  assert.match(usersSrc, /badge badge-neutral badge--capitalize/);
  assert.match(usersSrc, /typeof pagination\.totalItems === "number"/);
  assert.match(usersSrc, /Showing \{users\.length\} of \{pagination\.totalItems\}/);

  // 2. Blog title (.table-title-cell) and author (.admin-author-cell) wrapping + preserved 6 columns
  assert.match(pagesCss, /\.table-title-cell\s*\{[^}]*overflow-wrap:\s*anywhere;/s);
  assert.match(pagesCss, /\.admin-author-cell\s*\{[^}]*overflow-wrap:\s*anywhere;/s);
  assert.match(blogsSrc, /<td className="table-title-cell">\{blog\.title\}<\/td>/);
  assert.match(blogsSrc, /<td className="admin-author-cell">/);
  assert.match(blogsSrc, /badge badge--capitalize/);
  assert.match(
    blogsSrc,
    /<th>Title<\/th>\s*<th>Author<\/th>\s*<th>Category<\/th>\s*<th>Status<\/th>\s*<th>Featured<\/th>\s*<th>Actions<\/th>/s
  );

  // 3. Reset Filters action on filtered empty states (Users & Blogs)
  for (const [label, src, resetStatus] of [
    ["ManageUsersPage", usersSrc, 'setStatusFilter\\(""\\);'],
    ["ManageBlogsPage", blogsSrc, 'setStatusFilter\\("all"\\);'],
  ]) {
    assert.match(src, /function handleResetFilters\(\)/, `${label} must define handleResetFilters`);
    assert.match(
      src,
      new RegExp(`setQuery\\(""\\);\\s*setDebouncedQuery\\(""\\);\\s*${resetStatus}\\s*setPage\\(1\\);`, "s"),
      `${label} handleResetFilters must reset search, debounced search, status, and page`
    );
    assert.match(
      src,
      /action=\{\s*hasFilters \? \(\s*<Button variant="secondary" onClick=\{handleResetFilters\}>\s*Reset Filters\s*<\/Button>\s*\) : undefined\s*\}/s,
      `${label} EmptyState must render Reset Filters when filtered`
    );
  }

  // 4. Pagination, debounce, Step 9A locks & Step 9B race protection preserved
  for (const [label, src, loaderName] of [
    ["ManageUsersPage", usersSrc, "loadUsers"],
    ["ManageBlogsPage", blogsSrc, "loadBlogs"],
  ]) {
    assert.match(src, /setTimeout\(\(\) => \{\s*setDebouncedQuery\(query\.trim\(\)\);\s*setPage\(1\);\s*\}, 300\)/s, label);
    assert.match(src, /<Pagination[\s\S]*onPageChange=\{\(nextPage\) => setPage\(nextPage\)\}/s, label);
    assert.match(src, /usePendingRecordLocks/, label);
    assert.match(src, /requestCounterRef/, label);
    assert.match(src, /isMountedRef/, label);
    assert.match(src, new RegExp(loaderName), label);
  }

  // 5. Preserved Step 13B .table-link & Step 14A shared modal / overview / capitalize rules
  assert.match(commentsSrc, /className="table-link"/);
  assert.match(
    componentsCss,
    /\.modal-panel\s*\{[^}]*max-height:\s*calc\(100dvh - 2rem\);/s
  );
  assert.match(pagesCss, /\.admin-overview-grid\s*\{/);
  assert.match(pagesCss, /\.badge--capitalize\s*\{\s*text-transform:\s*capitalize;\s*\}/);

  console.log("ALL FRONTEND STEP 14B ADMIN USERS & BLOGS TABLE TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND STEP 14B TEST FAILED:", err);
  process.exit(1);
});
