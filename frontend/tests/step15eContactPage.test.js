import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function runTests() {
  console.log("Running Frontend Step 15E Contact Page Tests...");

  const contactSrc = readSrc("../src/pages/public/ContactPage.jsx");
  const pagesCss = readSrc("../src/styles/pages.css");

  // 1. Scoped .contact-grid stacks cleanly at <= 960px (tablet 768x1024) while leaving global .two-col-grid intact
  assert.match(
    pagesCss,
    /\.contact-grid\s*\{[^}]*display:\s*grid;[^}]*grid-template-columns:\s*minmax\(0,\s*0\.9fr\)\s*minmax\(0,\s*1\.2fr\);/s
  );
  assert.match(
    pagesCss,
    /@media\s*\(max-width:\s*960px\)[\s\S]*?\.contact-grid\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1fr\);\s*\}/s
  );
  assert.match(
    pagesCss,
    /\.two-col-grid\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/s
  );
  assert.match(contactSrc, /<div className="contact-grid">/);
  assert.doesNotMatch(contactSrc, /className="two-col-grid"/);

  // 2. Clickable accessible mailto: links with .contact-info-link (44px & word wrapping) + Icon accents
  assert.match(
    pagesCss,
    /\.contact-info-link\s*\{[^}]*display:\s*inline-flex;[^}]*min-height:\s*44px;[^}]*color:\s*var\(--color-primary-text\);[^}]*overflow-wrap:\s*anywhere;/s
  );
  assert.match(contactSrc, /href="mailto:editorial@blogsphere\.app"\s+className="contact-info-link"/);
  assert.match(contactSrc, /href="mailto:support@blogsphere\.app"\s+className="contact-info-link"/);
  assert.match(contactSrc, /<Icon name="mail"/);
  assert.match(contactSrc, /<Icon name="compass"/);
  assert.doesNotMatch(contactSrc, /style=\{\{/);

  // 3. Exact Step 13B .form-stack, Step 6 loading button, validation bounds & submitContactMessage preserved
  assert.match(contactSrc, /<div className="form-stack">/);
  assert.doesNotMatch(contactSrc, /className="auth-form"/);
  assert.match(contactSrc, /if \(isSubmitting\) return;/);
  assert.match(contactSrc, /trimmedName\.length < 2 \|\|\s*trimmedName\.length > 100/s);
  assert.match(contactSrc, /trimmedSubject\.length < 3 \|\|\s*trimmedSubject\.length > 180/s);
  assert.match(contactSrc, /trimmedMessage\.length < 10 \|\|\s*trimmedMessage\.length > 3000/s);
  assert.match(contactSrc, /await submitContactMessage\(/);
  assert.match(contactSrc, /loading=\{isSubmitting\}/);
  assert.match(contactSrc, /loadingText="Sending\.\.\."/);
  assert.match(contactSrc, /hint="3–180 characters\."/);
  assert.match(contactSrc, /hint="10–3000 characters\."/);
  assert.match(contactSrc, /<div className="contact-form-actions">/);

  console.log("ALL FRONTEND STEP 15E CONTACT PAGE TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND STEP 15E TEST FAILED:", err);
  process.exit(1);
});
