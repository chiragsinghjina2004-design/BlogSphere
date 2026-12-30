/**
 * Validates that a non-empty string is an absolute HTTP or HTTPS URL
 * with no internal whitespace or control characters.
 */
function isValidHttpUrl(value) {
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
 * Validates an optional URL field: accepts empty strings (after trimming),
 * enforces maxLength, and permits only safe HTTP/HTTPS schemes.
 */
function validateOptionalHttpUrl(
  rawValue,
  { label = "URL", maxLength = 500 } = {}
) {
  if (rawValue === undefined || rawValue === null) {
    return { value: "", error: "" };
  }

  if (typeof rawValue !== "string") {
    return { value: "", error: `${label} must be a URL string.` };
  }

  const trimmed = rawValue.trim();
  if (!trimmed) {
    return { value: "", error: "" };
  }

  if (trimmed.length > maxLength) {
    return {
      value: "",
      error: `${label} cannot exceed ${maxLength} characters.`,
    };
  }

  if (!isValidHttpUrl(trimmed)) {
    return {
      value: "",
      error: `${label} must be a valid HTTP or HTTPS URL.`,
    };
  }

  return { value: trimmed, error: "" };
}

module.exports = {
  isValidHttpUrl,
  validateOptionalHttpUrl,
};
