export const THEME_STORAGE_KEY = "blogsphere_theme";

export function getSavedTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === "light" || saved === "dark" ? saved : null;
  } catch {
    return null;
  }
}

export function getPreferredSystemTheme() {
  try {
    if (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches
    ) {
      return "dark";
    }
  } catch {
    // Ignore matchMedia failures in restricted environments
  }
  return "light";
}

export function resolveInitialTheme() {
  return getSavedTheme() || getPreferredSystemTheme();
}

export function applyThemeToDocument(theme) {
  if (typeof document === "undefined" || !document.documentElement) return;
  const normalized = theme === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", normalized);
  document.documentElement.style.colorScheme = normalized;
}

export function persistTheme(theme) {
  try {
    localStorage.setItem(
      THEME_STORAGE_KEY,
      theme === "dark" ? "dark" : "light"
    );
  } catch {
    // Ignore storage errors in restricted environments
  }
}
