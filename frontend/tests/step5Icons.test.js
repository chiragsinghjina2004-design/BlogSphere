import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function runTests() {
  console.log("Running Frontend Step 5B Unified SVG Icon System Tests...");

  // 1. Icon.jsx implementation & accessibility attributes
  const iconSrc = readSrc("../src/components/common/Icon.jsx");
  assert.match(iconSrc, /export const AVAILABLE_ICON_NAMES = Object\.keys\(ICON_PATHS\);/);
  assert.match(iconSrc, /viewBox="0 0 24 24"/);
  assert.match(iconSrc, /stroke="currentColor"/);
  assert.match(iconSrc, /aria-hidden="true"/);
  assert.match(iconSrc, /focusable="false"/);
  assert.match(iconSrc, /const FALLBACK_ICON = <circle cx="12" cy="12" r="8" \/>;/);
  assert.match(iconSrc, /data-icon-fallback=\{isFallback \? "true" : undefined\}/);

  const requiredIcons = [
    "menu",
    "close",
    "search",
    "sun",
    "moon",
    "home",
    "grid",
    "pen",
    "fileText",
    "bookmark",
    "user",
    "users",
    "tag",
    "messageSquare",
    "mail",
    "shield",
    "logout",
    "compass",
    "heart",
    "eye",
    "share",
    "alertTriangle",
    "checkCircle",
    "info",
    "image",
  ];
  for (const name of requiredIcons) {
    assert.match(
      iconSrc,
      new RegExp(`\\b${name}:\\s*`),
      `Icon.jsx must define icon "${name}"`
    );
  }

  // 2. Zero external icon package dependencies
  const pkgJson = JSON.parse(readSrc("../package.json"));
  const allDeps = {
    ...(pkgJson.dependencies || {}),
    ...(pkgJson.devDependencies || {}),
  };
  for (const pkg of [
    "lucide-react",
    "react-icons",
    "@heroicons/react",
    "feather-icons",
    "@fortawesome/react-fontawesome",
  ]) {
    assert.equal(allDeps[pkg], undefined, `Unexpected icon package: ${pkg}`);
  }

  // 3. Inline SVGs eliminated from components/layouts (except Icon.jsx and EmptyState fallback branch)
  const consolidatedFiles = [
    "../src/components/blog/BlogCard.jsx",
    "../src/components/blog/FeaturedBlogCard.jsx",
    "../src/components/common/ThemeToggle.jsx",
    "../src/components/common/SearchBar.jsx",
    "../src/components/common/Navbar.jsx",
    "../src/layouts/DashboardLayout.jsx",
    "../src/layouts/AdminLayout.jsx",
    "../src/components/dashboard/Sidebar.jsx",
    "../src/pages/public/BlogDetailsPage.jsx",
  ];
  for (const filePath of consolidatedFiles) {
    const content = readSrc(filePath);
    assert.doesNotMatch(
      content,
      /<svg/,
      `${filePath} should use <Icon /> instead of inline <svg>`
    );
    assert.match(
      content,
      /<Icon\b/,
      `${filePath} must render <Icon />`
    );
  }

  // 4. EmptyState preserves default SVG fallback and supports string icon names via <Icon />
  const emptySrc = readSrc("../src/components/common/EmptyState.jsx");
  assert.match(emptySrc, /typeof icon === "string" \?/);
  assert.match(emptySrc, /<Icon name=\{icon\}/);
  assert.match(emptySrc, /<svg/);

  // 5. Preserved accessibility labels and interaction contracts
  const themeSrc = readSrc("../src/components/common/ThemeToggle.jsx");
  assert.match(themeSrc, /data-theme-icon=\{isDark \? "moon" : "sun"\}/);
  assert.match(themeSrc, /aria-pressed=\{isDark\}/);
  assert.match(themeSrc, /aria-label=/);

  const navbarSrc = readSrc("../src/components/common/Navbar.jsx");
  assert.match(navbarSrc, /aria-label="Toggle navigation menu"/);
  assert.match(navbarSrc, /<Icon\s+name=\{mobileOpen \? "close" : "menu"\}/);

  const blogCardSrc = readSrc("../src/components/blog/BlogCard.jsx");
  assert.match(blogCardSrc, /<Icon name="heart"/);
  assert.match(blogCardSrc, /<Icon name="eye"/);
  assert.match(blogCardSrc, /<Icon name="image"/);

  const detailsSrc = readSrc("../src/pages/public/BlogDetailsPage.jsx");
  assert.match(detailsSrc, /aria-pressed=\{liked\}/);
  assert.match(detailsSrc, /filled=\{liked\}/);
  assert.match(detailsSrc, /aria-pressed=\{bookmarked\}/);
  assert.match(detailsSrc, /filled=\{bookmarked\}/);
  assert.match(detailsSrc, /<Icon name="share"/);
  assert.match(detailsSrc, /<Icon name="image"/);

  // 6. Sidebar, Dashboard & Admin stats & notice banners include unified <Icon />
  const dashLayoutSrc = readSrc("../src/layouts/DashboardLayout.jsx");
  const adminLayoutSrc = readSrc("../src/layouts/AdminLayout.jsx");
  const sidebarSrc = readSrc("../src/components/dashboard/Sidebar.jsx");
  const dashPageSrc = readSrc("../src/pages/dashboard/DashboardPage.jsx");
  const adminDashSrc = readSrc("../src/pages/admin/AdminDashboardPage.jsx");

  assert.match(dashLayoutSrc, /icon:\s*"grid"/);
  assert.match(adminLayoutSrc, /icon:\s*"shield"/);
  assert.match(sidebarSrc, /item\.icon && <Icon name=\{item\.icon\}/);
  assert.match(sidebarSrc, /<Icon name="logout"/);
  assert.match(dashPageSrc, /className="stat-card-header"/);
  assert.match(dashPageSrc, /className="stat-icon"/);
  assert.match(adminDashSrc, /className="stat-card-header"/);
  assert.match(adminDashSrc, /className="stat-icon"/);

  for (const pagePath of [
    "../src/pages/public/HomePage.jsx",
    "../src/pages/public/BlogsPage.jsx",
    "../src/pages/public/AuthorProfilePage.jsx",
    "../src/pages/public/ContactPage.jsx",
    "../src/pages/auth/LoginPage.jsx",
    "../src/pages/auth/RegisterPage.jsx",
    "../src/pages/auth/ForgotPasswordPage.jsx",
    "../src/pages/auth/ResetPasswordPage.jsx",
    "../src/pages/dashboard/DashboardPage.jsx",
    "../src/pages/dashboard/MyBlogsPage.jsx",
    "../src/pages/dashboard/BookmarksPage.jsx",
    "../src/pages/dashboard/ProfilePage.jsx",
    "../src/pages/admin/AdminDashboardPage.jsx",
    "../src/pages/admin/ManageUsersPage.jsx",
    "../src/pages/admin/ManageBlogsPage.jsx",
    "../src/pages/admin/ManageCategoriesPage.jsx",
    "../src/pages/admin/ManageCommentsPage.jsx",
    "../src/pages/admin/ManageContactsPage.jsx",
  ]) {
    const pageContent = readSrc(pagePath);
    assert.match(
      pageContent,
      /notice-banner-text/,
      `${pagePath} notice banners should wrap message + icon in .notice-banner-text`
    );
    assert.match(
      pageContent,
      /<Icon\b/,
      `${pagePath} should render <Icon /> inside notice banners`
    );
  }

  // 7. CSS styles for icons, card stats, notice text, and stat headers
  const globalCss = readSrc("../src/styles/global.css");
  const componentsCss = readSrc("../src/styles/components.css");
  const pagesCss = readSrc("../src/styles/pages.css");
  assert.match(globalCss, /\.ui-icon\s*\{/);
  assert.match(globalCss, /\.notice-banner-text\s*\{/);
  assert.match(componentsCss, /\.blog-card-stat\s*\{/);
  assert.match(pagesCss, /\.stat-card-header\s*\{/);
  assert.match(pagesCss, /\.stat-icon\s*\{/);

  console.log("ALL FRONTEND STEP 5B UNIFIED SVG ICON TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND STEP 5B ICON TEST FAILED:", err);
  process.exit(1);
});
