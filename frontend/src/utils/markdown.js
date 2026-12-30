import { isValidHttpUrl } from "./formatters.js";

/**
 * Supported Markdown scope for BlogSphere articles:
 * - Block elements: ATX headings (#..###### mapped to h2..h6), paragraphs,
 *   unordered lists (- / * / +), ordered lists (1.), blockquotes (>),
 *   fenced code blocks (```lang ... ```), horizontal rules (--- / *** / ___).
 * - Inline elements: inline code (`code`), bold (**bold** / __bold__),
 *   italic (*italic* / _italic_), and links ([label](url)).
 *
 * Raw HTML is never parsed or injected as HTML; any HTML tags in article
 * text or code blocks are emitted strictly as plain React text nodes.
 */

const UNSAFE_SCHEME_PATTERN = /^(javascript|data|vbscript|file|blob):/i;
const SAFE_RELATIVE_PATH_PATTERN = /^\/(?!\/)[^\s\u0000-\u001F\u007F]*$/;
const SAFE_HASH_PATTERN = /^#[a-zA-Z0-9_-]+$/;

/**
 * Validates a Markdown link URL strictly.
 * Allows only validated http/https URLs, single-slash relative paths, or #anchors.
 */
export function validateMarkdownUrl(rawUrl) {
  if (typeof rawUrl !== "string") {
    return { safe: false, href: "", isExternal: false };
  }

  const trimmed = rawUrl.trim();
  if (!trimmed || /[\u0000-\u001F\u007F]/.test(trimmed)) {
    return { safe: false, href: "", isExternal: false };
  }

  const compact = trimmed.replace(/\s+/g, "");
  if (UNSAFE_SCHEME_PATTERN.test(compact)) {
    return { safe: false, href: "", isExternal: false };
  }

  if (SAFE_RELATIVE_PATH_PATTERN.test(trimmed) || SAFE_HASH_PATTERN.test(trimmed)) {
    return { safe: true, href: trimmed, isExternal: false };
  }

  if (isValidHttpUrl(trimmed)) {
    return { safe: true, href: trimmed, isExternal: true };
  }

  return { safe: false, href: "", isExternal: false };
}

function isCodeFenceStart(line) {
  const match = line.match(/^\s{0,3}```([^\s`]*)\s*$/);
  return match ? { lang: match[1] || "" } : null;
}

function isHeadingLine(line) {
  const match = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*$/);
  if (!match) return null;
  return { level: match[1].length, text: match[2].trim() };
}

function isHrLine(line) {
  return /^\s{0,3}(?:---+|___+|\*\*\*+)\s*$/.test(line);
}

function isBlockquoteLine(line) {
  const match = line.match(/^\s{0,3}>\s?(.*)$/);
  return match ? match[1] : null;
}

function isUnorderedListLine(line) {
  const match = line.match(/^\s{0,3}[-*+]\s+(.+)$/);
  return match ? match[1].trim() : null;
}

function isOrderedListLine(line) {
  const match = line.match(/^\s{0,3}\d+\.\s+(.+)$/);
  return match ? match[1].trim() : null;
}

function startsSpecialBlock(line) {
  return Boolean(
    isCodeFenceStart(line) ||
      isHeadingLine(line) ||
      isHrLine(line) ||
      isBlockquoteLine(line) !== null ||
      isUnorderedListLine(line) !== null ||
      isOrderedListLine(line) !== null
  );
}

/**
 * Parses Markdown string into a structured block AST.
 */
export function parseMarkdownBlocks(markdown) {
  if (typeof markdown !== "string" || !markdown.trim()) {
    return [];
  }

  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i += 1;
      continue;
    }

    const fence = isCodeFenceStart(line);
    if (fence) {
      const codeLines = [];
      i += 1;
      while (i < lines.length && !/^\s{0,3}```\s*$/.test(lines[i])) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) {
        i += 1; // consume closing ```
      }
      blocks.push({
        type: "code",
        lang: fence.lang,
        code: codeLines.join("\n"),
      });
      continue;
    }

    const heading = isHeadingLine(line);
    if (heading) {
      blocks.push({
        type: "heading",
        level: heading.level,
        text: heading.text,
      });
      i += 1;
      continue;
    }

    if (isHrLine(line)) {
      blocks.push({ type: "hr" });
      i += 1;
      continue;
    }

    const quoteStart = isBlockquoteLine(line);
    if (quoteStart !== null) {
      const quoteLines = [];
      while (i < lines.length) {
        const quoted = isBlockquoteLine(lines[i]);
        if (quoted === null) break;
        if (quoted.trim()) quoteLines.push(quoted.trim());
        i += 1;
      }
      if (quoteLines.length > 0) {
        blocks.push({
          type: "blockquote",
          text: quoteLines.join(" "),
        });
      }
      continue;
    }

    const ulItem = isUnorderedListLine(line);
    if (ulItem !== null) {
      const items = [];
      while (i < lines.length) {
        const itemText = isUnorderedListLine(lines[i]);
        if (itemText === null) break;
        items.push(itemText);
        i += 1;
      }
      blocks.push({ type: "list", ordered: false, items });
      continue;
    }

    const olItem = isOrderedListLine(line);
    if (olItem !== null) {
      const items = [];
      while (i < lines.length) {
        const itemText = isOrderedListLine(lines[i]);
        if (itemText === null) break;
        items.push(itemText);
        i += 1;
      }
      blocks.push({ type: "list", ordered: true, items });
      continue;
    }

    const paraLines = [];
    while (i < lines.length && lines[i].trim() && !startsSpecialBlock(lines[i])) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    if (paraLines.length > 0) {
      blocks.push({
        type: "paragraph",
        text: paraLines.join(" "),
      });
    }
  }

  return blocks;
}

