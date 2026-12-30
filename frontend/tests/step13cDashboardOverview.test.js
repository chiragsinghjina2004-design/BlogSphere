import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function runTests() {
  console.log("Running Frontend Step 13C-1 Dashboard Overview & Bookmarks Tests...");

  const pagesCss = readSrc("../src/styles/pages.css");
  const dashSrc = readSrc("../src/pages/dashboard/DashboardPage.jsx");
  const bookmarksSrc = readSrc("../src/pages/dashboard/BookmarksPage.jsx");
  const adminDashSrc = readSrc("../src/pages/admin/AdminDashboardPage.jsx");

  // 1. Scoped 5-card Dashboard stats grid (AdminDashboardPage untouched)
  assert.match(dashSrc, /className=\{`stats-grid stats-grid--5/);
  assert.match(adminDashSrc, /className="stats-grid"/);
  assert.doesNotMatch(adminDashSrc, /stats-grid--5/);

  assert.match(
    pagesCss,
    /\.stats-grid--5\s*\{[^}]*grid-template-columns:\s*repeat\(5,\s*minmax\(0,\s*1fr\)\);/s
  );
  assert.match(
    pagesCss,
    /@media\s*\(max-width:\s*1180px\)[\s\S]*?\.stats-grid--5\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/s
  );
  assert.match(
    pagesCss,
    /@media\s*\(max-width:\s*1180px\)[\s\S]*?\.stats-grid--5\s+\.stat-card:last-child\s*\{\s*grid-column:\s*1\s*\/\s*-1;\s*\}/s
  );
  assert.match(
    pagesCss,
    /@media\s*\(max-width:\s*680px\)[\s\S]*?\.stats-grid--5[\s\S]*?grid-template-columns:\s*1fr;/s
  );

  // 2. Extracted .panel-header & .panel-header-group while preserving Dashboard tab ARIA & skeletons
  assert.match(pagesCss, /\.panel-header\s*\{/);
  assert.match(pagesCss, /\.panel-header-group\s*\{/);
  assert.match(dashSrc, /<div className="panel-header">/);
  assert.match(dashSrc, /<div className="panel-header-group">/);
  assert.match(dashSrc, /role="tablist"/);
  assert.match(dashSrc, /onKeyDown=\{handleTabKeyDown\}/);
  assert.match(dashSrc, /id="dashboard-tab-published"/);
  assert.match(dashSrc, /id="dashboard-tab-drafts"/);
  assert.match(dashSrc, /aria-controls="dashboard-stories-panel"/);
  assert.match(dashSrc, /<StatGridSkeleton count=\{5\} \/>/);
  assert.match(dashSrc, /<ActivityListSkeleton rows=\{4\} \/>/);

  // 3. Bookmarks layout class & preserved Step 9A pending locks / Button loading
  assert.match(pagesCss, /\.bookmark-card-item\s*\{/);
  assert.match(pagesCss, /\.bookmark-remove-btn\s*\{[^}]*color:\s*var\(--color-danger\);/s);
  assert.match(bookmarksSrc, /className="bookmark-card-item"/);
  assert.match(bookmarksSrc, /className="bookmark-remove-btn"/);
  assert.match(bookmarksSrc, /usePendingRecordLocks/);
  assert.match(bookmarksSrc, /isPending\("remove",\s*blog\.id\)/);
  assert.match(bookmarksSrc, /loadingText="Removing\.\.\."/);
  assert.doesNotMatch(bookmarksSrc, /style=\{\{\s*display:\s*"flex",\s*flexDirection:\s*"column"/);

  console.log("ALL FRONTEND STEP 13C-1 DASHBOARD OVERVIEW & BOOKMARKS TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND STEP 13C-1 TEST FAILED:", err);
  process.exit(1);
});
