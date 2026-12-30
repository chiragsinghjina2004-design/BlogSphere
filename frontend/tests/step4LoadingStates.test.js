import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function runTests() {
  console.log("Running Frontend Step 4 Loading States & Skeleton Tests...");

  // 1. Skeleton system tokens, CSS, and reduced-motion static fallback
  const variablesCss = readSrc("../src/styles/variables.css");
  const globalCss = readSrc("../src/styles/global.css");
  const componentsCss = readSrc("../src/styles/components.css");
  const skeletonSrc = readSrc("../src/components/common/Skeleton.jsx");

  assert.match(variablesCss, /--color-skeleton-base:/);
  assert.match(variablesCss, /--color-skeleton-highlight:/);
  assert.match(componentsCss, /\.skeleton-block\s*\{[\s\S]*@keyframes skeleton-shimmer/);
  assert.match(componentsCss, /\.is-refreshing\s*\{/);
  assert.match(componentsCss, /\.cover-fallback\s*\{/);
  assert.match(
    globalCss,
    /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*\.skeleton-block\s*\{[\s\S]*animation:\s*none;/
  );

  for (const symbol of [
    "SkeletonBlock",
    "SkeletonAnnouncement",
    "BlogCardSkeleton",
    "BlogGridSkeleton",
    "FeaturedBlogSkeleton",
    "TrendingGridSkeleton",
    "AuthorGridSkeleton",
    "ArticleSkeleton",
    "AuthorProfileSkeleton",
    "StatGridSkeleton",
    "ActivityListSkeleton",
    "TableSkeleton",
    "FormPanelSkeleton",
  ]) {
    assert.match(skeletonSrc, new RegExp(`export function ${symbol}\\b`));
  }
  assert.match(skeletonSrc, /aria-hidden="true"/);
  assert.match(skeletonSrc, /role="status" aria-live="polite"/);

  // 2. Cover image safe onError fallback without infinite src mutation loops
  for (const rel of [
    "../src/components/blog/BlogCard.jsx",
    "../src/components/blog/FeaturedBlogCard.jsx",
    "../src/pages/public/BlogDetailsPage.jsx",
  ]) {
    const src = readSrc(rel);
    assert.match(src, /const \[coverFailed, setCoverFailed\] = useState\(false\)/, `${rel} needs coverFailed state`);
    assert.match(src, /setCoverFailed\(false\)/, `${rel} must reset coverFailed on coverImage change`);
    assert.match(src, /onError=\{\(\) => setCoverFailed\(true\)\}/, `${rel} must handle image onError safely`);
    assert.match(src, /cover-fallback/, `${rel} must render cover-fallback container`);
  }

  // 3. Initial skeleton vs preserve-existing-data refresh + error/empty separation
  const blogsPageSrc = readSrc("../src/pages/public/BlogsPage.jsx");
  assert.match(blogsPageSrc, /hasLoadedOnce/);
  assert.match(blogsPageSrc, /isLoading && blogs\.length === 0 \? \(\s*<BlogGridSkeleton/);
  assert.match(blogsPageSrc, /isLoading && blogs\.length > 0 \? "is-refreshing" : undefined/);
  assert.match(blogsPageSrc, /apiError && blogs\.length === 0 \? null :/);
  assert.match(blogsPageSrc, /aria-busy=\{isLoading \? "true" : undefined\}/);

  const homePageSrc = readSrc("../src/pages/public/HomePage.jsx");
  assert.match(homePageSrc, /const showInitialSkeleton = isLoading && !hasLoadedOnce/);
  assert.match(homePageSrc, /const isRefreshing = isLoading && hasLoadedOnce/);
  assert.match(homePageSrc, /if \(!isLoading && errorMessage && !hasAnyContent\)/);
  assert.match(homePageSrc, /aria-busy=\{isLoading \? "true" : undefined\}/);

  assert.match(readSrc("../src/pages/public/BlogDetailsPage.jsx"), /if \(isLoading && !blog\)[\s\S]*<ArticleSkeleton/);
  assert.match(readSrc("../src/pages/public/AuthorProfilePage.jsx"), /if \(isLoading && !author\)[\s\S]*<AuthorProfileSkeleton/);

  // 4. Dashboard & Admin pages preserve header/data and avoid misleading empty states on error
  const dashSrc = readSrc("../src/pages/dashboard/DashboardPage.jsx");
  assert.match(dashSrc, /const showInitialSkeleton = isLoading && !hasLoadedOnce/);
  assert.match(dashSrc, /<StatGridSkeleton count=\{5\}/);
  assert.match(dashSrc, /aria-busy=\{isLoading \? "true" : undefined\}/);

  assert.match(readSrc("../src/pages/dashboard/ProfilePage.jsx"), /if \(isLoading && !loadedUser\)[\s\S]*<FormPanelSkeleton/);
  assert.match(readSrc("../src/pages/dashboard/EditBlogPage.jsx"), /if \(isLoading && !initialValues\)[\s\S]*<FormPanelSkeleton/);
  assert.match(readSrc("../src/pages/admin/AdminDashboardPage.jsx"), /if \(isLoading && !dashboard\)[\s\S]*<StatGridSkeleton/);

  for (const [rel, errVar, listVar] of [
    ["../src/pages/dashboard/MyBlogsPage.jsx", "errorMessage", "blogs"],
    ["../src/pages/dashboard/BookmarksPage.jsx", "errorMessage", "savedBlogs"],
    ["../src/pages/admin/ManageUsersPage.jsx", "errorMessage", "users"],
    ["../src/pages/admin/ManageBlogsPage.jsx", "errorMessage", "blogs"],
    ["../src/pages/admin/ManageCategoriesPage.jsx", "errorMessage", "categories"],
    ["../src/pages/admin/ManageCommentsPage.jsx", "errorMessage", "comments"],
    ["../src/pages/admin/ManageContactsPage.jsx", "errorMessage", "messages"],
  ]) {
    const src = readSrc(rel);
    assert.match(
      src,
      new RegExp(`isLoading && ${listVar}\\.length === 0 \\?`),
      `${rel} must show initial skeleton only when ${listVar} is empty`
    );
    assert.match(
      src,
      new RegExp(`${errVar} && ${listVar}\\.length === 0 \\? null :`),
      `${rel} must suppress empty state when ${errVar} is present`
    );
    assert.match(src, /aria-busy=\{isLoading \? "true" : undefined\}/, `${rel} must set aria-busy while loading`);
  }

  console.log("ALL FRONTEND STEP 4 LOADING STATES & SKELETON TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND STEP 4 LOADING STATES TEST FAILED:", err);
  process.exit(1);
});
