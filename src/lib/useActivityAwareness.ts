import { useEffect, useState } from "react";
import {
  AWARENESS_POLL_MS,
  EMPTY_ACTIVITY_SNAPSHOT,
  type ActivitySnapshot,
} from "../awareness/policy";
import { readSystemAwareness } from "./desktop";

/**
 * Polls the tiny native presence snapshot every eight seconds, and only while
 * the user has opted in. Turning awareness off clears every signal immediately
 * and stops the interval.
 */
export function useActivityAwareness(
  enabled: boolean,
): ActivitySnapshot {
  const [snapshot, setSnapshot] = useState<ActivitySnapshot>({
    ...EMPTY_ACTIVITY_SNAPSHOT,
  });

  useEffect(() => {
    if (!enabled) {
      setSnapshot({ ...EMPTY_ACTIVITY_SNAPSHOT });
      return;
    }

    let active = true;
    const read = () => {
      void readSystemAwareness().then((next) => {
        if (active) setSnapshot(next);
      });
    };

    read();
    const interval = window.setInterval(read, AWARENESS_POLL_MS);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [enabled]);

  return snapshot;
}
