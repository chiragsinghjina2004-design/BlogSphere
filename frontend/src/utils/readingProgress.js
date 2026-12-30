/**
 * Computes reading progress (0..100) scoped to the `.article-prose` reading region.
 * Returns 0 before the reader enters prose, scales proportionally across prose,
 * reaches 100 when the prose bottom reaches the viewport bottom edge, and holds 100 below.
 */
export function calculateReadingProgress({
  proseTop,
  proseBottom,
  proseHeight,
  scrollY,
  viewportHeight,
  navbarHeight = 68,
}) {
  if (
    !Number.isFinite(proseTop) ||
    !Number.isFinite(proseBottom) ||
    !Number.isFinite(proseHeight) ||
    !Number.isFinite(scrollY) ||
    !Number.isFinite(viewportHeight) ||
    proseHeight <= 0 ||
    viewportHeight <= 0
  ) {
    return 0;
  }

  const safeScrollY = Math.max(0, scrollY);
  const safeNavbarHeight =
    Number.isFinite(navbarHeight) && navbarHeight >= 0 ? navbarHeight : 0;

  const proseTopDocY = safeScrollY + proseTop;
  const proseBottomDocY = safeScrollY + proseBottom;
  const endScrollY = proseBottomDocY - viewportHeight;

  if (safeScrollY >= endScrollY) {
    return 100;
  }

  const anchorStartY = Math.max(0, proseTopDocY - safeNavbarHeight);
  const startScrollY =
    endScrollY > anchorStartY
      ? anchorStartY
      : Math.max(0, proseTopDocY - viewportHeight);

  if (safeScrollY <= startScrollY) {
    return 0;
  }

  const span = endScrollY - startScrollY;
  if (span <= 0) {
    return 100;
  }

  const raw = ((safeScrollY - startScrollY) / span) * 100;
  return Math.min(100, Math.max(0, Math.round(raw)));
}

/**
 * Reads `--navbar-height` from root CSS custom properties with a safe px fallback.
 */
export function getNavbarHeightPx(fallback = 68) {
  if (
    typeof window === "undefined" ||
    typeof document === "undefined" ||
    typeof window.getComputedStyle !== "function"
  ) {
    return fallback;
  }

  const raw = window
    .getComputedStyle(document.documentElement)
    .getPropertyValue("--navbar-height")
    .trim();
  const parsed = Number.parseFloat(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}
