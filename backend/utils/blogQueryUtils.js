const MAX_SEARCH_LENGTH = 100;
const MAX_TAG_LENGTH = 50;
const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 9;
const MAX_LIMIT = 50;
const ALLOWED_SORT_OPTIONS = ["newest", "oldest", "popular", "mostViewed"];

/**
 * Escapes special regex metacharacters so user search terms are treated safely.
 */
function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Parses and validates a positive integer query parameter.
 */
function parsePositiveInt(rawValue, fallback, fieldName) {
  if (rawValue === undefined || rawValue === "") {
    return fallback;
  }

  if (typeof rawValue !== "string" || !/^\d+$/.test(rawValue.trim())) {
    const err = new Error(`${fieldName} must be a positive integer.`);
    err.statusCode = 400;
    throw err;
  }

  const parsed = Number.parseInt(rawValue.trim(), 10);
  if (parsed < 1) {
    const err = new Error(`${fieldName} must be at least 1.`);
    err.statusCode = 400;
    throw err;
  }

  return parsed;
}

module.exports = {
  MAX_SEARCH_LENGTH,
  MAX_TAG_LENGTH,
  DEFAULT_PAGE,
  DEFAULT_LIMIT,
  MAX_LIMIT,
  ALLOWED_SORT_OPTIONS,
  escapeRegex,
  parsePositiveInt,
};
