import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { build } from "esbuild";
import * as formatters from "../src/utils/formatters.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function compileComponent(relPath, deps) {
  const result = await build({
    entryPoints: [path.resolve(__dirname, relPath)],
    bundle: false,
    write: false,
    format: "cjs",
    jsx: "transform",
    jsxFactory: "React.createElement",
    jsxFragment: "React.Fragment",
    platform: "node",
  });

  const mod = { exports: {} };
  const fakeRequire = (specifier) => {
    if (specifier in deps) return deps[specifier];
    throw new Error(`Unexpected require in ${relPath}: ${specifier}`);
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
  console.log("Running QA-2E Public UI Polish & Page Metadata Tests...");

  const componentsCss = readSrc("../src/styles/components.css");
  const blogsSrc = readSrc("../src/pages/public/BlogsPage.jsx");
  const registerSrc = readSrc("../src/pages/auth/RegisterPage.jsx");
  const appSrc = readSrc("../src/App.jsx");
  const detailsSrc = readSrc("../src/pages/public/BlogDetailsPage.jsx");
  const authorSrc = readSrc("../src/pages/public/AuthorProfilePage.jsx");

  // 1. Blogs search CSS hides native clear button & keeps 48px wrapper / 44px input
  assert.match(
    componentsCss,
    /\.search-bar-input::-webkit-search-cancel-button,\s*\.search-bar-input::-webkit-search-decoration\s*\{[^}]*-webkit-appearance:\s*none;[^}]*appearance:\s*none;/s
  );
  assert.match(componentsCss, /\.search-bar\s*\{[^}]*min-height:\s*48px;/s);
  assert.match(componentsCss, /\.search-bar-input\s*\{[^}]*min-height:\s*44px;/s);

  // SearchBar custom Clear button & Enter form submission + concise placeholder
  const Icon = await compileComponent("../src/components/common/Icon.jsx", {
    react: React,
  });
  const SearchBar = await compileComponent("../src/components/common/SearchBar.jsx", {
    react: React,
    "./Icon": Icon,
  });
  const searchHtml = renderToStaticMarkup(
    React.createElement(SearchBar, {
      value: "ai",
      onChange: () => {},
      onClear: () => {},
      placeholder: "Search blogs...",
      ariaLabel: "Search published blogs",
    })
  );
  assert.match(searchHtml, /type="search"/);
  assert.match(searchHtml, /placeholder="Search blogs\.\.\."/);
  assert.match(searchHtml, /class="search-clear-btn"[^>]*>Clear<\/button>/);
  assert.match(blogsSrc, /placeholder="Search blogs\.\.\."/);
  assert.match(blogsSrc, /<form\s+role="search"[\s\S]*onSubmit=\{handleSearchSubmit\}/);

  // 2. Register Terms notice: no invented dead legal routes, preserves required #reg-terms & htmlFor label
  assert.doesNotMatch(appSrc, /path=["']\/(terms|privacy|guidelines)["']/);
  assert.doesNotMatch(registerSrc, /to=["']\/(terms|privacy|guidelines)["']/);
  assert.match(registerSrc, /<label htmlFor="reg-terms" className="checkbox-label">/);
  assert.match(registerSrc, /<input[\s\S]*id="reg-terms"[\s\S]*required[\s\S]*aria-required="true"/);

  // 3. Dark Mode cover illustration contrast: scoped solely to :root[data-theme="dark"] .cover-illustration
  assert.match(
    componentsCss,
    /:root\[data-theme="dark"\]\s+\.cover-illustration\s*\{[^}]*filter:/s
  );
  assert.doesNotMatch(
    componentsCss,
    /:root\[data-theme="dark"\]\s+\.(blog-card-cover|article-cover|img)\s*\{/
  );
  assert.equal(formatters.isCoverIllustration("data:image/svg+xml,%3Csvg/%3E"), true);
  assert.equal(formatters.isCoverIllustration("/src/assets/covers/cover-ai.svg"), true);
  assert.equal(formatters.isCoverIllustration("https://cdn.example.com/photo.jpg"), false);

  const BlogCard = await compileComponent("../src/components/blog/BlogCard.jsx", {
    react: React,
    "react-router-dom": await import("react-router-dom"),
    "../../utils/formatters": formatters,
    "../common/Avatar": () => null,
    "../common/Icon": Icon,
  });

  const baseBlog = {
    id: "b1",
    slug: "sample-story",
    title: "Sample Story",
    excerpt: "Short excerpt for testing.",
    category: "AI",
    readTime: "3 min read",
    publishedAt: "2026-12-18T00:00:00.000Z",
    likes: 1,
    views: 10,
    author: { id: "a1", name: "Amit", avatar: "" },
  };
  const illustrationCardHtml = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(BlogCard, {
        blog: {
          ...baseBlog,
          coverImage: "/src/assets/covers/cover-architecture.svg",
          rawCoverImage: "",
        },
      })
    )
  );
  const photoCardHtml = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(BlogCard, {
        blog: {
          ...baseBlog,
          coverImage: "https://images.example.com/custom-photo.jpg",
          rawCoverImage: "https://images.example.com/custom-photo.jpg",
        },
      })
    )
  );
  assert.match(illustrationCardHtml, /class="blog-card-cover cover-illustration"/);
  assert.match(photoCardHtml, /class="blog-card-cover"/);
  assert.doesNotMatch(photoCardHtml, /cover-illustration/);

  // 4. Dynamic document titles & safe fallbacks
  assert.equal(
    formatters.getArticleDocumentTitle({
      title: "The Future of Artificial Intelligence",
      isLoading: false,
      notFound: false,
      loadError: "",
      isMatching: true,
    }),
    "The Future of Artificial Intelligence | BlogSphere"
  );
  assert.equal(
    formatters.getArticleDocumentTitle({
      title: "Stale Title",
      isLoading: true,
      isMatching: false,
    }),
    "Article | BlogSphere"
  );
  assert.equal(
    formatters.getArticleDocumentTitle({ notFound: true }),
    "Article Not Found | BlogSphere"
  );
  assert.equal(
    formatters.getArticleDocumentTitle({ loadError: "Network error" }),
    "Article | BlogSphere"
  );

  assert.equal(
    formatters.getAuthorDocumentTitle({
      name: "Amit",
      isLoading: false,
      notFound: false,
      errorMessage: "",
      isMatching: true,
    }),
    "Amit | BlogSphere"
  );
  assert.equal(
    formatters.getAuthorDocumentTitle({
      name: "Stale Author",
      isLoading: true,
      isMatching: false,
    }),
    "Author Profile | BlogSphere"
  );
  assert.equal(
    formatters.getAuthorDocumentTitle({ notFound: true }),
    "Author Not Found | BlogSphere"
  );
  assert.equal(
    formatters.getAuthorDocumentTitle({ errorMessage: "Server error" }),
    "Author Profile | BlogSphere"
  );

  assert.match(detailsSrc, /getArticleDocumentTitle\(/);
  assert.match(detailsSrc, /document\.title = "Article \| BlogSphere"/);
  assert.match(authorSrc, /getAuthorDocumentTitle\(/);
  assert.match(authorSrc, /document\.title = "Author Profile \| BlogSphere"/);

  console.log("All QA-2E Public UI Polish & Page Metadata tests PASSED.");
}

runTests().catch((error) => {
  console.error(error);
  process.exit(1);
});
