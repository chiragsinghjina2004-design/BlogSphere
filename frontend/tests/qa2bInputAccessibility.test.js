import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { build } from "esbuild";
import * as formatters from "../src/utils/formatters.js";
import * as a11y from "../src/utils/a11y.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function compileCjsModule(relPath, deps) {
  const result = await build({
    entryPoints: [path.resolve(__dirname, relPath)],
    bundle: false,
    write: false,
    format: "cjs",
    jsx: "transform",
    jsxFactory: "React.createElement",
    jsxFragment: "React.Fragment",
    platform: "node",
  });

  const mod = { exports: {} };
  const fakeRequire = (specifier) => {
    if (specifier in deps) return deps[specifier];
    throw new Error(`Unexpected require in ${relPath}: ${specifier}`);
  };

  new Function("React", "module", "exports", "require", result.outputFiles[0].text)(
    React,
    mod,
    mod.exports,
    fakeRequire
  );
  return mod.exports.default;
}

async function runTests() {
  console.log("Running QA-2B Input Accessibility & Password Toggle Tests...");

  const Input = await compileCjsModule("../src/components/common/Input.jsx", {
    react: React,
  });
  const Textarea = await compileCjsModule("../src/components/common/Textarea.jsx", {
    react: React,
  });
  const Icon = await compileCjsModule("../src/components/common/Icon.jsx", {
    react: React,
  });
  const Button = await compileCjsModule("../src/components/common/Button.jsx", {
    react: React,
    "react-router-dom": await import("react-router-dom"),
  });
  const BlogForm = await compileCjsModule(
    "../src/components/dashboard/BlogForm.jsx",
    {
      react: React,
      "../../services/blogService": {
        fetchCategories: async () => [],
      },
      "../../utils/formatters": formatters,
      "../../utils/a11y": a11y,
      "../common/Button": Button,
      "../common/Icon": Icon,
      "../common/Input": Input,
      "../common/Textarea": Textarea,
    }
  );
  const RegisterPage = await compileCjsModule(
    "../src/pages/auth/RegisterPage.jsx",
    {
      react: React,
      "react-router-dom": await import("react-router-dom"),
      "../../hooks/useAuth": {
        useAuth: () => ({
          register: async () => ({}),
          isAuthenticated: false,
          user: null,
          isAuthLoading: false,
        }),
      },
      "../../utils/a11y": a11y,
      "../../components/common/Button": Button,
      "../../components/common/Icon": Icon,
      "../../components/common/Input": Input,
    }
  );

  // 1. Required Input forwards native required, aria-required="true", and htmlFor/id
  const reqInputHtml = renderToStaticMarkup(
    React.createElement(Input, {
      id: "qa-email",
      label: "Email",
      type: "email",
      required: true,
    })
  );
  assert.match(reqInputHtml, /<label for="qa-email"[^>]*>Email<span class="form-required">\*<\/span><\/label>/);
  assert.match(reqInputHtml, /<input[^>]*id="qa-email"[^>]*required=""/);
  assert.match(reqInputHtml, /<input[^>]*id="qa-email"[^>]*aria-required="true"/);

  // 2. Optional Input omits required and aria-required
  const optInputHtml = renderToStaticMarkup(
    React.createElement(Input, {
      id: "qa-website",
      label: "Website",
      type: "url",
    })
  );
  assert.match(optInputHtml, /<label for="qa-website"[^>]*>Website<\/label>/);
  assert.doesNotMatch(optInputHtml, /\brequired\b/);
  assert.doesNotMatch(optInputHtml, /aria-required/);

  // 3. Required Textarea forwards native required, aria-required="true", and htmlFor/id
  const reqTextareaHtml = renderToStaticMarkup(
    React.createElement(Textarea, {
      id: "qa-message",
      label: "Message",
      required: true,
    })
  );
  assert.match(reqTextareaHtml, /<label for="qa-message"[^>]*>Message<span class="form-required">\*<\/span><\/label>/);
  assert.match(reqTextareaHtml, /<textarea[^>]*id="qa-message"[^>]*required=""/);
  assert.match(reqTextareaHtml, /<textarea[^>]*id="qa-message"[^>]*aria-required="true"/);

  // 4. Optional Textarea remains optional
  const optTextareaHtml = renderToStaticMarkup(
    React.createElement(Textarea, {
      id: "qa-bio",
      label: "Short Bio",
    })
  );
  assert.match(optTextareaHtml, /<label for="qa-bio"[^>]*>Short Bio<\/label>/);
  assert.doesNotMatch(optTextareaHtml, /\brequired\b/);
  assert.doesNotMatch(optTextareaHtml, /aria-required/);

  // 5. Disabled password Input disables BOTH input and visibility toggle button
  const disabledPasswordHtml = renderToStaticMarkup(
    React.createElement(Input, {
      id: "qa-reset-pw",
      label: "New Password",
      type: "password",
      showPasswordToggle: true,
      disabled: true,
      required: true,
    })
  );
  assert.match(disabledPasswordHtml, /<input[^>]*id="qa-reset-pw"[^>]*disabled=""/);
  assert.match(
    disabledPasswordHtml,
    /<button type="button" class="input-trailing-btn" disabled="" aria-label="Show password" aria-pressed="false">Show<\/button>/
  );

  // 6, 7, 8. Enabled password toggle remains interactive, uses type="button", accessible name & aria-pressed
  const enabledPasswordHtml = renderToStaticMarkup(
    React.createElement(Input, {
      id: "qa-login-pw",
      label: "Password",
      type: "password",
      showPasswordToggle: true,
      required: true,
    })
  );
  assert.doesNotMatch(enabledPasswordHtml, /<input[^>]*disabled/);
  assert.doesNotMatch(enabledPasswordHtml, /<button[^>]*disabled/);
  assert.match(
    enabledPasswordHtml,
    /<button type="button" class="input-trailing-btn" aria-label="Show password" aria-pressed="false">Show<\/button>/
  );

  // 9. Error and hint associations remain correct (aria-invalid & aria-describedby)
  const errorInputHtml = renderToStaticMarkup(
    React.createElement(Input, {
      id: "qa-err",
      label: "Title",
      error: "Title is required.",
      required: true,
    })
  );
  assert.match(errorInputHtml, /aria-invalid="true"/);
  assert.match(errorInputHtml, /aria-describedby="qa-err-error"/);
  assert.match(errorInputHtml, /<span id="qa-err-error" class="form-error" role="alert">Title is required\.<\/span>/);

  const hintTextareaHtml = renderToStaticMarkup(
    React.createElement(Textarea, {
      id: "qa-hint",
      label: "Notes",
      hint: "10-3000 characters.",
    })
  );
  assert.doesNotMatch(hintTextareaHtml, /aria-invalid/);
  assert.match(hintTextareaHtml, /aria-describedby="qa-hint-hint"/);
  assert.match(hintTextareaHtml, /<span id="qa-hint-hint" class="form-hint">10-3000 characters\.<\/span>/);

  // 10 & 12. BlogForm Category <select> has required, aria-required="true", and htmlFor label association
  const blogFormHtml = renderToStaticMarkup(React.createElement(BlogForm, {}));
  assert.match(blogFormHtml, /<label for="blog-category"[^>]*>Category<span class="form-required">\*<\/span><\/label>/);
  assert.match(blogFormHtml, /<select id="blog-category"[^>]*required=""[^>]*aria-required="true"/);
  assert.match(blogFormHtml, /<input id="blog-title"[^>]*required=""[^>]*aria-required="true"/);
  assert.match(blogFormHtml, /<textarea id="blog-excerpt"[^>]*required=""[^>]*aria-required="true"/);
  assert.match(blogFormHtml, /<textarea id="blog-content"[^>]*required=""[^>]*aria-required="true"/);

  // 11 & 12. RegisterPage Terms checkbox has required, aria-required="true", and htmlFor label association
  const registerHtml = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(RegisterPage, null)
    )
  );
  assert.match(registerHtml, /<label for="reg-terms" class="checkbox-label">/);
  assert.match(
    registerHtml,
    /<input id="reg-terms" type="checkbox"[^>]*required=""[^>]*aria-required="true"/
  );
  assert.match(registerHtml, /<input id="reg-name"[^>]*required=""[^>]*aria-required="true"/);
  assert.match(
    registerHtml,
    /<input id="reg-password"[^>]*required=""[^>]*aria-required="true"[^>]*aria-describedby="reg-password-hint"[^>]*placeholder="At least 8 characters \(letter \+ number\)"/
  );
  assert.match(
    registerHtml,
    /<span id="reg-password-hint" class="form-hint">Use 8–128 characters with at least one letter and one number\.<\/span>/
  );

  // Verify disabled CSS states exist in components.css
  const componentsCss = readSrc("../src/styles/components.css");
  assert.match(componentsCss, /\.input-trailing-btn:hover:not\(:disabled\)\s*\{/);
  assert.match(
    componentsCss,
    /\.input-trailing-btn:disabled\s*\{[^}]*opacity:\s*0\.55;[^}]*cursor:\s*not-allowed;/s
  );

  console.log("All QA-2B Input Accessibility & Password Toggle tests PASSED.");
}

runTests().catch((error) => {
  console.error(error);
  process.exit(1);
});
