import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { build } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function loadFeaturedBlogCard() {
  const rr = await import("react-router-dom");
  const result = await build({
    entryPoints: [
      path.resolve(__dirname, "../src/components/blog/FeaturedBlogCard.jsx"),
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
  const fakeAvatar = ({ name }) => React.createElement("span", null, name);
  const fakeButton = ({ children, to }) =>
    React.createElement("a", { href: to || "#" }, children);
  const fakeIcon = () => React.createElement("span", { "aria-hidden": "true" });

  const fakeRequire = (specifier) => {
    if (specifier === "react") return React;
    if (specifier === "react-router-dom") return rr;
    if (specifier === "../../utils/formatters") {
      return { formatDate: () => "Dec 20, 2026" };
    }
    if (specifier === "../common/Avatar") return fakeAvatar;
    if (specifier === "../common/Button") return fakeButton;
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
  console.log("Running Frontend Step 12B Homepage Hero & Featured Spotlight Tests...");

  const homeSrc = readSrc("../src/pages/public/HomePage.jsx");
  const variablesCss = readSrc("../src/styles/variables.css");
  const pagesCss = readSrc("../src/styles/pages.css");

  // 1. Existing hero copy & absence of eyebrow badge preserved
  assert.match(homeSrc, /Your Voice\. Your Stories\. Your World\./);
  assert.match(
    homeSrc,
    /A space to share ideas, explore perspectives, and discover stories\s+that inspire\./
  );
  assert.doesNotMatch(homeSrc, /Editorial Publishing Platform/);
  assert.doesNotMatch(homeSrc, /dangerouslySetInnerHTML/);

  // 2. Hero Search primary vs Explore/Write secondary hierarchy
  assert.match(
    homeSrc,
    /className="hero-search-form"[\s\S]*?<Button type="submit" variant="primary" size="md">\s*Search\s*<\/Button>/
  );
  assert.match(
    homeSrc,
    /<Button variant="secondary" size="md" to="\/blogs">\s*Explore Blogs\s*<\/Button>/
  );
  assert.match(
    homeSrc,
    /variant="ghost"[\s\S]*?to="\/dashboard\/blogs\/create"[\s\S]*?className="hero-secondary-link"/
  );

  // 3. Featured editorial spotlight replaces .auth-form and splits lead vs secondary
  assert.doesNotMatch(homeSrc, /className="auth-form"/);
  assert.match(homeSrc, /className="featured-editorial-grid"/);
  assert.match(homeSrc, /blog=\{featuredBlogs\[0\]\}[\s\S]*?variant="lead"/);
  assert.match(homeSrc, /featuredBlogs\.slice\(1\)\.map/);
  assert.match(homeSrc, /variant="secondary"/);

  // 4. Discovery band, bottom CTA responsive class, and preserved skeletons
  assert.match(homeSrc, /className="home-section home-section--band"/);
  assert.match(homeSrc, /className="cta-actions-group"/);
  assert.doesNotMatch(homeSrc, /justifyContent:\s*"flex-end"/);
  assert.match(homeSrc, /FeaturedBlogSkeleton/);
  assert.match(homeSrc, /TrendingGridSkeleton/);
  assert.match(homeSrc, /BlogGridSkeleton/);
  assert.match(homeSrc, /AuthorGridSkeleton/);
  assert.match(homeSrc, /SkeletonAnnouncement/);

  // 5. Light & Dark design tokens defined in both :root and :root[data-theme="dark"]
  for (const token of [
    "--color-hero-bg:",
    "--color-band-surface:",
    "--color-band-border:",
    "--shadow-editorial:",
  ]) {
    const matches = variablesCss.match(new RegExp(token, "g")) || [];
    assert.equal(
      matches.length,
      2,
      `${token} must be defined in both Light and Dark themes`
    );
  }

  // 6. Responsive breakpoints & reduced-motion guard in pages.css
  assert.match(pagesCss, /\.featured-editorial-grid\s+\.featured-card--lead/);
  assert.match(pagesCss, /\.featured-secondary-grid/);
  assert.match(pagesCss, /@media\s*\(max-width:\s*960px\)/);
  assert.match(pagesCss, /@media\s*\(max-width:\s*768px\)/);
  assert.match(pagesCss, /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*?transform:\s*none\s*!important;/);

  // 7. FeaturedBlogCard SSR renders lead vs secondary classes and keeps accessibility
  const FeaturedBlogCard = await loadFeaturedBlogCard();
  const sampleBlog = {
    id: "blog-1",
    slug: "sample-story",
    title: "Editorial Lead Story",
    excerpt: "Thoughtful perspective on modern publishing.",
    category: "Engineering",
    readTime: "4 min read",
    publishedAt: "2026-12-20T00:00:00.000Z",
    coverImage: "",
    author: { id: "auth-1", name: "Chirag", avatar: "" },
  };

  const leadHtml = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(FeaturedBlogCard, { blog: sampleBlog })
    )
  );
  assert.match(leadHtml, /class="featured-card featured-card--lead"/);
  assert.match(leadHtml, /tabindex="-1"/i);
  assert.match(leadHtml, /aria-hidden="true"/);

  const secondaryHtml = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(FeaturedBlogCard, {
        blog: sampleBlog,
        variant: "secondary",
      })
    )
  );
  assert.match(secondaryHtml, /class="featured-card featured-card--secondary"/);

  console.log("ALL FRONTEND STEP 12B HOMEPAGE HERO & SPOTLIGHT TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND STEP 12B TEST FAILED:", err);
  process.exit(1);
});
