import { useCallback, useEffect, useRef, useState } from "react";
import type { CharacterMood } from "../character/types";
import { foregroundIsFullscreen } from "../lib/desktop";
import type { Settings } from "../types";
import { chooseStunt, STUNT_DEFINITIONS } from "./policy";
import type { StuntId, StuntPlayback, StuntTrigger } from "./types";

type StuntDirectorOptions = {
  settings: Settings;
  focusActive: boolean;
  windowVisible: boolean;
  compact: boolean;
  reduceMotion: boolean;
  osDnd: boolean;
  budgetSpent: number;
  onSpendBudget: () => void;
};

/**
 * Turns explicit events into at most one short stunt at a time. All suppression
 * decisions live in `chooseStunt`; this hook adds the async fullscreen probe,
 * timers, and the one-at-a-time guard.
 */
export function useStuntDirector(options: StuntDirectorOptions) {
  const [current, setCurrent] = useState<StuntPlayback | null>(null);
  const [reactionMood, setReactionMood] = useState<CharacterMood | null>(null);
  const busy = useRef(false);
  const lastStuntAt = useRef<number | null>(null);
  const timers = useRef<Set<number>>(new Set());
  const moodTimer = useRef<number | null>(null);
  const mounted = useRef(true);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const clearTimers = useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current.clear();
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimers();
      if (moodTimer.current !== null) {
        window.clearTimeout(moodTimer.current);
        moodTimer.current = null;
      }
    };
  }, [clearTimers]);

  const showMood = useCallback((mood: CharacterMood) => {
    setReactionMood(mood);
    if (moodTimer.current !== null) window.clearTimeout(moodTimer.current);
    moodTimer.current = window.setTimeout(() => {
      moodTimer.current = null;
      if (mounted.current) setReactionMood(null);
    }, 2400);
  }, []);

  const startPlayback = useCallback(
    (id: StuntId, nonce: number) => {
      const definition = STUNT_DEFINITIONS[id];
      setCurrent({
        id,
        mood: definition.mood,
        durationMs: definition.durationMs,
        nonce,
      });

      const timer = window.setTimeout(() => {
        timers.current.delete(timer);
        if (mounted.current) setCurrent(null);
        busy.current = false;
      }, definition.durationMs + 120);
      timers.current.add(timer);
    },
    [],
  );

  const play = useCallback(
    async (trigger: StuntTrigger) => {
      if (busy.current) return;
      busy.current = true;
      let keepBusy = false;

      try {
        const fullscreen = await foregroundIsFullscreen();
        const currentOptions = optionsRef.current;
        const decision = chooseStunt(trigger, {
          frequency: currentOptions.settings.stuntFrequency,
          reducedMotion: currentOptions.reduceMotion,
          quietHoursEnabled: currentOptions.settings.quietHoursEnabled,
          quietHoursStart: currentOptions.settings.quietHoursStart,
          quietHoursEnd: currentOptions.settings.quietHoursEnd,
          doNotDisturb:
            currentOptions.settings.doNotDisturb || currentOptions.osDnd,
          windowVisible: currentOptions.windowVisible,
          compact: currentOptions.compact,
          focusActive: currentOptions.focusActive,
          fullscreen,
          notificationBudget: currentOptions.settings.stuntBudget,
          notificationSpent: currentOptions.budgetSpent,
          now: new Date(),
          lastStuntAt: lastStuntAt.current,
          random: Math.random,
        });

        if (decision.type === "suppress") return;
        if (decision.type === "mood") {
          // A reduced-motion idle reaction is still a proactive interruption,
          // so it spends the same daily budget as a full stunt.
          if (decision.proactive) currentOptions.onSpendBudget();
          showMood(decision.mood);
          return;
        }

        keepBusy = true;
        lastStuntAt.current = Date.now();
        if (decision.proactive) currentOptions.onSpendBudget();
        startPlayback(decision.stunt, Date.now());
      } catch (error) {
        console.error(error);
      } finally {
        if (!keepBusy) busy.current = false;
      }
    },
    [showMood, startPlayback],
  );

  const preview = useCallback(
    (id: StuntId) => {
      if (busy.current) return;
      const currentOptions = optionsRef.current;
      if (!currentOptions.windowVisible || currentOptions.compact) return;

      const definition = STUNT_DEFINITIONS[id];
      if (currentOptions.reduceMotion) {
        showMood(definition.mood);
        return;
      }

      busy.current = true;
      lastStuntAt.current = Date.now();
      startPlayback(id, Date.now());
    },
    [showMood, startPlayback],
  );

  const cancel = useCallback(() => {
    clearTimers();
    busy.current = false;
    lastStuntAt.current = null;
    setCurrent(null);
    if (moodTimer.current !== null) {
      window.clearTimeout(moodTimer.current);
      moodTimer.current = null;
    }
    setReactionMood(null);
  }, [clearTimers]);

  return { current, reactionMood, play, preview, cancel };
}
