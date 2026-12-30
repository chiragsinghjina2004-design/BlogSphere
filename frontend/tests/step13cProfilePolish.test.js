import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function runTests() {
  console.log("Running Frontend Step 13C-2 Profile Page & URL Overflow Tests...");

  const globalCss = readSrc("../src/styles/global.css");
  const pagesCss = readSrc("../src/styles/pages.css");
  const profileSrc = readSrc("../src/pages/dashboard/ProfilePage.jsx");

  // 1. Standard global .badge stays unchanged (nowrap, pill radius)
  assert.match(
    globalCss,
    /\.badge\s*\{[^}]*border-radius:\s*var\(--radius-full\);[^}]*white-space:\s*nowrap;/s
  );
  assert.doesNotMatch(globalCss, /badge--wrap/);
  assert.doesNotMatch(globalCss, /profile-social-badges/);

  // 2. Scoped profile-specific wrapping and overflow-safe identity CSS
  assert.match(pagesCss, /\.profile-identity\s*\{[^}]*display:\s*flex;/s);
  assert.match(
    pagesCss,
    /\.profile-identity-body\s*\{[^}]*flex:\s*1;[^}]*min-width:\s*0;[^}]*max-width:\s*100%;/s
  );
  assert.match(
    pagesCss,
    /\.profile-social-badges\s*\{[^}]*display:\s*flex;[^}]*flex-wrap:\s*wrap;[^}]*min-width:\s*0;[^}]*max-width:\s*100%;/s
  );
  assert.match(
    pagesCss,
    /\.badge\.badge--wrap\s*\{[^}]*white-space:\s*normal;[^}]*max-width:\s*100%;[^}]*min-width:\s*0;[^}]*overflow-wrap:\s*anywhere;/s
  );
  assert.match(
    pagesCss,
    /\.profile-social-link\s*\{[^}]*min-height:\s*44px;/s
  );
  assert.match(
    pagesCss,
    /@media\s*\(max-width:\s*680px\)[\s\S]*?\.profile-identity\s*\{[^}]*flex-direction:\s*column;[\s\S]*?\.profile-social-badges\s*\{\s*width:\s*100%;\s*\}/s
  );

  // 3. ProfilePage uses scoped identity & wrapping classes + safe URL links
  assert.match(profileSrc, /<div className="profile-identity">/);
  assert.match(profileSrc, /<div className="profile-identity-body">/);
  assert.match(profileSrc, /<div className="profile-social-badges">/);
  assert.match(profileSrc, /badge badge-neutral badge--wrap/);
  assert.match(profileSrc, /isValidHttpUrl\(profile\.website\.trim\(\)\)/);
  assert.match(profileSrc, /rel="noopener noreferrer"/);

  // 4. Preserved profile field IDs, grouping, Step 13B .form-stack, and password-change behavior
  for (const id of [
    "profile-name",
    "profile-email",
    "profile-avatar",
    "profile-bio",
    "profile-website",
    "profile-twitter",
    "profile-github",
    "profile-linkedin",
    "profile-current-password",
    "profile-new-password",
    "profile-confirm-password",
  ]) {
    assert.match(profileSrc, new RegExp(`id="${id}"`), `Missing #${id}`);
  }

  const formStackCount = (profileSrc.match(/<form className="form-stack"/g) || []).length;
  assert.equal(formStackCount, 2, "Both profile and password forms must retain .form-stack");
  assert.doesNotMatch(profileSrc, /className="auth-form"/);
  assert.match(profileSrc, /changeCurrentAuthPassword\(\{/);
  assert.match(profileSrc, /Basic Information/);
  assert.match(profileSrc, /Website & Social Links/);
  assert.match(profileSrc, /Public Profile Details/);
  assert.match(profileSrc, /Change Password/);
  assert.match(profileSrc, /loading=\{isSaving\}/);
  assert.match(profileSrc, /loading=\{isChangingPassword\}/);

  console.log("ALL FRONTEND STEP 13C-2 PROFILE PAGE & URL OVERFLOW TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND STEP 13C-2 TEST FAILED:", err);
  process.exit(1);
});
