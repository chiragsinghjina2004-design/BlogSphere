import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

function parseBlockTokens(cssBlock) {
  const tokens = {};
  const regex = /(--[a-z0-9-]+)\s*:\s*([^;]+);/gi;
  let match;
  while ((match = regex.exec(cssBlock)) !== null) {
    tokens[match[1]] = match[2].trim();
  }
  return tokens;
}

function parseRgbColor(raw) {
  const val = raw.trim();
  if (val.startsWith("#")) {
    const hex = val.slice(1);
    return {
      r: Number.parseInt(hex.slice(0, 2), 16),
      g: Number.parseInt(hex.slice(2, 4), 16),
      b: Number.parseInt(hex.slice(4, 6), 16),
      a: 1,
    };
  }
  const rgbaMatch = val.match(
    /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9.]+))?\s*\)$/i
  );
  if (rgbaMatch) {
    return {
      r: Number.parseInt(rgbaMatch[1], 10),
      g: Number.parseInt(rgbaMatch[2], 10),
      b: Number.parseInt(rgbaMatch[3], 10),
      a: rgbaMatch[4] !== undefined ? Number.parseFloat(rgbaMatch[4]) : 1,
    };
  }
  throw new Error(`Unsupported color format: ${raw}`);
}

function compositeOver(fgRaw, bgRaw) {
  const fg = parseRgbColor(fgRaw);
  const bg = parseRgbColor(bgRaw);
  const a = fg.a ?? 1;
  return {
    r: Math.round(a * fg.r + (1 - a) * bg.r),
    g: Math.round(a * fg.g + (1 - a) * bg.g),
    b: Math.round(a * fg.b + (1 - a) * bg.b),
  };
}

