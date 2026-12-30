import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { build } from "esbuild";
import * as markdownUtils from "../src/utils/markdown.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function loadMarkdownContentComponent() {
  const result = await build({
    entryPoints: [
      path.resolve(__dirname, "../src/components/blog/MarkdownContent.jsx"),
    ],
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
    if (specifier === "react") return React;
    if (specifier === "../../utils/markdown") return markdownUtils;
    throw new Error(`Unexpected require: ${specifier}`);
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
  console.log("Running QA-2A Safe Article Markdown Rendering Tests...");
  const MarkdownContent = await loadMarkdownContentComponent();
  const renderMd = (content) =>
    renderToStaticMarkup(React.createElement(MarkdownContent, { content }));

  // 1. Heading mapping preserves page h1 (# -> h2, ## -> h3, ### -> h4, ###### -> h6)
  const headingHtml = renderMd(
    "# Top Heading\n\n## Section\n\n### Subsection\n\n###### Deep Heading"
  );
  assert.match(headingHtml, /^<h2>Top Heading<\/h2><h3>Section<\/h3><h4>Subsection<\/h4><h6>Deep Heading<\/h6>$/);
  assert.doesNotMatch(headingHtml, /<h1>/);

  // 2. Plain-text backward compatibility (paragraphs separated by blank lines, single newline wrap)
  const plainTextArticle = [
    "Modular Express applications stay predictable when routes focus solely on middleware wiring.",
    "",
    "Centralizing error handling\nkeeps responses consistent.",
  ].join("\n");
  const plainHtml = renderMd(plainTextArticle);
  assert.equal(
    plainHtml,
    "<p>Modular Express applications stay predictable when routes focus solely on middleware wiring.</p>" +
      "<p>Centralizing error handling keeps responses consistent.</p>"
  );

  // 3. Bold, italic, inline code, and snake_case safety
  const inlineHtml = renderMd(
    "Use **bold text** and *italic text* or __strong__ and _emphasis_, while keeping snake_case_identifier and `inline_code` intact."
  );
  assert.match(inlineHtml, /<strong>bold text<\/strong>/);
  assert.match(inlineHtml, /<em>italic text<\/em>/);
  assert.match(inlineHtml, /<strong>strong<\/strong>/);
  assert.match(inlineHtml, /<em>emphasis<\/em>/);
  assert.ok(inlineHtml.includes("snake_case_identifier"));
  assert.match(inlineHtml, /<code class="article-inline-code">inline_code<\/code>/);

  // 4. Unordered and ordered lists
  const listHtml = renderMd(
    "- **Automation:** Reduces repetitive manual work.\n- **Efficiency:** Faster tasks.\n\n1. Learn HTML\n2. Learn CSS"
  );
  assert.match(
    listHtml,
    /^<ul><li><strong>Automation:<\/strong> Reduces repetitive manual work\.<\/li><li><strong>Efficiency:<\/strong> Faster tasks\.<\/li><\/ul><ol><li>Learn HTML<\/li><li>Learn CSS<\/li><\/ol>$/
  );

  // 5. Fenced code blocks escape HTML and ignore Markdown inside code
  const codeBlockMd = [
    "```html",
    "<h1>Hello World</h1>",
    "<p>**Not bold** inside code</p>",
    "```",
  ].join("\n");
  const codeHtml = renderMd(codeBlockMd);
  assert.match(codeHtml, /^<pre class="article-code-block" data-language="html"><code>/);
  assert.ok(codeHtml.includes("&lt;h1&gt;Hello World&lt;/h1&gt;"));
  assert.ok(codeHtml.includes("**Not bold** inside code"));
  assert.doesNotMatch(codeHtml, /<strong>Not bold<\/strong>/);

  // 6. Blockquotes and horizontal rules
  const quoteAndHrHtml = renderMd("> Clarity matters.\n\n---");
  assert.equal(quoteAndHrHtml, "<blockquote><p>Clarity matters.</p></blockquote><hr/>");

  // 7. Valid HTTP/HTTPS and explicit relative links
  const linksHtml = renderMd(
    "Visit [BlogSphere](https://blogsphere.example.com/posts) or [Browse](/blogs) or [Jump](#summary)."
  );
  assert.match(
    linksHtml,
    /<a href="https:\/\/blogsphere\.example\.com\/posts" target="_blank" rel="noopener noreferrer">BlogSphere<\/a>/
  );
  assert.match(linksHtml, /<a href="\/blogs">Browse<\/a>/);
  assert.match(linksHtml, /<a href="#summary">Jump<\/a>/);

  // 8. Malicious HTML and script injection must render strictly as escaped text
  const xssHtml = renderMd(
    "<script>alert('xss')</script>\n\n<img src=\"x\" onerror=\"alert(1)\">\n\n<svg onload=\"alert(1)\">"
  );
  assert.doesNotMatch(xssHtml, /<script/i);
  assert.doesNotMatch(xssHtml, /<img/i);
  assert.doesNotMatch(xssHtml, /<svg/i);
  assert.ok(xssHtml.includes("&lt;script&gt;alert(&#x27;xss&#x27;)&lt;/script&gt;"));
  assert.ok(xssHtml.includes("&lt;img src=&quot;x&quot; onerror=&quot;alert(1)&quot;&gt;"));
  assert.ok(xssHtml.includes("&lt;svg onload=&quot;alert(1)&quot;&gt;"));

  // 9. Unsafe URL schemes rejected (no <a> tag generated)
  const unsafeLinks = [
    "[js](javascript:alert(1))",
    "[upper](JAVASCRIPT:alert(1))",
    "[tab](java\tscript:alert(1))",
    "[data](data:text/html,<script>alert(1)</script>)",
    "[vbs](vbscript:msgbox(1))",
    "[proto-rel](//evil.example.com)",
    "[file](file:///etc/passwd)",
  ].join(" ");
  const unsafeHtml = renderMd(unsafeLinks);
  assert.doesNotMatch(unsafeHtml, /<a\b/i);
  assert.doesNotMatch(unsafeHtml, /href=/i);
  assert.ok(unsafeHtml.includes("js"));
  assert.ok(unsafeHtml.includes("data"));

  // Direct validator unit checks
  assert.deepEqual(markdownUtils.validateMarkdownUrl("javascript:alert(1)"), {
    safe: false,
    href: "",
    isExternal: false,
  });
  assert.deepEqual(markdownUtils.validateMarkdownUrl("https://example.com/a"), {
    safe: true,
    href: "https://example.com/a",
    isExternal: true,
  });
  assert.deepEqual(markdownUtils.validateMarkdownUrl("/blogs?tag=ai"), {
    safe: true,
    href: "/blogs?tag=ai",
    isExternal: false,
  });

  // 10. Empty, whitespace, null, undefined content
  for (const emptyInput of ["", "   \n\n\t ", null, undefined]) {
    assert.equal(renderMd(emptyInput), "");
  }

  // 11. Integration & security source guards
  const detailsSrc = readSrc("../src/pages/public/BlogDetailsPage.jsx");
  const componentSrc = readSrc("../src/components/blog/MarkdownContent.jsx");
  const parserSrc = readSrc("../src/utils/markdown.js");
  const pagesCss = readSrc("../src/styles/pages.css");

  assert.doesNotMatch(detailsSrc, /dangerouslySetInnerHTML/);
  assert.doesNotMatch(componentSrc, /dangerouslySetInnerHTML/);
  assert.doesNotMatch(parserSrc, /dangerouslySetInnerHTML/);
  assert.match(detailsSrc, /<div ref=\{articleProseRef\} className="article-prose">/);
  assert.match(detailsSrc, /<MarkdownContent content=\{blog\.content\} \/>/);
  assert.match(detailsSrc, /<ReadingProgressBar key=\{slug\} targetRef=\{articleProseRef\} \/>/);
  assert.match(pagesCss, /\.article-prose ul\s*\{[^}]*list-style:\s*disc;/s);
  assert.match(pagesCss, /\.article-prose ol\s*\{[^}]*list-style:\s*decimal;/s);
  assert.match(pagesCss, /\.article-prose \.article-code-block\s*\{[^}]*overflow-x:\s*auto;/s);

  console.log("All QA-2A Safe Article Markdown Rendering tests PASSED.");
}

runTests().catch((error) => {
  console.error(error);
  process.exit(1);
});
