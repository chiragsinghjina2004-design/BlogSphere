import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function runTests() {
  console.log("Running Frontend Step 15F Navbar & Footer Tests...");

  const navbarSrc = readSrc("../src/components/common/Navbar.jsx");
  const layoutsCss = readSrc("../src/styles/layouts.css");
  const pagesCss = readSrc("../src/styles/pages.css");
  const globalCss = readSrc("../src/styles/global.css");

  // 1. Both username spans use className="navbar-user-name"
  const userNameMatches =
    navbarSrc.match(/<span className="navbar-user-name">\{user\.name\}<\/span>/g) || [];
  assert.equal(
    userNameMatches.length,
    2,
    "Both desktop and mobile username spans must use navbar-user-name"
  );

  // 2. Username truncation CSS
  assert.match(
    layoutsCss,
    /\.navbar-user-name\s*\{[^}]*max-width:\s*140px;[^}]*overflow:\s*hidden;[^}]*text-overflow:\s*ellipsis;[^}]*white-space:\s*nowrap;[^}]*display:\s*inline-block;/s
  );

  // 3. Scoped desktop navigation nowrap (leaving global .nav-link intact)
  assert.match(
    layoutsCss,
    /\.navbar-links \.nav-link\s*\{\s*white-space:\s*nowrap;\s*\}/s
  );
  assert.match(
    layoutsCss,
    /\.navbar\s*\{[^}]*position:\s*sticky;[^}]*top:\s*0;[^}]*height:\s*var\(--navbar-height\);/s
  );

  // 4 & 5. Mobile drawer max-height, vertical scrolling & shadow
  assert.match(
    layoutsCss,
    /\.mobile-nav-drawer\.open\s*\{[^}]*max-height:\s*calc\(100vh - var\(--navbar-height\)\);[^}]*max-height:\s*calc\(100dvh - var\(--navbar-height\)\);[^}]*overflow-y:\s*auto;[^}]*box-shadow:\s*var\(--shadow-md\);/s
  );

  // 6, 7, 8 & 9. Footer child min-width, responsive minmax(0, 1fr), 44px links & focus-visible
  assert.match(layoutsCss, /\.footer-grid\s*>\s*\*\s*\{\s*min-width:\s*0;\s*\}/s);
  assert.match(
    layoutsCss,
    /@media\s*\(max-width:\s*960px\)[\s\S]*?\.footer-grid\s*\{\s*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);\s*\}/s
  );
  assert.match(
    layoutsCss,
    /@media\s*\(max-width:\s*640px\)[\s\S]*?\.footer-grid\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1fr\);\s*\}/s
  );
  assert.match(layoutsCss, /\.footer-links\s*\{[^}]*gap:\s*0\.1rem;/s);
  assert.match(
    layoutsCss,
    /\.footer-links a\s*\{[^}]*display:\s*inline-flex;[^}]*align-items:\s*center;[^}]*min-height:\s*44px;[^}]*padding:\s*0\.25rem 0;[^}]*text-underline-offset:\s*2px;[^}]*overflow-wrap:\s*anywhere;/s
  );
  assert.match(
    layoutsCss,
    /\.footer-links a:hover,\s*\.footer-links a:focus-visible\s*\{[^}]*text-decoration:\s*underline;/s
  );

  // 10 & 11. Existing Navbar accessibility, theme & Step 11 reading-progress contracts preserved
  assert.match(navbarSrc, /drawerRef\.current\.inert = !mobileOpen/);
  assert.match(navbarSrc, /aria-controls="mobile-navigation-drawer"/);
  assert.match(navbarSrc, /aria-hidden=\{!mobileOpen\}/);
  assert.match(navbarSrc, /event\.key === "Escape"[\s\S]*toggleBtnRef\.current\?\.focus\(\)/);
  assert.match(navbarSrc, /<ThemeToggle\s*\/>/);
  assert.match(globalCss, /overflow-x:\s*clip;/);
  assert.match(pagesCss, /\.reading-progress-track\s*\{[^}]*top:\s*var\(--navbar-height\);/s);

  console.log("ALL FRONTEND STEP 15F NAVBAR & FOOTER TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND STEP 15F TEST FAILED:", err);
  process.exit(1);
});
