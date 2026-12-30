import { useEffect, useRef, useState } from "react";
import {
  calculateReadingProgress,
  getNavbarHeightPx,
} from "../../utils/readingProgress";

function ReadingProgressBar({ targetRef }) {
  const [progress, setProgress] = useState(0);
  const rafIdRef = useRef(null);

  useEffect(() => {
    if (typeof window === "undefined") {
      return undefined;
    }

    const measure = () => {
      rafIdRef.current = null;
      const targetEl = targetRef?.current;
      if (!targetEl || typeof targetEl.getBoundingClientRect !== "function") {
        setProgress((prev) => (prev === 0 ? prev : 0));
        return;
      }

      const rect = targetEl.getBoundingClientRect();
      const next = calculateReadingProgress({
        proseTop: rect.top,
        proseBottom: rect.bottom,
        proseHeight: rect.height,
        scrollY: window.scrollY ?? window.pageYOffset ?? 0,
        viewportHeight:
          window.innerHeight || document.documentElement?.clientHeight || 0,
        navbarHeight: getNavbarHeightPx(68),
      });

      setProgress((prev) => (prev === next ? prev : next));
    };

    const scheduleMeasure = () => {
      if (rafIdRef.current !== null) {
        return;
      }
      rafIdRef.current = window.requestAnimationFrame(measure);
    };

    scheduleMeasure();
    window.addEventListener("scroll", scheduleMeasure, { passive: true });
    window.addEventListener("resize", scheduleMeasure, { passive: true });

    return () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      window.removeEventListener("scroll", scheduleMeasure);
      window.removeEventListener("resize", scheduleMeasure);
    };
  }, [targetRef]);

  return (
    <div
      className="reading-progress-track"
      role="progressbar"
      aria-label="Article reading progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={progress}
    >
      <div
        className="reading-progress-fill"
        style={{ transform: `scaleX(${progress / 100})` }}
      />
    </div>
  );
}

export default ReadingProgressBar;
