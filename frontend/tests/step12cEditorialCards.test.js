import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { build } from "esbuild";
import { formatCompactNumber, formatDate } from "../src/utils/formatters.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function loadBlogComponent(fileRel) {
  const rr = await import("react-router-dom");
  const result = await build({
    entryPoints: [path.resolve(__dirname, fileRel)],
    bundle: false,
    write: false,
    format: "cjs",
    jsx: "transform",
    jsxFactory: "React.createElement",
    jsxFragment: "React.Fragment",
    platform: "node",
  });

  const mod = { exports: {} };
  const fakeAvatar = ({ name }) => React.createElement("span", null, name);
  const fakeIcon = ({ name }) =>
    React.createElement("span", { "data-icon": name, "aria-hidden": "true" });

  const fakeRequire = (specifier) => {
    if (specifier === "react") return React;
    if (specifier === "react-router-dom") return rr;
    if (specifier === "../../utils/formatters") {
      return { formatCompactNumber, formatDate };
    }
    if (specifier === "../common/Avatar") return fakeAvatar;
    if (specifier === "../common/Icon") return fakeIcon;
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
  console.log("Running Frontend Step 12C Editorial Cards & Trending Tests...");

  // 1. BlogCard compact numbers & singular/plural screen-reader units
  const BlogCard = await loadBlogComponent("../src/components/blog/BlogCard.jsx");

  const singularHtml = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(BlogCard, {
        blog: {
          id: "b1",
          slug: "first-story",
          title: "First Story",
          excerpt: "Concise excerpt.",
          category: "Engineering",
          readTime: "3 min read",
          publishedAt: "2026-12-20T00:00:00.000Z",
          likes: 1,
          views: 1,
          coverImage: "",
          author: { id: "a1", name: "Chirag Singh Jina", avatar: "" },
        },
      })
    )
  );
  assert.match(singularHtml, /aria-label="Engagement summary"/);
  assert.match(singularHtml, /class="blog-card-stat"/);
  assert.match(singularHtml, /<span aria-hidden="true">1<\/span><span class="sr-only">1 like<\/span>/);
  assert.match(singularHtml, /<span aria-hidden="true">1<\/span><span class="sr-only">1 view<\/span>/);
  assert.match(singularHtml, /tabindex="-1"/i);
  assert.match(singularHtml, /aria-hidden="true"/);

  const compactHtml = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(BlogCard, {
        blog: {
          id: "b2",
          slug: "second-story",
          title: "Second Story",
          excerpt: "Another excerpt.",
          category: "Design",
          readTime: "6 min read",
          publishedAt: "2026-12-21T00:00:00.000Z",
          likes: 1200,
          views: 15400,
          coverImage: "",
          author: { id: "a2", name: "Amit", avatar: "" },
        },
      })
    )
  );
  assert.match(compactHtml, /<span aria-hidden="true">1\.2k<\/span><span class="sr-only">1,200 likes<\/span>/);
  assert.match(compactHtml, /<span aria-hidden="true">15\.4k<\/span><span class="sr-only">15,400 views<\/span>/);

  // 2. AuthorCard rendering, role pill, links & zero extra ARIA role attrs
  const AuthorCard = await loadBlogComponent("../src/components/blog/AuthorCard.jsx");

  const editorHtml = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(AuthorCard, {
        author: {
          id: "u1",
          name: "Chirag Singh Jina",
          role: "admin",
          bio: "Platform editor.",
          totalReads: 2500,
          avatar: "",
        },
      })
    )
  );
  assert.match(editorHtml, /class="author-card-role author-card-role--editor">Editor<\/p>/);
  assert.match(editorHtml, /href="\/author\/u1"[^>]*>View profile/);
  assert.match(editorHtml, /2\.5k views/);
  assert.doesNotMatch(editorHtml, /role="/);

  const writerHtml = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(AuthorCard, {
        author: {
          id: "u2",
          name: "Amit",
          role: "user",
          bio: "Contributor.",
          totalReads: 1,
          avatar: "",
        },
        articleCount: 2,
      })
    )
  );
  assert.match(writerHtml, /class="author-card-role">Author<\/p>/);
  assert.match(writerHtml, /2 articles/);
  assert.match(writerHtml, /1 view/);

  // 3. CSS & reduced-motion contracts
  const componentsCss = readSrc("../src/styles/components.css");
  const pagesCss = readSrc("../src/styles/pages.css");
  const globalCss = readSrc("../src/styles/global.css");
  const homeSrc = readSrc("../src/pages/public/HomePage.jsx");

  assert.match(
    componentsCss,
    /\.blog-card-title\s*\{[^}]*font-family:\s*var\(--font-serif\);[^}]*text-wrap:\s*balance;/s
  );
  assert.match(
    componentsCss,
    /\.featured-card-excerpt\s*\{[^}]*-webkit-line-clamp:\s*4;/s
  );
  assert.match(
    componentsCss,
    /\.author-card-bio\s*\{[^}]*-webkit-line-clamp:\s*3;/s
  );
  assert.match(componentsCss, /\.author-card-role--editor\s*\{/);
  assert.match(
    componentsCss,
    /\.author-card-header\s*>\s*div\s*\{[^}]*flex-direction:\s*column;/s
  );
  assert.match(
    componentsCss,
    /\.author-card-name\s*\{[^}]*display:\s*block;/s
  );
  assert.match(
    componentsCss,
    /\.author-card-footer a\s*\{[^}]*min-height:\s*44px;/s
  );

  assert.match(
    pagesCss,
    /\.trending-title\s*\{[^}]*font-family:\s*var\(--font-serif\);[^}]*text-wrap:\s*balance;/s
  );
  assert.match(pagesCss, /\.trending-item:hover\s*\{[^}]*transform:\s*translateY\(-2px\)/s);
  assert.match(
    globalCss,
    /\.trending-item:hover\s*\{\s*transform:\s*none\s*!important;/
  );

  // Preserve Step 12B homepage featured layout & avoid dangerouslySetInnerHTML
  assert.match(homeSrc, /className="featured-editorial-grid"/);
  assert.doesNotMatch(readSrc("../src/components/blog/BlogCard.jsx"), /dangerouslySetInnerHTML/);
  assert.doesNotMatch(readSrc("../src/components/blog/AuthorCard.jsx"), /dangerouslySetInnerHTML/);

  console.log("ALL FRONTEND STEP 12C EDITORIAL CARDS TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND STEP 12C TEST FAILED:", err);
  process.exit(1);
});
