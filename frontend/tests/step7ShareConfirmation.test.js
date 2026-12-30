import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { copyLinkToClipboard } from "../src/utils/shareUtils.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function runTests() {
  console.log("Running Frontend Step 7 Share Button Copy Confirmation Tests...");

  // 1. Successful clipboard copy returns copied: true
  let copiedText = "";
  const successResult = await copyLinkToClipboard("https://blogsphere.test/blogs/demo", {
    async writeText(text) {
      copiedText = text;
    },
  });
  assert.equal(copiedText, "https://blogsphere.test/blogs/demo");
  assert.equal(successResult.copied, true);
  assert.equal(successResult.statusMessage, "Link copied to clipboard.");

  // 2. Clipboard failure returns copied: false and honest fallback status (never "Copied!")
  const failedResult = await copyLinkToClipboard("https://blogsphere.test/blogs/demo", {
    async writeText() {
      throw new Error("Permission denied");
    },
  });
  assert.equal(failedResult.copied, false);
  assert.doesNotMatch(failedResult.statusMessage, /copied!/i);
  assert.match(failedResult.statusMessage, /unable to copy link/i);

  // 3. Missing clipboard API returns copied: false honestly
  const missingApiResult = await copyLinkToClipboard("https://blogsphere.test/blogs/demo", undefined);
  assert.equal(missingApiResult.copied, false);
  assert.doesNotMatch(missingApiResult.statusMessage, /copied!/i);
  assert.match(missingApiResult.statusMessage, /unavailable/i);

  // 4. BlogDetailsPage.jsx Share confirmation UI, timeout ref, repeat-click clear, unmount cleanup & aria-live
  const detailsSrc = readSrc("../src/pages/public/BlogDetailsPage.jsx");

  // Default & copied states inside Share Button
  assert.match(detailsSrc, /shareCopied \?/);
  assert.match(detailsSrc, /<Icon name="checkCircle" size=\{16\} strokeWidth=\{2\} \/>/);
  assert.match(detailsSrc, /<span>Copied!<\/span>/);
  assert.match(detailsSrc, /<Icon name="share" size=\{16\} strokeWidth=\{2\} \/>/);
  assert.match(detailsSrc, /<span>Share<\/span>/);
  assert.match(detailsSrc, /data-share-copied=\{shareCopied \? "true" : "false"\}/);

  // Timeout ref + repeat click clearTimeout + unmount cleanup + slug reset
  assert.match(detailsSrc, /const shareTimeoutRef = useRef\(null\)/);
  assert.match(detailsSrc, /const isMountedRef = useRef\(true\)/);
  assert.match(detailsSrc, /isMountedRef\.current = false;[\s\S]*clearTimeout\(shareTimeoutRef\.current\)/);
  assert.match(detailsSrc, /async function handleShare\(\)\s*\{\s*if\s*\(shareTimeoutRef\.current\)\s*\{\s*clearTimeout\(shareTimeoutRef\.current\);\s*shareTimeoutRef\.current = null;\s*\}/s);
  assert.match(detailsSrc, /if\s*\(!isMountedRef\.current\)\s*return;/);
  assert.match(detailsSrc, /setShareCopied\(result\.copied\)/);
  assert.match(detailsSrc, /setShareStatus\(result\.statusMessage\)/);

  // Dedicated aria-live="polite" status region, fixed-width stack & removal of layout-shifting share banner
  const pagesCss = readSrc("../src/styles/pages.css");
  assert.match(detailsSrc, /className="article-share-stack"/);
  assert.match(detailsSrc, /aria-hidden=\{shareCopied \? "true" : undefined\}/);
  assert.match(detailsSrc, /aria-hidden=\{shareCopied \? undefined : "true"\}/);
  assert.match(pagesCss, /\.article-share-stack\s*\{[^}]*display:\s*inline-grid;/s);
  assert.match(pagesCss, /\.article-share-state\s*\{[^}]*grid-area:\s*1 \/ 1;/s);
  assert.match(pagesCss, /\.article-share-state\.is-hidden\s*\{\s*visibility:\s*hidden;\s*\}/s);
  assert.match(detailsSrc, /<span className="sr-only" role="status" aria-live="polite">\s*\{shareStatus\}\s*<\/span>/s);
  assert.doesNotMatch(detailsSrc, /shareMessage/i);

  // 5. Simulate repeat clicks & unmount cleanup timing contract
  let activeTimer = null;
  let clearedTimers = 0;
  let stateUpdatesAfterUnmount = 0;
  let mounted = true;
  let copiedState = false;

  const triggerShareCycle = async (writeImpl) => {
    if (activeTimer) {
      clearTimeout(activeTimer);
      clearedTimers += 1;
      activeTimer = null;
    }
    const res = await copyLinkToClipboard("https://blogsphere.test/blogs/demo", writeImpl);
    if (!mounted) {
      return;
    }
    copiedState = res.copied;
    activeTimer = setTimeout(() => {
      activeTimer = null;
      if (!mounted) {
        stateUpdatesAfterUnmount += 1;
        return;
      }
      copiedState = false;
    }, 30);
  };

  await triggerShareCycle({ async writeText() {} });
  assert.equal(copiedState, true);
  await triggerShareCycle({ async writeText() {} });
  assert.equal(clearedTimers, 1, "Repeated Share click must clear previous timer");
  assert.equal(copiedState, true);

  // Wait for reset timer
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.equal(copiedState, false);

  // Unmount cleanup cancels pending timer
  await triggerShareCycle({ async writeText() {} });
  assert.equal(copiedState, true);
  if (activeTimer) {
    clearTimeout(activeTimer);
    activeTimer = null;
  }
  mounted = false;
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.equal(stateUpdatesAfterUnmount, 0);

  console.log("ALL FRONTEND STEP 7 SHARE BUTTON COPY CONFIRMATION TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND STEP 7 SHARE CONFIRMATION TEST FAILED:", err);
  process.exit(1);
});
