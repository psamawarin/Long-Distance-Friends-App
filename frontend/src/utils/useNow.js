import { useEffect, useState } from "react";

// The current time, refreshed right as each minute starts, for live
// "It's 2:41 AM" clocks. Also refreshes when the tab becomes visible again,
// since browsers slow down timers in background tabs.
export default function useNow() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timer;

    function tick() {
      const current = new Date();
      setNow(current);
      // Wait until the next minute starts (+50ms so we land just after it).
      const msToNextMinute = 60_000 - (current.getSeconds() * 1000 + current.getMilliseconds());
      timer = setTimeout(tick, msToNextMinute + 50);
    }

    function handleVisibility() {
      if (document.visibilityState === "visible") {
        clearTimeout(timer);
        tick();
      }
    }

    tick();
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  return now;
}
