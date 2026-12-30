import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
}

globalThis.localStorage = createMemoryStorage();
globalThis.window = {
  matchMedia: () => ({ matches: false }),
};

const {
  THEME_STORAGE_KEY,
  applyThemeToDocument,
  getPreferredSystemTheme,
  getSavedTheme,
  persistTheme,
  resolveInitialTheme,
} = await import("../src/utils/theme.js");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readRel = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function runTests() {
  console.log("Running Frontend Theme Context & Persistence Tests...");

  // 1. Default light mode when no preference saved and system prefers light
  globalThis.localStorage.clear();
  globalThis.window.matchMedia = () => ({ matches: false });
  assert.equal(getSavedTheme(), null);
  assert.equal(getPreferredSystemTheme(), "light");
  assert.equal(resolveInitialTheme(), "light");

  // 2. First visit respects system prefers-color-scheme: dark when nothing saved
  globalThis.window.matchMedia = (q) => ({
    matches: q === "(prefers-color-scheme: dark)",
  });
  assert.equal(getPreferredSystemTheme(), "dark");
  assert.equal(resolveInitialTheme(), "dark");

  // 3. Saved preference in localStorage overrides system preference
  persistTheme("light");
  assert.equal(globalThis.localStorage.getItem(THEME_STORAGE_KEY), "light");
  assert.equal(resolveInitialTheme(), "light");

  persistTheme("dark");
  globalThis.window.matchMedia = () => ({ matches: false });
  assert.equal(globalThis.localStorage.getItem(THEME_STORAGE_KEY), "dark");
  assert.equal(resolveInitialTheme(), "dark");

  // 4. Invalid saved values are ignored safely
  globalThis.localStorage.setItem(THEME_STORAGE_KEY, "neon-purple");
  assert.equal(getSavedTheme(), null);
  assert.equal(resolveInitialTheme(), "light");

  // 5. applyThemeToDocument updates root data-theme and colorScheme safely
  const attrs = new Map();
  globalThis.document = {
    documentElement: {
      style: {},
      setAttribute(k, v) {
        attrs.set(k, v);
      },
    },
  };
  applyThemeToDocument("dark");
  assert.equal(attrs.get("data-theme"), "dark");
  assert.equal(globalThis.document.documentElement.style.colorScheme, "dark");

  applyThemeToDocument("light");
  assert.equal(attrs.get("data-theme"), "light");
  assert.equal(globalThis.document.documentElement.style.colorScheme, "light");

  // 6. Verify zero-flash inline bootstrap, single ThemeProvider, toggle placements, and dark CSS variables
  const indexHtml = readRel("../index.html");
  const mainSrc = readRel("../src/main.jsx");
  const navbarSrc = readRel("../src/components/common/Navbar.jsx");
  const dashLayoutSrc = readRel("../src/layouts/DashboardLayout.jsx");
  const adminLayoutSrc = readRel("../src/layouts/AdminLayout.jsx");
  const toggleSrc = readRel("../src/components/common/ThemeToggle.jsx");
  const variablesCss = readRel("../src/styles/variables.css");

  assert.match(indexHtml, /blogsphere_theme/);
  assert.match(indexHtml, /data-theme/);
  assert.match(mainSrc, /<ThemeProvider>/);
  assert.match(navbarSrc, /<ThemeToggle\s*\/>/);
  assert.match(dashLayoutSrc, /<ThemeToggle\s*\/>/);
  assert.match(adminLayoutSrc, /<ThemeToggle\s*\/>/);
  assert.match(toggleSrc, /data-theme-icon=\{isDark \? "moon" : "sun"\}/);
  assert.match(toggleSrc, /aria-pressed=\{isDark\}/);
  assert.match(variablesCss, /:root\[data-theme="dark"\]/);

  console.log("ALL FRONTEND THEME TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND THEME TEST FAILED:", err);
  process.exit(1);
});