const ESCAPABLE_CHARS = new Set(["\\", "`", "*", "_", "[", "]", "(", ")", "#", "-"]);
const MAX_INLINE_DEPTH = 3;

function pushText(tokens, value) {
  if (!value) return;
  const last = tokens[tokens.length - 1];
  if (last && last.type === "text") {
    last.value += value;
  } else {
    tokens.push({ type: "text", value });
  }
}

function isWordBoundary(char) {
  return Boolean(char) && /[a-zA-Z0-9]/.test(char);
}

/**
 * Linear left-to-right inline Markdown scanner with bounded recursion.
 */
export function parseMarkdownInline(text, depth = 0) {
  if (typeof text !== "string" || !text) {
    return [];
  }
  if (depth >= MAX_INLINE_DEPTH) {
    return [{ type: "text", value: text }];
  }

  const tokens = [];
  let i = 0;

  while (i < text.length) {
    const ch = text[i];

    // 1. Escaped special characters
    if (ch === "\\" && i + 1 < text.length && ESCAPABLE_CHARS.has(text[i + 1])) {
      pushText(tokens, text[i + 1]);
      i += 2;
      continue;
    }

    // 2. Inline code `...`
    if (ch === "`") {
      const endIdx = text.indexOf("`", i + 1);
      if (endIdx !== -1 && endIdx > i + 1) {
        tokens.push({ type: "code", value: text.slice(i + 1, endIdx) });
        i = endIdx + 1;
        continue;
      }
    }

    // 3. Links [label](url)
    if (ch === "[") {
      const closeBracket = text.indexOf("]", i + 1);
      if (
        closeBracket !== -1 &&
        text[closeBracket + 1] === "(" &&
        closeBracket > i + 1
      ) {
        const closeParen = text.indexOf(")", closeBracket + 2);
        if (closeParen !== -1) {
          const label = text.slice(i + 1, closeBracket);
          const rawUrl = text.slice(closeBracket + 2, closeParen);
          const checked = validateMarkdownUrl(rawUrl);

          if (checked.safe) {
            tokens.push({
              type: "link",
              href: checked.href,
              isExternal: checked.isExternal,
              children: parseMarkdownInline(label, depth + 1),
            });
          } else {
            // Unsafe or invalid URL: render label text only (no clickable anchor)
            const fallbackTokens = parseMarkdownInline(label, depth + 1);
            for (const item of fallbackTokens) {
              if (item.type === "text") {
                pushText(tokens, item.value);
              } else {
                tokens.push(item);
              }
            }
          }
          i = closeParen + 1;
          continue;
        }
      }
    }

    // 4. Strong **...** or __...__
    if (
      (ch === "*" && text[i + 1] === "*") ||
      (ch === "_" && text[i + 1] === "_")
    ) {
      const delimiter = ch + ch;
      const closeIdx = text.indexOf(delimiter, i + 2);
      if (closeIdx !== -1 && closeIdx > i + 2) {
        const inner = text.slice(i + 2, closeIdx);
        if (inner.trim()) {
          tokens.push({
            type: "strong",
            children: parseMarkdownInline(inner, depth + 1),
          });
          i = closeIdx + 2;
          continue;
        }
      }
    }

    // 5. Emphasis *...* or _..._ (avoid splitting snake_case words on _)
    if (ch === "*" || ch === "_") {
      const prevChar = i > 0 ? text[i - 1] : "";
      if (ch === "_" && isWordBoundary(prevChar)) {
        pushText(tokens, ch);
        i += 1;
        continue;
      }

      let searchFrom = i + 1;
      let closeIdx = -1;
      while (searchFrom < text.length) {
        const candidate = text.indexOf(ch, searchFrom);
        if (candidate === -1) break;
        if (text[candidate + 1] === ch) {
          searchFrom = candidate + 2;
          continue;
        }
        if (ch === "_" && isWordBoundary(text[candidate + 1])) {
          searchFrom = candidate + 1;
          continue;
        }
        closeIdx = candidate;
        break;
      }

      if (closeIdx !== -1 && closeIdx > i + 1) {
        const inner = text.slice(i + 1, closeIdx);
        if (inner.trim() && !inner.startsWith(" ") && !inner.endsWith(" ")) {
          tokens.push({
            type: "em",
            children: parseMarkdownInline(inner, depth + 1),
          });
          i = closeIdx + 1;
          continue;
        }
      }
    }

    pushText(tokens, ch);
    i += 1;
  }

  return tokens;
}
