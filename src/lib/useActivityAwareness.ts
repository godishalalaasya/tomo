import { useCallback, useEffect, useRef, useState } from "react";
import { activitySnapshot, type ActivitySnapshot } from "./desktop";

export const ACTIVITY_POLL_MS = 20_000;

/**
 * Opt-in, low-frequency activity awareness. Queries only while the setting is
 * enabled and the document is visible. Scheduled appearances take a one-shot
 * reading when they fire, so no hidden polling loop is needed.
 */
export function useActivityAwareness(enabled: boolean) {
  const [snapshot, setSnapshot] = useState<ActivitySnapshot | null>(null);
  const inFlight = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    if (!enabled || inFlight.current) return;
    inFlight.current = true;
    try {
      const next = await activitySnapshot();
      if (mounted.current && enabled) setSnapshot(next);
    } finally {
      inFlight.current = false;
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) {
      setSnapshot(null);
      return;
    }

    let interval: number | null = null;
    const stop = () => {
      if (interval !== null) {
        window.clearInterval(interval);
        interval = null;
      }
    };
    const start = () => {
      stop();
      void refresh();
      interval = window.setInterval(() => void refresh(), ACTIVITY_POLL_MS);
    };
    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };

    if (!document.hidden) start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [enabled, refresh]);

  return { snapshot, refresh };
}
