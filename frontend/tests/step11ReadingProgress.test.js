import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { build } from "esbuild";
import {
  calculateReadingProgress,
  getNavbarHeightPx,
} from "../src/utils/readingProgress.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function loadReadingProgressBar() {
  const result = await build({
    entryPoints: [
      path.resolve(__dirname, "../src/components/blog/ReadingProgressBar.jsx"),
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
  const fakeRequire = (specifier) => {
    if (specifier === "react") return React;
    if (specifier === "../../utils/readingProgress") {
      return { calculateReadingProgress, getNavbarHeightPx };
    }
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
  console.log("Running Frontend Step 11 Article Reading Progress Tests...");

  // 1. Long article (header/cover 0..800, prose 800..3200, viewport 800, navbar 68)
  const longProse = (scrollY) =>
    calculateReadingProgress({
      proseTop: 800 - scrollY,
      proseBottom: 3200 - scrollY,
      proseHeight: 2400,
      scrollY,
      viewportHeight: 800,
      navbarHeight: 68,
    });

  assert.equal(longProse(0), 0);
  assert.equal(longProse(500), 0);
  assert.equal(longProse(732), 0);
  assert.equal(longProse(1149), 25);
  assert.equal(longProse(1566), 50);
  assert.equal(longProse(2400), 100);
  assert.equal(longProse(3500), 100);

  // 2. Short article below tall cover (prose 920..1320, viewport 800, navbar 68)
  const shortBelowCover = (scrollY) =>
    calculateReadingProgress({
      proseTop: 920 - scrollY,
      proseBottom: 1320 - scrollY,
      proseHeight: 400,
      scrollY,
      viewportHeight: 800,
      navbarHeight: 68,
    });

  assert.equal(shortBelowCover(0), 0);
  assert.equal(shortBelowCover(120), 0);
  assert.equal(shortBelowCover(320), 50);
  assert.equal(shortBelowCover(520), 100);
  assert.equal(shortBelowCover(900), 100);

  // 3. Short article partially visible at scrollY = 0 (prose 580..900, viewport 844)
  const shortPartial = (scrollY) =>
    calculateReadingProgress({
      proseTop: 580 - scrollY,
      proseBottom: 900 - scrollY,
      proseHeight: 320,
      scrollY,
      viewportHeight: 844,
      navbarHeight: 68,
    });

  assert.equal(shortPartial(0), 0);
  assert.equal(shortPartial(28), 50);
  assert.equal(shortPartial(56), 100);

  // 4. Ultra-short article completely above viewport bottom at scrollY = 0
  assert.equal(
    calculateReadingProgress({
      proseTop: 500,
      proseBottom: 640,
      proseHeight: 140,
      scrollY: 0,
      viewportHeight: 800,
      navbarHeight: 68,
    }),
    100
  );

  // 5. Invalid, NaN, Infinity, and zero-height inputs return 0 safely
  assert.equal(
    calculateReadingProgress({
      proseTop: 100,
      proseBottom: 100,
      proseHeight: 0,
      scrollY: 0,
      viewportHeight: 800,
    }),
    0
  );
  assert.equal(
    calculateReadingProgress({
      proseTop: Number.NaN,
      proseBottom: 500,
      proseHeight: 400,
      scrollY: 0,
      viewportHeight: 800,
    }),
    0
  );
  assert.equal(
    calculateReadingProgress({
      proseTop: 100,
      proseBottom: Number.POSITIVE_INFINITY,
      proseHeight: 400,
      scrollY: 0,
      viewportHeight: 800,
    }),
    0
  );
  assert.equal(
    calculateReadingProgress({
      proseTop: 100,
      proseBottom: 500,
      proseHeight: 400,
      scrollY: 0,
      viewportHeight: 0,
    }),
    0
  );

  // SSR safety for navbar height reader
  assert.equal(getNavbarHeightPx(68), 68);

  // 6. ReadingProgressBar SSR output & ARIA semantics
  const ReadingProgressBar = await loadReadingProgressBar();
  const markup = renderToStaticMarkup(
    React.createElement(ReadingProgressBar, { targetRef: { current: null } })
  );
  assert.match(markup, /class="reading-progress-track"/);
  assert.match(markup, /role="progressbar"/);
  assert.match(markup, /aria-label="Article reading progress"/);
  assert.match(markup, /aria-valuemin="0"/);
  assert.match(markup, /aria-valuemax="100"/);
  assert.match(markup, /aria-valuenow="0"/);
  assert.match(markup, /transform:scaleX\(0\)/);
  assert.doesNotMatch(markup, /aria-live/);

  // 7. Source contracts: synchronous route-match guard, key={slug}, rAF/listener cleanup, layering, reduced-motion
  const componentSrc = readSrc("../src/components/blog/ReadingProgressBar.jsx");
  assert.match(componentSrc, /window\.requestAnimationFrame/);
  assert.match(componentSrc, /window\.cancelAnimationFrame/);
  assert.match(componentSrc, /addEventListener\("scroll",\s*scheduleMeasure,\s*\{\s*passive:\s*true\s*\}/);
  assert.match(componentSrc, /addEventListener\("resize",\s*scheduleMeasure,\s*\{\s*passive:\s*true\s*\}/);
  assert.match(componentSrc, /removeEventListener\("scroll",\s*scheduleMeasure\)/);
  assert.match(componentSrc, /removeEventListener\("resize",\s*scheduleMeasure\)/);
  assert.doesNotMatch(componentSrc, /isReady/);

  const detailsSrc = readSrc("../src/pages/public/BlogDetailsPage.jsx");
  assert.match(detailsSrc, /const articleProseRef = useRef\(null\);/);
  assert.match(detailsSrc, /isMatchingArticle/);
  assert.match(detailsSrc, /shouldShowProgressBar/);
  assert.match(detailsSrc, /isMatchingArticle && !isLoading && !loadError && !notFound/);
  assert.match(detailsSrc, /\{shouldShowProgressBar && \(\s*<ReadingProgressBar key=\{slug\} targetRef=\{articleProseRef\} \/>\s*\)\}/);
  assert.match(detailsSrc, /<div ref=\{articleProseRef\} className="article-prose">/);
  assert.doesNotMatch(detailsSrc, /dangerouslySetInnerHTML/);
  assert.doesNotMatch(detailsSrc, /isReady=/);

  const pagesCss = readSrc("../src/styles/pages.css");
  assert.match(pagesCss, /\.reading-progress-track\s*\{[\s\S]*?position:\s*fixed;[\s\S]*?top:\s*var\(--navbar-height\);[\s\S]*?z-index:\s*35;[\s\S]*?pointer-events:\s*none;/);
  assert.match(pagesCss, /:root\[data-theme="dark"\]\s+\.reading-progress-fill/);
  assert.match(pagesCss, /\.reading-progress-fill\s*\{[\s\S]*?transform-origin:\s*left center;[\s\S]*?pointer-events:\s*none;/);

  const globalCss = readSrc("../src/styles/global.css");
  assert.match(globalCss, /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*?\.reading-progress-fill\s*\{\s*transition:\s*none\s*!important;\s*\}/);

  console.log("ALL FRONTEND STEP 11 READING PROGRESS TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND STEP 11 READING PROGRESS TEST FAILED:", err);
  process.exit(1);
});
