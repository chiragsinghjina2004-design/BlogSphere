import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { focusFirstInvalidField } from "../src/utils/a11y.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function runTests() {
  console.log("Running Frontend Step 3 Accessibility Tests...");

  // 1. Mobile navigation drawer: inert when closed, Escape + focus restoration
  const navbarSrc = readSrc("../src/components/common/Navbar.jsx");
  assert.match(navbarSrc, /drawerRef\.current\.inert = !mobileOpen/);
  assert.match(navbarSrc, /aria-controls="mobile-navigation-drawer"/);
  assert.match(navbarSrc, /<nav[\s\S]*id="mobile-navigation-drawer"[\s\S]*aria-hidden=\{!mobileOpen\}/);
  assert.match(navbarSrc, /event\.key === "Escape"[\s\S]*toggleBtnRef\.current\?\.focus\(\)/);

  // 2. Dashboard & Admin sidebars: mobile-only inert + focus close button on open + Escape restore without desktop trap
  const sidebarSrc = readSrc("../src/components/dashboard/Sidebar.jsx");
  const dashLayoutSrc = readSrc("../src/layouts/DashboardLayout.jsx");
  const adminLayoutSrc = readSrc("../src/layouts/AdminLayout.jsx");
  assert.match(sidebarSrc, /isMobileViewport && !isOpen/);
  assert.match(sidebarSrc, /sidebarRef\.current\.inert = shouldBeInert/);
  assert.match(sidebarSrc, /closeBtnRef\.current\?\.focus\(\)/);
  assert.match(sidebarSrc, /event\.key === "Escape"[\s\S]*openerRef\?\.current\?\.focus\(\)/);
  assert.doesNotMatch(sidebarSrc, /event\.key === "Tab"/, "Sidebar must not trap Tab focus");
  assert.match(dashLayoutSrc, /id="dashboard-sidebar"[\s\S]*openerRef=\{menuToggleRef\}/);
  assert.match(dashLayoutSrc, /aria-expanded=\{sidebarOpen\}[\s\S]*aria-controls="dashboard-sidebar"/);
  assert.match(adminLayoutSrc, /id="admin-sidebar"[\s\S]*openerRef=\{menuToggleRef\}/);
  assert.match(adminLayoutSrc, /aria-expanded=\{sidebarOpen\}[\s\S]*aria-controls="admin-sidebar"/);

  // 3. Modal: portal outside #root, unique titleId, preserves/restores #root inert & aria-hidden
  const modalSrc = readSrc("../src/components/common/Modal.jsx");
  assert.match(modalSrc, /createPortal\(modalContent,\s*document\.body\)/);
  assert.match(modalSrc, /const titleId = useId\(\);/);
  assert.match(modalSrc, /const prevRootInert =/);
  assert.match(modalSrc, /const prevRootAriaHidden =/);
  assert.match(modalSrc, /rootEl\.inert = prevRootInert/);
  assert.match(modalSrc, /rootEl\.removeAttribute\("aria-hidden"\)/);
  assert.match(modalSrc, /rootEl\.setAttribute\("aria-hidden",\s*prevRootAriaHidden\)/);

  // 4. Dashboard tabs: ArrowLeft, ArrowRight, Home, End, roving tabIndex, tabpanel association
  const dashPageSrc = readSrc("../src/pages/dashboard/DashboardPage.jsx");
  assert.match(dashPageSrc, /event\.key === "ArrowRight"/);
  assert.match(dashPageSrc, /event\.key === "ArrowLeft"/);
  assert.match(dashPageSrc, /event\.key === "Home"/);
  assert.match(dashPageSrc, /event\.key === "End"/);
  assert.match(dashPageSrc, /tabIndex=\{activeTab === "Published" \? 0 : -1\}/);
  assert.match(dashPageSrc, /tabIndex=\{activeTab === "Drafts" \? 0 : -1\}/);
  assert.match(dashPageSrc, /aria-controls="dashboard-stories-panel"/);
  assert.match(dashPageSrc, /id="dashboard-stories-panel"[\s\S]*role="tabpanel"[\s\S]*aria-labelledby=/);

  // Filter groups converted from invalid role="tablist"
  for (const rel of [
    "../src/pages/dashboard/MyBlogsPage.jsx",
    "../src/pages/admin/ManageUsersPage.jsx",
    "../src/pages/admin/ManageBlogsPage.jsx",
    "../src/pages/admin/ManageCommentsPage.jsx",
    "../src/pages/admin/ManageContactsPage.jsx",
  ]) {
    const src = readSrc(rel);
    assert.match(src, /className="filter-tabs"[\s\S]*role="group"/, `${rel} filter bar must use role="group"`);
    assert.match(src, /aria-pressed=/, `${rel} filter buttons must use aria-pressed`);
  }

  // 5. Route accessibility: App.jsx skips initial load focus, updates title, focuses #main-content on route changes
  const appSrc = readSrc("../src/App.jsx");
  assert.match(appSrc, /prevPathnameRef\.current === pathname/);
  assert.match(appSrc, /document\.title =/);
  assert.match(appSrc, /document\.getElementById\("main-content"\)/);
  assert.match(appSrc, /focus\(\{\s*preventScroll:\s*true\s*\}\)/);
  assert.match(appSrc, /aria-live="polite"/);

  // 6. Card decorative links, EmptyState SVG icon, CommentCard label, BlogsPage live count
  assert.match(readSrc("../src/components/blog/BlogCard.jsx"), /tabIndex=\{-1\}[\s\S]*aria-hidden="true"/);
  assert.match(readSrc("../src/components/blog/FeaturedBlogCard.jsx"), /tabIndex=\{-1\}[\s\S]*aria-hidden="true"/);
  assert.match(readSrc("../src/components/blog/AuthorCard.jsx"), /tabIndex=\{-1\}[\s\S]*aria-hidden="true"/);
  const emptySrc = readSrc("../src/components/common/EmptyState.jsx");
  assert.doesNotMatch(emptySrc, /icon = "\?"/);
  assert.match(emptySrc, /<svg/);
  assert.match(readSrc("../src/components/blog/CommentCard.jsx"), /label="Edit comment"/);
  assert.match(readSrc("../src/pages/public/BlogsPage.jsx"), /className="blogs-results-meta" aria-live="polite"/);

  // 7. focusFirstInvalidField skips missing, disabled, and hidden fields
  const focusedIds = [];
  const originalDocument = globalThis.document;
  const originalWindow = globalThis.window;

  const mockElements = {
    disabledField: {
      disabled: true,
      hasAttribute: () => true,
      getAttribute: () => null,
      offsetParent: {},
      getClientRects: () => [{}],
      focus: () => focusedIds.push("disabledField"),
    },
    hiddenField: {
      disabled: false,
      hasAttribute: () => false,
      getAttribute: () => null,
      offsetParent: null,
      getClientRects: () => [],
      focus: () => focusedIds.push("hiddenField"),
    },
    validFirstField: {
      disabled: false,
      hasAttribute: () => false,
      getAttribute: () => null,
      offsetParent: {},
      getClientRects: () => [{ width: 200, height: 40 }],
      focus: () => focusedIds.push("validFirstField"),
    },
    secondField: {
      disabled: false,
      hasAttribute: () => false,
      getAttribute: () => null,
      offsetParent: {},
      getClientRects: () => [{ width: 200, height: 40 }],
      focus: () => focusedIds.push("secondField"),
    },
  };

  globalThis.document = {
    getElementById: (id) => mockElements[id] || null,
  };
  globalThis.window = {
    getComputedStyle: () => ({ display: "block", visibility: "visible" }),
    requestAnimationFrame: (cb) => {
      cb();
      return 1;
    },
  };

  focusFirstInvalidField([
    "missingField",
    "disabledField",
    "hiddenField",
    "validFirstField",
    "secondField",
  ]);
  assert.deepEqual(focusedIds, ["validFirstField"]);

  globalThis.document = originalDocument;
  globalThis.window = originalWindow;

  console.log("ALL FRONTEND STEP 3 ACCESSIBILITY TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND STEP 3 ACCESSIBILITY TEST FAILED:", err);
  process.exit(1);
});
