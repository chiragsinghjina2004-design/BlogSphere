import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { build } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function loadRouteErrorBoundary() {
  const result = await build({
    entryPoints: [
      path.resolve(__dirname, "../src/components/common/RouteErrorBoundary.jsx"),
    ],
    bundle: false,
    write: false,
    format: "cjs",
    jsx: "transform",
    jsxFactory: "React.createElement",
    jsxFragment: "React.Fragment",
    platform: "node",
  });

  const mod = { exports: {} };
  const fakeIcon = () => React.createElement("span", { "aria-hidden": "true" });
  const fakeRequire = (specifier) => {
    if (specifier === "react") return React;
    if (specifier === "./Icon") return fakeIcon;
    throw new Error(`Unexpected require: ${specifier}`);
  };

  new Function("React", "module", "exports", "require", result.outputFiles[0].text)(
    React,
    mod,
    mod.exports,
    fakeRequire
  );
  return mod.exports.default;
}

async function runTests() {
  console.log("Running Frontend Step 10 Route Code Splitting & Loading Performance Tests...");

  // 1. Synchronous home & layout imports; lazy-loaded secondary pages
  const appSrc = readSrc("../src/App.jsx");
  assert.match(appSrc, /import HomePage from "\.\/pages\/public\/HomePage";/);
  assert.match(appSrc, /import MainLayout from "\.\/layouts\/MainLayout";/);
  assert.match(appSrc, /import DashboardLayout from "\.\/layouts\/DashboardLayout";/);
  assert.match(appSrc, /import AdminLayout from "\.\/layouts\/AdminLayout";/);

  const lazyPages = [
    "AboutPage",
    "AuthorProfilePage",
    "BlogDetailsPage",
    "BlogsPage",
    "ContactPage",
    "NotFoundPage",
    "ForgotPasswordPage",
    "LoginPage",
    "RegisterPage",
    "ResetPasswordPage",
    "BookmarksPage",
    "CreateBlogPage",
    "DashboardPage",
    "EditBlogPage",
    "MyBlogsPage",
    "ProfilePage",
    "AdminDashboardPage",
    "ManageBlogsPage",
    "ManageCategoriesPage",
    "ManageCommentsPage",
    "ManageContactsPage",
    "ManageUsersPage",
  ];
  for (const page of lazyPages) {
    assert.match(
      appSrc,
      new RegExp(`const ${page} = lazy\\(\\(\\) => import\\(`),
      `${page} must be lazy-loaded in App.jsx`
    );
  }

  // 2. Route Suspense fallbacks and chunk error boundary wiring
  assert.match(appSrc, /<RouteErrorBoundary resetKey=\{resetKey\}>/);
  assert.match(appSrc, /<Suspense fallback=\{fallback\}>/);
  assert.match(appSrc, /ArticleSkeleton/);
  assert.match(appSrc, /AuthorProfileSkeleton/);
  assert.match(appSrc, /BlogGridSkeleton/);
  assert.match(appSrc, /FormPanelSkeleton/);
  assert.match(appSrc, /TableSkeleton/);
  assert.match(appSrc, /StatGridSkeleton/);
  assert.match(appSrc, /ActivityListSkeleton/);

  // 3. SEO additions removed cleanly
  assert.equal(
    fs.existsSync(path.resolve(__dirname, "../src/utils/seo.js")),
    false,
    "seo.js should not exist when SEO is out of scope"
  );
  const indexHtml = readSrc("../index.html");
  assert.doesNotMatch(indexHtml, /meta\s+name="description"/);
  assert.doesNotMatch(indexHtml, /meta\s+name="robots"/);
  assert.doesNotMatch(appSrc, /utils\/seo/);
  assert.doesNotMatch(readSrc("../src/pages/public/BlogDetailsPage.jsx"), /utils\/seo/);
  assert.doesNotMatch(readSrc("../src/pages/public/AuthorProfilePage.jsx"), /utils\/seo/);

  // 4. RouteErrorBoundary recovery UI renders safely and resets on route change
  const RouteErrorBoundary = await loadRouteErrorBoundary();
  assert.deepEqual(RouteErrorBoundary.getDerivedStateFromError(), { hasError: true });

  const okMarkup = renderToStaticMarkup(
    React.createElement(
      RouteErrorBoundary,
      { resetKey: "/blogs" },
      React.createElement("p", null, "Healthy content")
    )
  );
  assert.match(okMarkup, /Healthy content/);

  const boundary = new RouteErrorBoundary({
    resetKey: "/blogs",
    children: React.createElement("p", null, "Healthy content"),
  });
  boundary.state = { hasError: true };
  const errMarkup = renderToStaticMarkup(boundary.render());
  assert.match(errMarkup, /role="alert"/);
  assert.match(errMarkup, /Unable to display this page/);
  assert.match(errMarkup, /Reload Page/);
  assert.match(errMarkup, /href="\/"/);

  let resetUpdateArg = null;
  boundary.setState = (next) => {
    resetUpdateArg = next;
  };
  boundary.componentDidUpdate({ resetKey: "/about" });
  assert.deepEqual(resetUpdateArg, { hasError: false });

  console.log("ALL FRONTEND STEP 10 CODE SPLITTING TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND STEP 10 CODE SPLITTING TEST FAILED:", err);
  process.exit(1);
});
