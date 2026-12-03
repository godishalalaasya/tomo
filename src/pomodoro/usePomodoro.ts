import { useCallback, useEffect, useRef, useState } from "react";
import {
  advanceTimer,
  cancelCompletion,
  confirmCompletion,
  createTimerState,
  endEarly,
  extendTimer,
  pauseTimer,
  resetTimer,
  skipBreak,
  startTimer,
  type CompletedFocus,
  type FocusMeta,
  type PomodoroPhase,
  type PomodoroPreset,
  type PomodoroTimerState,
} from "./model";

type PomodoroOptions = {
  preset: PomodoroPreset;
  autoStart: boolean;
  focusMeta: FocusMeta;
  onLogSession: (completed: CompletedFocus) => void;
  onFocusComplete?: (completed: CompletedFocus) => void;
  onBreakStart?: (phase: Exclude<PomodoroPhase, "focus">) => void;
};

/**
 * React wrapper around the pure Pomodoro state machine. The interval exists
 * only while a phase is running; idle and confirmation screens use no timer.
 */
export function usePomodoro({
  preset,
  autoStart,
  focusMeta,
  onLogSession,
  onFocusComplete,
  onBreakStart,
}: PomodoroOptions) {
  const [state, setState] = useState<PomodoroTimerState>(() =>
    createTimerState(preset),
  );

  const stateRef = useRef(state);
  stateRef.current = state;
  const presetRef = useRef(preset);
  presetRef.current = preset;
  const autoStartRef = useRef(autoStart);
  autoStartRef.current = autoStart;
  const metaRef = useRef(focusMeta);
  metaRef.current = focusMeta;
  const logRef = useRef(onLogSession);
  logRef.current = onLogSession;
  const focusCompleteRef = useRef(onFocusComplete);
  focusCompleteRef.current = onFocusComplete;
  const breakRef = useRef(onBreakStart);
  breakRef.current = onBreakStart;
  const announcedCompletion = useRef<string | null>(null);

  useEffect(() => {
    setState((current) => {
      // Editing lengths while a session is active should not erase progress.
      const hasProgress =
        current.remainingSeconds > 0 &&
        current.remainingSeconds < current.totalSeconds;
      if (
        current.presetId === preset.id &&
        (current.running ||
          current.completion ||
          hasProgress ||
          current.phase !== "focus")
      ) {
        return current;
      }
      return createTimerState(preset);
    });
  }, [preset]);

  // Wall-clock catch-up: a hidden or minimized WebView may throttle timers, so
  // each wake advances by the real elapsed seconds instead of assuming exactly
  // one tick. This keeps a 25-minute session honest when Tomo is in the tray.
  useEffect(() => {
    if (!state.running) return;
    let lastTick = Date.now();
    const interval = window.setInterval(() => {
      const now = Date.now();
      const elapsed = Math.max(0, Math.floor((now - lastTick) / 1000));
      if (elapsed === 0) return;
      lastTick += elapsed * 1000;
      setState((current) =>
        current.running
          ? advanceTimer(
              current,
              presetRef.current,
              elapsed,
              lastTick,
              autoStartRef.current,
            )
          : current,
      );
    }, 1000);
    return () => window.clearInterval(interval);
  }, [state.running, state.phase, state.round]);

  // Announce a pending completion exactly once. Nothing is logged here; the
  // user still has to confirm it.
  useEffect(() => {
    const completion = state.completion;
    if (!completion) {
      announcedCompletion.current = null;
      return;
    }
    if (announcedCompletion.current === completion.completedAt) return;
    announcedCompletion.current = completion.completedAt;
    focusCompleteRef.current?.(completion);
  }, [state.completion]);

  const start = useCallback(() => {
    setState((current) =>
      startTimer(current, presetRef.current, metaRef.current),
    );
  }, []);

  const pause = useCallback(() => {
    setState((current) => pauseTimer(current));
  }, []);

  const reset = useCallback(() => {
    setState((current) => resetTimer(current, presetRef.current));
  }, []);

  const extend = useCallback(() => {
    setState((current) => extendTimer(current));
  }, []);

  const skipBreakNow = useCallback(() => {
    setState((current) => skipBreak(current, presetRef.current));
  }, []);

  const endEarlyNow = useCallback(() => {
    setState((current) => endEarly(current, presetRef.current));
  }, []);

  const confirm = useCallback(() => {
    const current = stateRef.current;
    const result = confirmCompletion(
      current,
      presetRef.current,
      autoStartRef.current,
    );
    if (!result.logged) return;
    // Update the ref immediately so a double click cannot log twice before
    // React has rendered the new state.
    stateRef.current = result.state;
    setState(result.state);
    logRef.current(result.logged);
    if (result.state.phase !== "focus") {
      breakRef.current?.(result.state.phase);
    }
  }, []);

  const cancel = useCallback(() => {
    setState((current) => cancelCompletion(current, presetRef.current));
  }, []);

  const totalSeconds = state.totalSeconds;
  const progress = totalSeconds
    ? Math.min(1, Math.max(0, 1 - state.remainingSeconds / totalSeconds))
    : 0;
  const paused =
    !state.running &&
    !state.completion &&
    state.remainingSeconds > 0 &&
    state.remainingSeconds < totalSeconds;

  return {
    presetId: state.presetId,
    presetName: preset.name,
    phase: state.phase,
    phaseLabel:
      state.phase === "short-break"
        ? "Short break"
        : state.phase === "long-break"
          ? "Long break"
          : "Focus",
    round: state.round,
    roundsBeforeLongBreak: preset.roundsBeforeLongBreak,
    durationMinutes: Math.round(totalSeconds / 60),
    remainingSeconds: state.remainingSeconds,
    running: state.running,
    paused,
    progress,
    completion: state.completion,
    start,
    pause,
    reset,
    extend,
    skipBreak: skipBreakNow,
    endEarly: endEarlyNow,
    confirmCompletion: confirm,
    cancelCompletion: cancel,
  };
}

export type PomodoroApi = ReturnType<typeof usePomodoro>;
