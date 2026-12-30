/**
 * Focuses the first visible, enabled form control from an ordered list of field IDs
 * after React finishes committing validation error state to the DOM.
 */
export function focusFirstInvalidField(orderedFieldIds = []) {
  if (typeof document === "undefined" || !Array.isArray(orderedFieldIds) || orderedFieldIds.length === 0) {
    return;
  }

  const runFocus = () => {
    for (const id of orderedFieldIds) {
      if (!id) continue;
      const el = document.getElementById(id);
      if (!el) continue;
      if (el.disabled || el.hasAttribute("disabled") || el.getAttribute("aria-disabled") === "true") {
        continue;
      }
      if (typeof window !== "undefined" && typeof window.getComputedStyle === "function") {
        const style = window.getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden") {
          continue;
        }
      }
      const isVisible =
        el.offsetParent !== null ||
        (typeof el.getClientRects === "function" && el.getClientRects().length > 0);
      if (!isVisible) continue;

      if (typeof el.focus === "function") {
        el.focus();
        return;
      }
    }
  };

  if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
    window.requestAnimationFrame(runFocus);
  } else {
    setTimeout(runFocus, 0);
  }
}
