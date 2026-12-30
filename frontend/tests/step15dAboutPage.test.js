import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function runTests() {
  console.log("Running Frontend Step 15D About Page Editorial Tests...");

  const aboutSrc = readSrc("../src/pages/public/AboutPage.jsx");
  const pagesCss = readSrc("../src/styles/pages.css");

  // 1. Scoped .about-* editorial layout classes & Light/Dark theme token usage
  assert.match(
    pagesCss,
    /\.about-narrative-grid\s*\{[^}]*display:\s*grid;[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/s
  );
  assert.match(
    pagesCss,
    /\.about-prose-card\s*\{[^}]*background-color:\s*var\(--color-surface\);[^}]*border:\s*1px solid var\(--color-border\);/s
  );
  assert.match(
    pagesCss,
    /\.about-copy\s*\{[^}]*color:\s*var\(--color-text-secondary\);[^}]*max-width:\s*65ch;/s
  );
  assert.match(
    pagesCss,
    /\.about-values-grid\s*\{[^}]*display:\s*grid;[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\);/s
  );
  assert.match(pagesCss, /\.about-value-header\s*\{/);
  assert.match(pagesCss, /\.about-value-title\s*\{[^}]*font-family:\s*var\(--font-serif\);/s);
  assert.match(
    pagesCss,
    /\.about-cta-band\s*\{[^}]*background-color:\s*var\(--color-surface\);[^}]*border:\s*1px solid var\(--color-border\);/s
  );

  // 2. Tablet 1-column stacking at <= 960px (avoids 768px orphan card) & preserved global .two-col-grid / .values-grid
  assert.match(
    pagesCss,
    /@media\s*\(max-width:\s*960px\)[\s\S]*?\.about-narrative-grid,\s*\.about-values-grid,\s*\.about-cta-band\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1fr\);\s*\}/s
  );
  assert.match(
    pagesCss,
    /\.two-col-grid\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/s
  );
  assert.match(
    pagesCss,
    /\.values-grid\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\);/s
  );

  // 3. AboutPage markup, Step 5B Icon usage & closing CTA strip using existing routes
  assert.match(aboutSrc, /className="about-narrative-grid"/);
  assert.match(aboutSrc, /className="about-prose-card"/);
  assert.match(aboutSrc, /className="about-copy"/);
  assert.match(aboutSrc, /className="about-values-grid"/);
  assert.match(aboutSrc, /className="about-value-header"/);
  assert.match(aboutSrc, /className="about-value-title"/);
  assert.match(aboutSrc, /className="about-cta-band"/);
  assert.match(aboutSrc, /<Icon name="compass"/);
  assert.match(aboutSrc, /<Icon name="pen"/);
  assert.match(aboutSrc, /<Icon name="users"/);
  assert.match(aboutSrc, /to="\/blogs"/);
  assert.match(aboutSrc, /to="\/dashboard\/blogs\/create"/);
  assert.doesNotMatch(aboutSrc, /style=\{\{/);

  console.log("ALL FRONTEND STEP 15D ABOUT PAGE TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND STEP 15D TEST FAILED:", err);
  process.exit(1);
});
