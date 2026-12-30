import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function runTests() {
  console.log("Running Frontend Step 15C Blogs Page Tests...");

  const blogsSrc = readSrc("../src/pages/public/BlogsPage.jsx");
  const pagesCss = readSrc("../src/styles/pages.css");
  const componentsCss = readSrc("../src/styles/components.css");

  // 1. Immediate Enter-key search form wrapping <SearchBar> alongside 350ms debounce
  assert.match(blogsSrc, /function handleSearchSubmit\(e\)\s*\{\s*e\.preventDefault\(\);/s);
  assert.match(
    blogsSrc,
    /<form\s+role="search"\s+className="blogs-search-wrap"\s+onSubmit=\{handleSearchSubmit\}/s
  );
  assert.match(blogsSrc, /350\s*\)/);

  // 2. .blogs-select 44px touch target & max-width bounds + mobile stacking
  assert.match(
    pagesCss,
    /\.blogs-select\s*\{[^}]*max-width:\s*220px;[^}]*min-height:\s*44px;/s
  );
  assert.match(
    pagesCss,
    /@media\s*\(max-width:\s*680px\)[\s\S]*?\.blogs-search-wrap\s*\{[^}]*width:\s*100%;[^}]*max-width:\s*100%;[\s\S]*?\.blogs-sort-wrap\s*\{[^}]*flex-direction:\s*column;[\s\S]*?\.blogs-select\s*\{[^}]*width:\s*100%;[^}]*max-width:\s*100%;/s
  );
  assert.match(blogsSrc, /id="blog-tag"\s+className="form-select blogs-select"/);
  assert.match(blogsSrc, /id="blog-sort"\s+className="form-select blogs-select"/);
  assert.doesNotMatch(blogsSrc, /style=\{\{\s*width:\s*"auto",\s*minWidth:/);

  // 3. .category-chip max-width, .blogs-active-filters, .blogs-error-banner & clear labels
  assert.match(
    componentsCss,
    /\.category-chip\s*\{[^}]*min-height:\s*44px;[^}]*max-width:\s*100%;[^}]*overflow-wrap:\s*anywhere;/s
  );
  assert.match(pagesCss, /\.blogs-error-banner\s*\{/);
  assert.match(pagesCss, /\.blogs-active-filters\s*\{/);
  assert.match(blogsSrc, /className="notice-banner notice-warning blogs-error-banner"/);
  assert.match(blogsSrc, /className="blogs-active-filters"/);
  assert.match(blogsSrc, /aria-label=\{`Clear tag filter #\$\{urlTag\}`\}/);
  assert.match(blogsSrc, /aria-label="Clear author filter"/);
  assert.match(blogsSrc, /Clear all filters/);

  // 4. Preserved Step 3 & Step 4 contracts + URL query parameter synchronization
  assert.match(blogsSrc, /className="blogs-results-meta" aria-live="polite"/);
  assert.match(blogsSrc, /hasLoadedOnce/);
  assert.match(blogsSrc, /<BlogGridSkeleton/);
  assert.match(blogsSrc, /isLoading && blogs\.length > 0 \? "is-refreshing" : undefined/);
  assert.match(blogsSrc, /aria-busy=\{isLoading \? "true" : undefined\}/);
  assert.match(blogsSrc, /const \[searchParams, setSearchParams\] = useSearchParams\(\);/);
  assert.match(blogsSrc, /setSearchParams\(next\);/);
  assert.match(blogsSrc, /onPageChange=\{\(page\) => updateUrlParams\(\{ page \}\)\}/);

  console.log("ALL FRONTEND STEP 15C BLOGS PAGE TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND STEP 15C TEST FAILED:", err);
  process.exit(1);
});
