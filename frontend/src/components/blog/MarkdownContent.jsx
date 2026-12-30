import { Fragment } from "react";
import {
  parseMarkdownBlocks,
  parseMarkdownInline,
} from "../../utils/markdown";

const HEADING_TAGS = ["h2", "h3", "h4", "h5", "h6"];

function renderInlineTokens(tokens, keyPrefix) {
  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (token.type) {
      case "strong":
        return (
          <strong key={key}>
            {renderInlineTokens(token.children, key)}
          </strong>
        );
      case "em":
        return (
          <em key={key}>
            {renderInlineTokens(token.children, key)}
          </em>
        );
      case "code":
        return (
          <code key={key} className="article-inline-code">
            {token.value}
          </code>
        );
      case "link":
        return (
          <a
            key={key}
            href={token.href}
            target={token.isExternal ? "_blank" : undefined}
            rel={token.isExternal ? "noopener noreferrer" : undefined}
          >
            {renderInlineTokens(token.children, key)}
          </a>
        );
      case "text":
      default:
        return <Fragment key={key}>{token.value}</Fragment>;
    }
  });
}

function renderInlineText(text, keyPrefix) {
  return renderInlineTokens(parseMarkdownInline(text), keyPrefix);
}

/**
 * Safely renders article Markdown as React elements without raw HTML injection.
 * Maps Markdown headings #..###### to h2..h6 to preserve the article h1 landmark.
 */
function MarkdownContent({ content }) {
  const blocks = parseMarkdownBlocks(content);
  if (blocks.length === 0) {
    return null;
  }

  return blocks.map((block, idx) => {
    const blockKey = `md-block-${idx}`;

    switch (block.type) {
      case "heading": {
        const clampedOffset = Math.min(Math.max(block.level - 1, 0), HEADING_TAGS.length - 1);
        const HeadingTag = HEADING_TAGS[clampedOffset];
        return (
          <HeadingTag key={blockKey}>
            {renderInlineText(block.text, blockKey)}
          </HeadingTag>
        );
      }

      case "list": {
        const ListTag = block.ordered ? "ol" : "ul";
        return (
          <ListTag key={blockKey}>
            {block.items.map((item, itemIdx) => {
              const itemKey = `${blockKey}-item-${itemIdx}`;
              return (
                <li key={itemKey}>
                  {renderInlineText(item, itemKey)}
                </li>
              );
            })}
          </ListTag>
        );
      }

      case "blockquote":
        return (
          <blockquote key={blockKey}>
            <p>{renderInlineText(block.text, blockKey)}</p>
          </blockquote>
        );

      case "code":
        return (
          <pre
            key={blockKey}
            className="article-code-block"
            data-language={block.lang || undefined}
          >
            <code>{block.code}</code>
          </pre>
        );

      case "hr":
        return <hr key={blockKey} />;

      case "paragraph":
      default:
        return (
          <p key={blockKey}>
            {renderInlineText(block.text, blockKey)}
          </p>
        );
    }
  });
}

export default MarkdownContent;
