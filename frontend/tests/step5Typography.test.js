import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function runTests() {
  console.log("Running Frontend Step 5A Editorial Typography Tests...");

  const indexHtml = readSrc("../index.html");
  const variablesCss = readSrc("../src/styles/variables.css");
  const globalCss = readSrc("../src/styles/global.css");
  const componentsCss = readSrc("../src/styles/components.css");
  const pagesCss = readSrc("../src/styles/pages.css");

  // 1. index.html preconnect & Google Fonts editorial trio with display=swap
  assert.match(indexHtml, /rel="preconnect" href="https:\/\/fonts\.googleapis\.com"/);
  assert.match(indexHtml, /rel="preconnect" href="https:\/\/fonts\.gstatic\.com" crossOrigin|rel="preconnect" href="https:\/\/fonts\.gstatic\.com" crossorigin/);
  assert.match(indexHtml, /family=Inter:wght@400;500;600;700;800/);
  assert.match(indexHtml, /family=JetBrains\+Mono:wght@400;500/);
  assert.match(indexHtml, /family=Newsreader:ital,opsz,wght@/);
  assert.match(indexHtml, /&display=swap/);

  // 2. variables.css font stacks & sensible system fallbacks
  assert.match(variablesCss, /--font-sans:\s*"Inter",\s*-apple-system,\s*BlinkMacSystemFont,\s*"Segoe UI"/);
  assert.match(variablesCss, /--font-serif:\s*"Newsreader",\s*Georgia,\s*Cambria,\s*"Times New Roman"/);
  assert.match(variablesCss, /--font-mono:\s*"JetBrains Mono",\s*ui-monospace,\s*SFMono-Regular/);

  // 3. global.css monospace & tabular table numbers
  assert.match(globalCss, /code,\s*pre,\s*kbd,\s*samp\s*\{[\s\S]*font-family:\s*var\(--font-mono\);/);
  assert.match(globalCss, /\.data-table td\s*\{[^}]*font-variant-numeric:\s*tabular-nums;/s);

  // 4. Selective text-wrap: balance & editorial serif reading measure
  assert.match(componentsCss, /\.page-header-title\s*\{[^}]*text-wrap:\s*balance;/s);
  assert.match(componentsCss, /\.blog-card-title\s*\{[^}]*text-wrap:\s*balance;/s);
  assert.match(componentsCss, /\.featured-card-title\s*\{[^}]*font-family:\s*var\(--font-serif\);[^}]*text-wrap:\s*balance;/s);
  assert.match(componentsCss, /\.empty-state-title\s*\{[^}]*text-wrap:\s*balance;/s);
  assert.match(pagesCss, /\.hero-title\s*\{[^}]*text-wrap:\s*balance;/s);
  assert.match(pagesCss, /\.section-title\s*\{[^}]*text-wrap:\s*balance;/s);
  assert.match(pagesCss, /\.article-title\s*\{[^}]*font-family:\s*var\(--font-serif\);[^}]*text-wrap:\s*balance;/s);
  assert.match(pagesCss, /\.article-prose\s*\{[^}]*font-family:\s*var\(--font-serif\);[^}]*max-width:\s*68ch;/s);

  // 5. Selective tabular numerals for stats, dates, counts & ranks
  for (const selector of [
    "\\.category-chip-count",
    "\\.blog-card-readtime",
    "\\.blog-card-date",
    "\\.blog-card-stats",
    "\\.comment-date",
    "\\.author-card-footer",
    "\\.pagination-btn",
  ]) {
    assert.match(componentsCss, new RegExp(`${selector}\\s*\\{[^}]*font-variant-numeric:\\s*tabular-nums;`, "s"));
  }
  for (const selector of [
    "\\.trending-rank",
    "\\.trending-meta",
    "\\.blogs-results-meta",
    "\\.article-meta-sub",
    "\\.author-stat-value",
    "\\.stat-value",
    "\\.activity-time",
  ]) {
    assert.match(pagesCss, new RegExp(`${selector}\\s*\\{[^}]*font-variant-numeric:\\s*tabular-nums;`, "s"));
  }

  console.log("ALL FRONTEND STEP 5A EDITORIAL TYPOGRAPHY TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND STEP 5A TYPOGRAPHY TEST FAILED:", err);
  process.exit(1);
});
