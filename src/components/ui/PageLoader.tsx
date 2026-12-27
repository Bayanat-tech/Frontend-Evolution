import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";

/** How long the loader stays on screen after a page change (milliseconds). */
const SHOW_MS = 800;

/* See-through blurred layer over the page area, with neutral grey rings: #64748B outer ring, #CBD5E1 inner ring. */
const CSS = `
.pl-veil { animation: pl-veil ${SHOW_MS}ms ease both; backdrop-filter: blur(2px); -webkit-backdrop-filter: blur(2px); }
.pl-orbit { position: relative; width: 32px; height: 32px; }
.pl-ring { position: absolute; border-radius: 9999px; }
.pl-outer {
  inset: 0;
  background: conic-gradient(#64748B 0 38%, transparent 38% 50%, #64748B 50% 88%, transparent 88%);
  -webkit-mask: radial-gradient(closest-side, transparent calc(100% - 3px), #000 calc(100% - 2px));
  mask: radial-gradient(closest-side, transparent calc(100% - 3px), #000 calc(100% - 2px));
  animation: pl-spin 1.1s linear infinite;
}
.pl-inner {
  inset: 6px;
  background: conic-gradient(#CBD5E1 0 38%, transparent 38% 50%, #CBD5E1 50% 88%, transparent 88%);
  -webkit-mask: radial-gradient(closest-side, transparent calc(100% - 3px), #000 calc(100% - 2px));
  mask: radial-gradient(closest-side, transparent calc(100% - 3px), #000 calc(100% - 2px));
  animation: pl-spin .8s linear infinite reverse;
}
@keyframes pl-veil { 0% { opacity: 0; } 15%, 75% { opacity: 1; } 100% { opacity: 0; } }
@keyframes pl-spin { to { transform: rotate(360deg); } }
`;

/** Dual orbit loader. Shows over the page area on each page change; the page loads underneath. */
export function PageLoader() {
  const marker = useRef<HTMLSpanElement | null>(null);
  const [visible, setVisible] = useState(true);
  const [area, setArea] = useState<CSSProperties>({ inset: 0 });

  // Cover only the page area, so the sidebar and top bar stay clear
  useLayoutEffect(() => {
    const rect = marker.current?.parentElement?.getBoundingClientRect();
    if (!rect || !rect.width) return;
    const top = Math.max(rect.top, 0);
    const left = Math.max(rect.left, 0);
    setArea({ top, left, width: Math.min(rect.right, window.innerWidth) - left, bottom: 0 });
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), SHOW_MS);
    return () => clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <>
      <span ref={marker} hidden />
      {createPortal(
        <div
          role="status"
          aria-label="Loading page"
          style={area}
          className="pl-veil pointer-events-none fixed z-[9999] grid place-items-center bg-white/40 dark:bg-slate-900/40"
        >
          <style>{CSS}</style>
          <div className="pl-orbit">
            <span className="pl-ring pl-outer" />
            <span className="pl-ring pl-inner" />
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

export default PageLoader;