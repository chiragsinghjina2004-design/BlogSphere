import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  'input:not([disabled]):not([type="hidden"])',
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

function getVisibleFocusableElements(container) {
  if (!container) return [];
  const candidates = Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR));
  return candidates.filter((el) => {
    if (el.hasAttribute("disabled") || el.getAttribute("aria-disabled") === "true") {
      return false;
    }
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") {
      return false;
    }
    return el.offsetParent !== null || el.getClientRects().length > 0;
  });
}

function Modal({
  isOpen,
  title,
  children,
  footer,
  onClose,
  disableClose = false,
}) {
  const titleId = useId();
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const disableCloseRef = useRef(disableClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    disableCloseRef.current = disableClose;
  }, [disableClose]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const rootEl = document.getElementById("root");
    const hasPrevRootInert = Boolean(rootEl && "inert" in rootEl);
    const prevRootInert = hasPrevRootInert ? rootEl.inert : false;
    const prevRootAriaHidden = rootEl ? rootEl.getAttribute("aria-hidden") : null;

    if (rootEl) {
      if (hasPrevRootInert) {
        rootEl.inert = true;
      }
      rootEl.setAttribute("aria-hidden", "true");
    }

    const panel = panelRef.current;
    if (panel) {
      const focusable = getVisibleFocusableElements(panel);
      if (focusable.length > 0) {
        focusable[0].focus();
      } else {
        panel.focus();
      }
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        if (!disableCloseRef.current && onCloseRef.current) {
          onCloseRef.current();
        }
        return;
      }

      if (event.key === "Tab" && panelRef.current) {
        const focusable = getVisibleFocusableElements(panelRef.current);
        if (focusable.length === 0) {
          event.preventDefault();
          panelRef.current.focus();
          return;
        }

        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement;

        if (!panelRef.current.contains(active)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
          return;
        }

        if (event.shiftKey && (active === first || active === panelRef.current)) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && active === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (rootEl) {
        if (hasPrevRootInert) {
          rootEl.inert = prevRootInert;
        }
        if (prevRootAriaHidden === null) {
          rootEl.removeAttribute("aria-hidden");
        } else {
          rootEl.setAttribute("aria-hidden", prevRootAriaHidden);
        }
      }
      if (
        previousFocus &&
        typeof previousFocus.focus === "function" &&
        previousFocus.isConnected !== false
      ) {
        previousFocus.focus();
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const modalContent = (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={() => {
        if (!disableClose && onClose) onClose();
      }}
    >
      <div
        ref={panelRef}
        className="modal-panel"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id={titleId} className="modal-title">
            {title}
          </h2>
          <button
            type="button"
            className="modal-close"
            disabled={disableClose}
            onClick={() => {
              if (!disableClose && onClose) onClose();
            }}
            aria-label="Close modal"
          >
            &times;
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );

  return typeof document !== "undefined" && document.body
    ? createPortal(modalContent, document.body)
    : modalContent;
}

export default Modal;
