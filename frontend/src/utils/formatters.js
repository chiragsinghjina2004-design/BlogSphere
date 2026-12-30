/**
 * Formats an ISO date string into a readable editorial date (e.g., "Nov 18, 2026").
 */
export function formatDate(dateString) {
  if (!dateString) return "";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return dateString;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * Generates a URL-friendly slug from a title string.
 */
export function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

/**
 * Formats numbers compactly for UI display (e.g., 12400 -> "12.4k").
 */
export function formatCompactNumber(value) {
  const num = Number(value) || 0;
  if (num >= 1000) {
    return `${(num / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  }
  return String(num);
}

/**
 * Derives uppercase initials from a user's display name (e.g., "Chirag Singh Jina" -> "CSJ").
 */
export function getUserInitials(name, fallback = "U") {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) {
    return fallback;
  }

  return parts
    .slice(0, 3)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

/**
 * Validates that a string is a safe absolute HTTP or HTTPS URL
 * with no internal whitespace or control characters.
 */
export function isValidHttpUrl(value) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed || /[\s\u0000-\u001F\u007F]/.test(trimmed)) {
    return false;
  }

  try {
    const parsed = new URL(trimmed);
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      Boolean(parsed.hostname)
    );
  } catch {
    return false;
  }
}

/**
 * Checks whether a cover image source is one of BlogSphere's bundled pastel SVG illustrations.
 */
export function isCoverIllustration(coverSrc) {
  if (typeof coverSrc !== "string") return false;
  const trimmed = coverSrc.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith("data:image/svg+xml") ||
    /\/covers\/cover-[a-z0-9-]+\.svg$/i.test(trimmed)
  );
}

/**
 * Computes a safe browser document.title for article detail views.
 */
export function getArticleDocumentTitle({
  title,
  isLoading = false,
  notFound = false,
  loadError = "",
  isMatching = false,
} = {}) {
  if (notFound) {
    return "Article Not Found | BlogSphere";
  }
  if (loadError || isLoading || !isMatching) {
    return "Article | BlogSphere";
  }
  const trimmedTitle = typeof title === "string" ? title.trim() : "";
  return trimmedTitle ? `${trimmedTitle} | BlogSphere` : "Article | BlogSphere";
}

/**
 * Computes a safe browser document.title for author profile views.
 */
export function getAuthorDocumentTitle({
  name,
  isLoading = false,
  notFound = false,
  errorMessage = "",
  isMatching = false,
} = {}) {
  if (notFound) {
    return "Author Not Found | BlogSphere";
  }
  if (errorMessage || isLoading || !isMatching) {
    return "Author Profile | BlogSphere";
  }
  const trimmedName = typeof name === "string" ? name.trim() : "";
  return trimmedName ? `${trimmedName} | BlogSphere` : "Author Profile | BlogSphere";
}
