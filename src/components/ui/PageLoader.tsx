import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";

/* The loader stays until the page's API calls have finished (all in milliseconds). */
const MIN_MS = 400; // shortest time on screen, so it does not flicker on fast pages
const SETTLE_MS = 200; // wait this long after the last response, in case the page starts another call
const MAX_MS = 15000; // safety limit, so a stuck request can never hold the loader forever
const FADE_MS = 160;

/* ── Counts the API calls of the current page ──
   Works for every page because it listens to the browser's own request functions. */
type RequestTracker = { page: number; pending: number };

function getTracker(): RequestTracker {
  const w = window as Window & { __pageRequests?: RequestTracker };
  if (w.__pageRequests) return w.__pageRequests; // already installed (hot reload)

  const tracker: RequestTracker = { page: 0, pending: 0 };
  w.__pageRequests = tracker;

  /** Counts one request and returns the function to call when it ends. */
  const begin = () => {
    const page = tracker.page;
    let open = true;
    tracker.pending += 1;
    return () => {
      // Late answers for a page the user has already left are ignored
      if (open && page === tracker.page) tracker.pending -= 1;
      open = false;
    };
  };

  const originalSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function (this: XMLHttpRequest, ...args: Parameters<typeof originalSend>) {
    const end = begin();
    this.addEventListener("loadend", end, { once: true }); // success, error, abort and timeout
    try {
      return originalSend.apply(this, args);
    } catch (error) {
      end();
      throw error;
    }
  };

  const originalFetch = window.fetch;
  window.fetch = (...args: Parameters<typeof originalFetch>) => {
    const end = begin();
    const request = originalFetch.apply(window, args);
    request.then(end, end);
    return request;
  };

  return tracker;
}

const tracker = getTracker();

/* See-through blurred layer over the page area, with neutral grey rings. Light and dark mode colors are at the top. */
const CSS = `
.pl-veil {
  --pl-bg: rgba(255, 255, 255, .4); --pl-outer: #64748B; --pl-inner: #CBD5E1;
  background: var(--pl-bg);
}
/* The loader sits outside the app container, so it checks for dark mode here */
:root:has(.app.dark) .pl-veil { --pl-bg: rgba(10, 14, 22, .5); --pl-outer: #94A3B8; --pl-inner: #475569; }
.pl-veil { animation: pl-in ${FADE_MS}ms ease both; backdrop-filter: blur(2px); -webkit-backdrop-filter: blur(2px); }
.pl-veil.pl-leaving { animation: pl-out ${FADE_MS}ms ease both; }
.pl-orbit { position: relative; width: 32px; height: 32px; }
.pl-ring { position: absolute; border-radius: 9999px; }
.pl-outer {
  inset: 0;
  background: conic-gradient(var(--pl-outer) 0 38%, transparent 38% 50%, var(--pl-outer) 50% 88%, transparent 88%);
  -webkit-mask: radial-gradient(closest-side, transparent calc(100% - 3px), #000 calc(100% - 2px));
  mask: radial-gradient(closest-side, transparent calc(100% - 3px), #000 calc(100% - 2px));
  animation: pl-spin 1.1s linear infinite;
}
.pl-inner {
  inset: 6px;
  background: conic-gradient(var(--pl-inner) 0 38%, transparent 38% 50%, var(--pl-inner) 50% 88%, transparent 88%);
  -webkit-mask: radial-gradient(closest-side, transparent calc(100% - 3px), #000 calc(100% - 2px));
  mask: radial-gradient(closest-side, transparent calc(100% - 3px), #000 calc(100% - 2px));
  animation: pl-spin .8s linear infinite reverse;
}
@keyframes pl-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes pl-out { from { opacity: 1; } to { opacity: 0; } }
@keyframes pl-spin { to { transform: rotate(360deg); } }
`;

/** Dual orbit loader. Shows on each page change and stays until that page's data has loaded. */
export function PageLoader() {
  const marker = useRef<HTMLSpanElement | null>(null);
  const [phase, setPhase] = useState<"loading" | "leaving" | "done">("loading");
  const [area, setArea] = useState<CSSProperties>({ inset: 0 });

  // Cover only the page area, so the sidebar and top bar stay clear
  useLayoutEffect(() => {
    const rect = marker.current?.parentElement?.getBoundingClientRect();
    if (!rect || !rect.width) return;
    const top = Math.max(rect.top, 0);
    const left = Math.max(rect.left, 0);
    setArea({ top, left, width: Math.min(rect.right, window.innerWidth) - left, bottom: 0 });
  }, []);

  // Runs before the page's own effects, so all of its first API calls are counted
  useLayoutEffect(() => {
    tracker.page += 1;
    tracker.pending = 0;
  }, []);

  useEffect(() => {
    const started = Date.now();
    let lastBusy = started;
    let fade: ReturnType<typeof setTimeout> | undefined;

    const check = setInterval(() => {
      const now = Date.now();
      if (tracker.pending > 0) lastBusy = now;
      const loaded = now - started >= MIN_MS && now - lastBusy >= SETTLE_MS;
      if (!loaded && now - started < MAX_MS) return;
      clearInterval(check);
      setPhase("leaving");
      fade = setTimeout(() => setPhase("done"), FADE_MS);
    }, 50);

    return () => {
      clearInterval(check);
      clearTimeout(fade);
    };
  }, []);

  if (phase === "done") return null;

  return (
    <>
      <span ref={marker} hidden />
      {createPortal(
        <div
          role="status"
          aria-label="Loading page"
          style={area}
          className={`pl-veil ${phase === "leaving" ? "pl-leaving " : ""}pointer-events-none fixed z-[9999] grid place-items-center`}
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