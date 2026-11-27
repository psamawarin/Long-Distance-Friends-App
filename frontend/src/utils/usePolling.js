import { useEffect, useRef } from "react";

// How often pages quietly re-fetch their data.
export const POLL_INTERVAL_MS = 20_000;

// Calls `callback` every `intervalMs` while the tab is visible. Polling pauses
// in background tabs and runs right away when the tab becomes visible again.
// The next call is scheduled only after the previous one finishes, so slow
// requests never pile up. Pass enabled=false to stop polling.
export default function usePolling(callback, intervalMs, enabled = true) {
  // Always call the latest callback, so it never sees stale state.
  const callbackRef = useRef(callback);
  useEffect(() => {
    callbackRef.current = callback;
  });

  useEffect(() => {
    if (!enabled) return undefined;

    let timer;
    let running = false;
    let stopped = false;

    function schedule() {
      clearTimeout(timer);
      if (!stopped && document.visibilityState === "visible") {
        timer = setTimeout(run, intervalMs);
      }
    }

    async function run() {
      clearTimeout(timer);
      if (running) return;
      running = true;
      try {
        await callbackRef.current();
      } finally {
        running = false;
        schedule();
      }
    }

    function handleVisibility() {
      if (document.visibilityState === "visible") run();
      else clearTimeout(timer);
    }

    schedule();
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [enabled, intervalMs]);
}
