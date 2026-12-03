import { useEffect, useRef } from "react";
import {
  effectiveDoNotDisturb,
  isAwarenessIdle,
} from "../awareness/policy";
import {
  foregroundIsFullscreen,
  readSystemAwareness,
} from "../lib/desktop";
import { isWithinQuietHours } from "../stunts/policy";
import type { Settings } from "../types";
import {
  decideScheduleAppearance,
  dueOccurrences,
  nextWakeAt,
  type AppearanceSchedule,
  type ScheduleDecision,
} from "./model";

type ScheduledAppearanceOptions = {
  schedules: AppearanceSchedule[];
  settings: Settings;
  windowVisible: boolean;
  compact: boolean;
  focusActive: boolean;
  notificationSpent: number;
  onFire: (
    schedule: AppearanceSchedule,
    decision: ScheduleDecision,
  ) => void;
  onMarkFired: (scheduleId: string, key: string) => void;
};

const MAX_TIMEOUT = 2_147_483_647;

/**
 * One wake timer for the next scheduled appearance, plus a small catch-up
 * window on launch. There is no per-second schedule polling. Awareness is read
 * once at fire time, and only when the user opted in.
 */
export function useScheduledAppearances(options: ScheduledAppearanceOptions) {
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    let cancelled = false;
    let timer: number | null = null;

    const checkDue = async () => {
      if (cancelled) return;
      const now = new Date();
      const due = dueOccurrences(optionsRef.current.schedules, now);
      if (due.length === 0) return;

      const first = optionsRef.current;
      const awareness = first.settings.activityAwareness
        ? await readSystemAwareness()
        : null;
      const fullscreen = await foregroundIsFullscreen();
      if (cancelled) return;

      const runtime = optionsRef.current;
      const quietHours = isWithinQuietHours(
        now,
        runtime.settings.quietHoursEnabled,
        runtime.settings.quietHoursStart,
        runtime.settings.quietHoursEnd,
      );
      const doNotDisturb = effectiveDoNotDisturb(
        runtime.settings.doNotDisturb,
        runtime.settings.activityAwareness,
        awareness ?? { idleSeconds: 0, doNotDisturb: false },
      );
      const systemIdle = awareness
        ? isAwarenessIdle(runtime.settings.activityAwareness, awareness)
        : false;

      let spentOffset = 0;
      for (const entry of due) {
        if (cancelled) return;
        const decision = decideScheduleAppearance(entry.schedule, {
          visibilityMode: runtime.settings.visibilityMode,
          windowVisible: runtime.windowVisible,
          compact: runtime.compact,
          focusActive: runtime.focusActive,
          fullscreen,
          quietHours,
          doNotDisturb,
          systemIdle,
          notificationBudget: runtime.settings.stuntBudget,
          notificationSpent: runtime.notificationSpent + spentOffset,
        });
        runtime.onMarkFired(entry.schedule.id, entry.key);
        runtime.onFire(entry.schedule, decision);
        if (decision.type !== "skip") spentOffset += 1;
      }
    };

    const scheduleNext = () => {
      if (cancelled) return;
      void checkDue().then(() => {
        if (cancelled) return;
        const next = nextWakeAt(optionsRef.current.schedules, new Date());
        if (!next) return;
        const delay = Math.min(
          MAX_TIMEOUT,
          Math.max(500, next.getTime() - Date.now() + 200),
        );
        timer = window.setTimeout(() => {
          timer = null;
          scheduleNext();
        }, delay);
      });
    };

    scheduleNext();

    return () => {
      cancelled = true;
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [options.schedules]);
}