function relativeLuminance(rgb) {
  const channels = [rgb.r, rgb.g, rgb.b].map((c) => {
    const srgb = c / 255;
    return srgb <= 0.03928
      ? srgb / 12.92
      : Math.pow((srgb + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(fgRaw, bgRaw, baseSurface = "#ffffff") {
  const bg = parseRgbColor(bgRaw).a < 1 ? compositeOver(bgRaw, baseSurface) : parseRgbColor(bgRaw);
  const fg = parseRgbColor(fgRaw).a < 1 ? compositeOver(fgRaw, `rgb(${bg.r},${bg.g},${bg.b})`) : parseRgbColor(fgRaw);
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

async function runTests() {
  console.log("Running Frontend Step 2 Contrast & Touch Target Compliance Tests...");

  const variablesCss = readSrc("../src/styles/variables.css");
  const componentsCss = readSrc("../src/styles/components.css");
  const layoutsCss = readSrc("../src/styles/layouts.css");
  const pagesCss = readSrc("../src/styles/pages.css");

  const lightMatch = variablesCss.match(/:root\s*\{([\s\S]*?)\n\}/);
  const darkMatch = variablesCss.match(/:root\[data-theme="dark"\]\s*\{([\s\S]*?)\n\}/);
  assert.ok(lightMatch && darkMatch, "Light and dark CSS variable blocks must exist");

  const light = parseBlockTokens(lightMatch[1]);
  const dark = parseBlockTokens(darkMatch[1]);

  // 1. Light Theme WCAG AA contrast checks (>= 4.5:1 normal text, >= 3.0:1 focus outline)
  const lightPairs = [
    ["light body text on bg", light["--color-text"], light["--color-bg"], 4.5],
    ["light secondary text on surface", light["--color-text-secondary"], light["--color-surface"], 4.5],
    ["light secondary text on muted surface", light["--color-text-secondary"], light["--color-surface-muted"], 4.5],
    ["light muted text on surface", light["--color-text-muted"], light["--color-surface"], 4.5],
    ["light muted text on muted surface", light["--color-text-muted"], light["--color-surface-muted"], 4.5],
    ["light primary link on surface", light["--color-primary-text"], light["--color-surface"], 4.5],
    ["light primary link on soft tint", light["--color-primary-text"], light["--color-primary-soft"], 4.5],
    ["light primary button white text", "#ffffff", light["--color-primary"], 4.5],
    ["light danger text on danger bg", light["--color-danger"], light["--color-danger-bg"], 4.5],
    ["light danger button white text", "#ffffff", light["--color-danger-btn"], 4.5],
    ["light warning text on warning bg", light["--color-warning"], light["--color-warning-bg"], 4.5],
    ["light success text on success bg", light["--color-success"], light["--color-success-bg"], 4.5],
    ["light focus outline on surface", light["--color-focus-outline"], light["--color-surface"], 3.0],
  ];

  // 2. Dark Theme WCAG AA contrast checks (>= 4.5:1 normal text, >= 3.0:1 focus outline)
  const darkPairs = [
    ["dark body text on bg", dark["--color-text"], dark["--color-bg"], 4.5],
    ["dark secondary text on surface", dark["--color-text-secondary"], dark["--color-surface"], 4.5],
    ["dark secondary text on muted surface", dark["--color-text-secondary"], dark["--color-surface-muted"], 4.5],
    ["dark muted text on surface", dark["--color-text-muted"], dark["--color-surface"], 4.5],
    ["dark muted text on muted surface", dark["--color-text-muted"], dark["--color-surface-muted"], 4.5],
    ["dark primary link on surface", dark["--color-primary-text"], dark["--color-surface"], 4.5],
    ["dark primary link on soft tint", dark["--color-primary-text"], dark["--color-primary-soft"], 4.5],
    ["dark primary button white text", "#ffffff", dark["--color-primary"], 4.5],
    ["dark danger text on danger bg", dark["--color-danger"], dark["--color-danger-bg"], 4.5],
    ["dark danger button white text", "#ffffff", dark["--color-danger-btn"], 4.5],
    ["dark warning text on warning bg", dark["--color-warning"], dark["--color-warning-bg"], 4.5],
    ["dark success text on success bg", dark["--color-success"], dark["--color-success-bg"], 4.5],
    ["dark focus outline on surface", dark["--color-focus-outline"], dark["--color-surface"], 3.0],
  ];

  for (const [label, fg, bg, minRatio] of [...lightPairs, ...darkPairs]) {
    const base = label.startsWith("dark") ? dark["--color-surface"] : light["--color-surface"];
    const ratio = contrastRatio(fg, bg, base);
    assert.ok(
      ratio >= minRatio,
      `${label} contrast ratio ${ratio.toFixed(2)}:1 is below ${minRatio}:1`
    );
  }

  // 3. Touch targets (>= 44px)
  assert.match(componentsCss, /\.btn-sm\s*\{[^}]*min-width:\s*44px;[^}]*min-height:\s*44px;/s);
  assert.match(componentsCss, /\.btn-md\s*\{[^}]*min-height:\s*44px;/s);
  assert.match(componentsCss, /\.input-trailing-btn\s*\{[^}]*min-width:\s*44px;[^}]*min-height:\s*44px;/s);
  assert.match(componentsCss, /\.search-clear-btn\s*\{[^}]*min-width:\s*44px;[^}]*min-height:\s*44px;/s);
  assert.match(componentsCss, /\.category-chip\s*\{[^}]*min-height:\s*44px;/s);
  assert.match(componentsCss, /\.pagination-btn\s*\{[^}]*min-width:\s*44px;[^}]*min-height:\s*44px;/s);
  assert.match(componentsCss, /\.modal-close\s*\{[^}]*min-width:\s*44px;[^}]*min-height:\s*44px;/s);
  assert.match(componentsCss, /\.btn-danger\s*\{[^}]*background-color:\s*var\(--color-danger-btn\);/s);

  assert.match(layoutsCss, /\.nav-link\s*\{[^}]*min-height:\s*44px;/s);
  assert.match(layoutsCss, /\.theme-toggle-btn\s*\{[^}]*min-width:\s*44px;[^}]*min-height:\s*44px;/s);
  assert.match(layoutsCss, /\.mobile-menu-toggle\s*\{[^}]*min-width:\s*44px;[^}]*min-height:\s*44px;/s);
  assert.match(layoutsCss, /\.sidebar-link\s*\{[^}]*min-height:\s*44px;/s);
  assert.match(layoutsCss, /\.sidebar-close-btn\s*\{[^}]*min-width:\s*44px;[^}]*min-height:\s*44px;/s);
  assert.match(layoutsCss, /\.sidebar\s*\{[^}]*height:\s*100vh;\s*height:\s*100dvh;/s);

  assert.match(pagesCss, /\.tab-btn\s*\{[^}]*min-height:\s*44px;/s);
  assert.match(
    pagesCss,
    /\.trending-rank\s*\{[^}]*background-color:\s*var\(--color-primary-soft\);[^}]*color:\s*var\(--color-primary-text\);/s
  );

  console.log("ALL FRONTEND STEP 2 CONTRAST & TOUCH TARGET COMPLIANCE TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND CONTRAST & TOUCH TARGET TEST FAILED:", err);
  process.exit(1);
});
