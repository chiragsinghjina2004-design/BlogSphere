import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function runTests() {
  console.log("Running Frontend Step 14A Admin Dashboard & Shared Modal Tests...");

  const componentsCss = readSrc("../src/styles/components.css");
  const pagesCss = readSrc("../src/styles/pages.css");
  const adminDashSrc = readSrc("../src/pages/admin/AdminDashboardPage.jsx");
  const modalSrc = readSrc("../src/components/common/Modal.jsx");
  const adminLayoutSrc = readSrc("../src/layouts/AdminLayout.jsx");

  // A. Shared modal viewport height, flex-column structure, scrolling & wrapping
  assert.match(
    componentsCss,
    /\.modal-panel\s*\{[^}]*max-height:\s*calc\(100vh - 2rem\);[^}]*max-height:\s*calc\(100dvh - 2rem\);[^}]*display:\s*flex;[^}]*flex-direction:\s*column;/s
  );
  assert.match(
    componentsCss,
    /\.modal-header\s*\{[^}]*flex-shrink:\s*0;/s
  );
  assert.match(
    componentsCss,
    /\.modal-title\s*\{[^}]*min-width:\s*0;[^}]*overflow-wrap:\s*anywhere;/s
  );
  assert.match(
    componentsCss,
    /\.modal-body\s*\{[^}]*flex:\s*1 1 auto;[^}]*min-height:\s*0;[^}]*overflow-y:\s*auto;[^}]*overflow-wrap:\s*anywhere;[^}]*word-break:\s*break-word;/s
  );
  assert.match(
    componentsCss,
    /\.modal-footer\s*\{[^}]*flex-wrap:\s*wrap;[^}]*flex-shrink:\s*0;/s
  );

  // B. Scoped Admin overview grid responsiveness, activity wrapping & panel-header reuse
  assert.match(
    pagesCss,
    /\.admin-overview-grid\s*\{[^}]*display:\s*grid;[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/s
  );
  assert.match(
    pagesCss,
    /\.admin-overview-grid\s*>\s*\*\s*\{\s*min-width:\s*0;\s*\}/s
  );
  assert.match(
    pagesCss,
    /\.admin-overview-grid\s+\.activity-time\s*\{[^}]*white-space:\s*normal;[^}]*overflow-wrap:\s*anywhere;/s
  );
  assert.match(
    pagesCss,
    /\.admin-activity-title\s*\{[^}]*font-weight:\s*600;[^}]*overflow-wrap:\s*anywhere;/s
  );
  assert.match(
    pagesCss,
    /@media\s*\(max-width:\s*960px\)[\s\S]*?\.admin-overview-grid\s*\{\s*grid-template-columns:\s*1fr;\s*\}/s
  );
  assert.match(
    pagesCss,
    /\.two-col-grid\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/s
  );

  assert.match(adminDashSrc, /className="admin-overview-grid"/);
  assert.match(adminDashSrc, /<div className="panel-header">/);
  assert.match(adminDashSrc, /className="admin-activity-title"/);
  assert.doesNotMatch(adminDashSrc, /className="two-col-grid"/);

  // C. Visual-only badge capitalization modifier in AdminDashboardPage
  assert.match(pagesCss, /\.badge--capitalize\s*\{\s*text-transform:\s*capitalize;\s*\}/);
  assert.match(adminDashSrc, /badge badge-neutral badge--capitalize/);
  assert.match(adminDashSrc, /badge badge--capitalize/);

  // D. Preservation of 4-card Admin grid, skeletons, accessibility & modal focus trap
  assert.match(adminDashSrc, /className="stats-grid"/);
  assert.doesNotMatch(adminDashSrc, /stats-grid--5/);
  assert.match(adminDashSrc, /<StatGridSkeleton count=\{4\} \/>/);
  assert.match(adminDashSrc, /<ActivityListSkeleton rows=\{4\} \/>/);
  assert.match(modalSrc, /disableCloseRef\.current/);
  assert.match(modalSrc, /getVisibleFocusableElements/);
  assert.match(adminLayoutSrc, /className="skip-link"/);

  console.log("ALL FRONTEND STEP 14A ADMIN DASHBOARD & MODAL TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND STEP 14A TEST FAILED:", err);
  process.exit(1);
});
