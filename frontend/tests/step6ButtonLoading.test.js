import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { build } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function loadButtonComponent() {
  const { Link } = await import("react-router-dom");
  const result = await build({
    entryPoints: [path.resolve(__dirname, "../src/components/common/Button.jsx")],
    bundle: false,
    write: false,
    format: "cjs",
    jsx: "transform",
    jsxFactory: "React.createElement",
    jsxFragment: "React.Fragment",
    platform: "node",
  });
  const code = result.outputFiles[0].text;
  const mod = { exports: {} };
  const fakeRequire = (specifier) => {
    if (specifier === "react-router-dom") return { Link };
    throw new Error(`Unexpected require: ${specifier}`);
  };
  new Function("React", "module", "exports", "require", code)(
    React,
    mod,
    mod.exports,
    fakeRequire
  );
  return mod.exports.default;
}

async function runTests() {
  console.log("Running Frontend Step 6 Unified Button Loading-State Tests...");

  const Button = await loadButtonComponent();

  // 1. Default loading=false renders enabled native button without spinner or aria-busy
  const idleHtml = renderToStaticMarkup(
    React.createElement(Button, { type: "submit", loading: false }, "Log in")
  );
  assert.match(idleHtml, /<button[^>]*type="submit"/);
  assert.doesNotMatch(idleHtml, /\sdisabled(?=[\s>])/);
  assert.doesNotMatch(idleHtml, /aria-busy=/);
  assert.doesNotMatch(idleHtml, /btn-spinner/);
  assert.match(idleHtml, />Log in</);

  // 2. loading=true disables native button, sets aria-busy="true", adds decorative spinner & optional loadingText
  const loadingHtml = renderToStaticMarkup(
    React.createElement(
      Button,
      { type: "submit", loading: true, loadingText: "Logging in..." },
      "Log in"
    )
  );
  assert.match(loadingHtml, /\sdisabled(?:="")?/);
  assert.match(loadingHtml, /aria-busy="true"/);
  assert.match(loadingHtml, /class="btn btn-primary btn-md btn-loading"/);
  assert.match(loadingHtml, /<span class="btn-spinner" aria-hidden="true"><\/span>/);
  assert.match(loadingHtml, />Logging in\.\.\.</);
  assert.doesNotMatch(loadingHtml, />Log in</);

  // 3. loading=true without loadingText preserves children alongside spinner (e.g. Like / Bookmark)
  const loadingChildHtml = renderToStaticMarkup(
    React.createElement(Button, { variant: "secondary", size: "sm", loading: true }, "Like (2)")
  );
  assert.match(loadingChildHtml, /\sdisabled(?:="")?/);
  assert.match(loadingChildHtml, /aria-busy="true"/);
  assert.match(loadingChildHtml, /<span class="btn-spinner" aria-hidden="true"><\/span>/);
  assert.match(loadingChildHtml, />Like \(2\)</);

  // 4. disabled=true without loading disables button without spinner or aria-busy
  const disabledOnlyHtml = renderToStaticMarkup(
    React.createElement(Button, { disabled: true }, "Submit")
  );
  assert.match(disabledOnlyHtml, /\sdisabled(?:="")?/);
  assert.doesNotMatch(disabledOnlyHtml, /aria-busy=/);
  assert.doesNotMatch(disabledOnlyHtml, /btn-spinner/);

  // 5. Link (`to` prop) preserves router navigation and NEVER emits invalid HTML disabled attribute
  const linkIdleHtml = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(Button, { to: "/blogs", variant: "secondary" }, "Explore")
    )
  );
  assert.match(linkIdleHtml, /<a\s[^>]*href="\/blogs"/);
  assert.doesNotMatch(linkIdleHtml, /\sdisabled(?:=|[\s>])/);
  assert.doesNotMatch(linkIdleHtml, /aria-disabled=/);

  const linkLoadingHtml = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(
        Button,
        { to: "/blogs", loading: true, loadingText: "Opening..." },
        "Explore"
      )
    )
  );
  assert.match(linkLoadingHtml, /<a\s[^>]*href="\/blogs"/);
  assert.doesNotMatch(linkLoadingHtml, /\sdisabled(?:=|[\s>])/);
  assert.match(linkLoadingHtml, /aria-disabled="true"/);
  assert.match(linkLoadingHtml, /aria-busy="true"/);
  assert.match(linkLoadingHtml, /class="[^"]*\bis-disabled\b[^"]*"/);
  assert.match(linkLoadingHtml, /<span class="btn-spinner" aria-hidden="true"><\/span>/);
  assert.match(linkLoadingHtml, />Opening\.\.\.</);

  // 6. Verify Button.jsx click guard for disabled Link
  const buttonSrc = readSrc("../src/components/common/Button.jsx");
  assert.match(buttonSrc, /if\s*\(isDisabled\)\s*\{\s*event\.preventDefault\(\);\s*return;\s*\}/s);

  // 7. CSS & reduced-motion + mobile touch-target preservation
  const componentsCss = readSrc("../src/styles/components.css");
  const globalCss = readSrc("../src/styles/global.css");
  assert.match(componentsCss, /\.btn:disabled,\s*\.btn\.is-disabled\s*\{/);
  assert.match(componentsCss, /\.btn-loading\s*\{\s*cursor:\s*progress;\s*\}/s);
  assert.match(
    componentsCss,
    /\.btn-spinner\s*\{[^}]*border:\s*2px solid currentColor;[^}]*border-right-color:\s*transparent;[^}]*animation:\s*spin/s
  );
  assert.match(componentsCss, /\.btn-sm\s*\{[^}]*min-height:\s*44px;/s);
  assert.match(componentsCss, /\.btn-md\s*\{[^}]*min-height:\s*44px;/s);
  assert.match(componentsCss, /\.btn-lg\s*\{[^}]*min-height:\s*48px;/s);
  assert.match(
    globalCss,
    /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*\.btn-spinner\s*\{\s*animation:\s*none;\s*\}/s
  );

  // 8. Adoption & double-submission protection across reviewed call sites
  const callSites = [
    ["../src/pages/auth/LoginPage.jsx", /loading=\{isSubmitting\}/, /loadingText="Logging in\.\.\."/, /if\s*\(isSubmitting\)\s*return;/],
    ["../src/pages/auth/RegisterPage.jsx", /loading=\{isSubmitting\}/, /loadingText="Creating account\.\.\."/, /if\s*\(isSubmitting\)\s*return;/],
    ["../src/pages/auth/ForgotPasswordPage.jsx", /loading=\{isSubmitting\}/, /loadingText="Submitting Request\.\.\."/, /if\s*\(isSubmitting\)\s*return;/],
    ["../src/pages/auth/ResetPasswordPage.jsx", /loading=\{isSubmitting\}/, /loadingText="Resetting Password\.\.\."/, /if\s*\(isSubmitting \|\| successMessage\)\s*return;/],
    ["../src/pages/public/ContactPage.jsx", /loading=\{isSubmitting\}/, /loadingText="Sending\.\.\."/, /if\s*\(isSubmitting\)\s*return;/],
    ["../src/pages/dashboard/ProfilePage.jsx", /loading=\{isSaving\}/, /loadingText="Saving Profile\.\.\."/, /isSaving/],
    ["../src/pages/dashboard/ProfilePage.jsx", /loading=\{isChangingPassword\}/, /loadingText="Updating Password\.\.\."/, /isChangingPassword/],
    ["../src/components/dashboard/BlogForm.jsx", /loading=\{isSubmitting\}/, /loadingText="Saving\.\.\."/, /submitLockRef\.current/],
    ["../src/components/dashboard/BlogForm.jsx", /loading=\{isSubmitting\}/, /loadingText="Submitting\.\.\."/, /isSubmitting/],
    ["../src/pages/public/BlogDetailsPage.jsx", /loading=\{isLikePending\}/, /aria-pressed=\{liked\}/, /if\s*\(isLikePending\)\s*return;/],
    ["../src/pages/public/BlogDetailsPage.jsx", /loading=\{isBookmarkPending\}/, /aria-pressed=\{bookmarked\}/, /if\s*\(isBookmarkPending\)\s*return;/],
    ["../src/pages/public/BlogDetailsPage.jsx", /loading=\{isSubmittingComment\}/, /loadingText="Posting\.\.\."/, /isSubmittingComment/],
    ["../src/components/blog/CommentCard.jsx", /loading=\{isBusy\}/, /loadingText="Saving\.\.\."/, /disabled=\{isBusy\}/],
  ];

  for (const [relPath, loadingRe, extraRe, guardRe] of callSites) {
    const content = readSrc(relPath);
    assert.match(content, loadingRe, `${relPath} must pass loading prop to Button`);
    assert.match(content, extraRe, `${relPath} missing expected Button prop`);
    assert.match(content, guardRe, `${relPath} missing double-submission guard`);
  }

  console.log("ALL FRONTEND STEP 6 UNIFIED BUTTON LOADING-STATE TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND STEP 6 BUTTON LOADING TEST FAILED:", err);
  process.exit(1);
});
