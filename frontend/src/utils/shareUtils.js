/**
 * Copies an article URL using the browser Clipboard API without throwing.
 * Never reports copied: true unless navigator.clipboard.writeText resolves.
 */
export async function copyLinkToClipboard(url, clipboard = typeof navigator !== "undefined" ? navigator.clipboard : undefined) {
  if (!url || typeof url !== "string") {
    return {
      copied: false,
      statusMessage: "No article link is available to copy.",
    };
  }

  if (!clipboard || typeof clipboard.writeText !== "function") {
    return {
      copied: false,
      statusMessage: "Automatic copy is unavailable in this browser. Copy the link from your address bar.",
    };
  }

  try {
    await clipboard.writeText(url);
    return {
      copied: true,
      statusMessage: "Link copied to clipboard.",
    };
  } catch {
    return {
      copied: false,
      statusMessage: "Unable to copy link automatically. Please copy the URL from your address bar.",
    };
  }
}
