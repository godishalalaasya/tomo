import { useEffect, useRef } from "react";
import {
  isOccurrenceDue,
  nextSchedule,
  type ScheduleEntry,
} from "../schedule/model";

/**
 * One wake timer for the next scheduled appearance. No per-second polling and
 * no replay queue: a missed occurrence older than the grace window is dropped.
 */
export function useScheduledAppearances({
  schedules,
  onDue,
}: {
  schedules: ScheduleEntry[];
  onDue: (entry: ScheduleEntry) => void;
}) {
  const onDueRef = useRef(onDue);
  const firing = useRef(false);
  const resetTimer = useRef<number | null>(null);
  onDueRef.current = onDue;

  useEffect(() => {
    let timer: number | null = null;
    let mounted = true;

    const arm = () => {
      if (timer !== null) window.clearTimeout(timer);
      const next = nextSchedule(schedules, new Date());
      if (!next) return;
      const delay = Math.min(
        2_147_000_000,
        Math.max(250, next.at.getTime() - Date.now() + 300),
      );
      timer = window.setTimeout(fire, delay);
    };

    function fire() {
      timer = null;
      // A stale effect or an alert that just fired must still re-arm instead
      // of leaving the schedule asleep forever.
      if (!mounted || firing.current) {
        arm();
        return;
      }
      const now = new Date();
      const due = schedules.find((entry) => isOccurrenceDue(entry, now));
      if (!due) {
        // A wake-up after the grace window drops the occurrence, but the next
        // one still needs a timer.
        arm();
        return;
      }
      firing.current = true;
      onDueRef.current(due);
      if (resetTimer.current !== null) window.clearTimeout(resetTimer.current);
      resetTimer.current = window.setTimeout(() => {
        firing.current = false;
        resetTimer.current = null;
      }, 1500);
      arm();
    }

    // A schedule that is due this minute takes priority over arming the next.
    fire();

    return () => {
      mounted = false;
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [schedules]);

  useEffect(() => {
    return () => {
      if (resetTimer.current !== null) {
        window.clearTimeout(resetTimer.current);
        resetTimer.current = null;
      }
    };
  }, []);
}
