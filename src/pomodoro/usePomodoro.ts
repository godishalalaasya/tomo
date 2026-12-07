import { useCallback, useEffect, useRef, useState } from "react";
import {
  breakAfterFocus,
  nextRound,
  phaseMinutes,
  skippedPhase,
  type PomodoroPhase,
  type PomodoroPreset,
} from "../pomodoro/model";
import type { TimerApi } from "../types";

type PomodoroOptions = {
  preset: PomodoroPreset;
  autoStart: boolean;
  onFocusComplete: (minutes: number) => void;
  onBreakComplete: (phase: PomodoroPhase, minutes: number) => void;
  onPhaseChange: (phase: PomodoroPhase, automatic: boolean) => void;
};

type RunStatus = "idle" | "running" | "paused";

/**
 * A wall-clock Pomodoro timer. The deadline is stored as an epoch timestamp so
 * throttled background ticks cannot make the session drift or finish early.
 */
export function usePomodoro({
  preset,
  autoStart,
  onFocusComplete,
  onBreakComplete,
  onPhaseChange,
}: PomodoroOptions): TimerApi {
  const [phase, setPhase] = useState<PomodoroPhase>("focus");
  const [status, setStatus] = useState<RunStatus>("idle");
  const [durationSeconds, setDurationSeconds] = useState(
    phaseMinutes(preset, "focus") * 60,
  );
  const [remainingSeconds, setRemainingSeconds] = useState(
    phaseMinutes(preset, "focus") * 60,
  );
  const [completedFocus, setCompletedFocus] = useState(0);

  const deadlineRef = useRef<number | null>(null);
  const statusRef = useRef<RunStatus>("idle");
  const phaseRef = useRef<PomodoroPhase>("focus");
  const durationRef = useRef(durationSeconds);
  const remainingRef = useRef(remainingSeconds);
  const completedRef = useRef(0);
  const presetRef = useRef(preset);
  const autoStartRef = useRef(autoStart);
  const onFocusCompleteRef = useRef(onFocusComplete);
  const onBreakCompleteRef = useRef(onBreakComplete);
  const onPhaseChangeRef = useRef(onPhaseChange);

  presetRef.current = preset;
  autoStartRef.current = autoStart;
  onFocusCompleteRef.current = onFocusComplete;
  onBreakCompleteRef.current = onBreakComplete;
  onPhaseChangeRef.current = onPhaseChange;

  const enterPhase = useCallback(
    (next: PomodoroPhase, startNow: boolean, notify = true) => {
      const seconds = phaseMinutes(presetRef.current, next) * 60;
      phaseRef.current = next;
      durationRef.current = seconds;
      remainingRef.current = seconds;
      setPhase(next);
      setDurationSeconds(seconds);
      setRemainingSeconds(seconds);

      if (startNow) {
        deadlineRef.current = Date.now() + seconds * 1000;
        statusRef.current = "running";
        setStatus("running");
      } else {
        deadlineRef.current = null;
        statusRef.current = "idle";
        setStatus("idle");
      }
      onPhaseChangeRef.current(next, notify);
    },
    [],
  );

  const finishPhase = useCallback(() => {
    if (statusRef.current !== "running") return;
    const finishedPhase = phaseRef.current;
    const minutes = Math.max(1, Math.round(durationRef.current / 60));

    statusRef.current = "idle";
    setStatus("idle");
    deadlineRef.current = null;

    if (finishedPhase === "focus") {
      const nextCompleted = completedRef.current + 1;
      completedRef.current = nextCompleted;
      setCompletedFocus(nextCompleted);
      onFocusCompleteRef.current(minutes);
      enterPhase(
        breakAfterFocus(nextCompleted, presetRef.current),
        autoStartRef.current,
      );
      return;
    }

    onBreakCompleteRef.current(finishedPhase, minutes);
    enterPhase("focus", autoStartRef.current);
  }, [enterPhase]);

  useEffect(() => {
    if (status !== "running") return;

    const tick = () => {
      const deadline = deadlineRef.current;
      if (deadline === null) return;
      const next = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      remainingRef.current = next;
      setRemainingSeconds(next);
      if (next <= 0) finishPhase();
    };

    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [status, finishPhase]);

  useEffect(() => {
    // Only refresh a full, idle phase. Editing a preset mid-session never
    // destroys the running session; the next phase picks up the new lengths.
    if (statusRef.current !== "idle") return;
    if (remainingRef.current !== durationRef.current) return;
    const seconds = phaseMinutes(preset, phaseRef.current) * 60;
    durationRef.current = seconds;
    remainingRef.current = seconds;
    setDurationSeconds(seconds);
    setRemainingSeconds(seconds);
  }, [
    preset.id,
    preset.focusMinutes,
    preset.shortBreakMinutes,
    preset.longBreakMinutes,
    preset.roundsBeforeLongBreak,
  ]);

  const start = useCallback(() => {
    if (statusRef.current === "running") return;
    let remaining = remainingRef.current;
    if (remaining <= 0) {
      remaining = durationRef.current;
      remainingRef.current = remaining;
      setRemainingSeconds(remaining);
    }
    deadlineRef.current = Date.now() + remaining * 1000;
    statusRef.current = "running";
    setStatus("running");
  }, []);

  const pause = useCallback(() => {
    if (statusRef.current !== "running") return;
    const deadline = deadlineRef.current;
    const next =
      deadline === null
        ? remainingRef.current
        : Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    deadlineRef.current = null;
    remainingRef.current = next;
    statusRef.current = "paused";
    setRemainingSeconds(next);
    setStatus("paused");
  }, []);

  const reset = useCallback(() => {
    deadlineRef.current = null;
    statusRef.current = "idle";
    const seconds = phaseMinutes(presetRef.current, phaseRef.current) * 60;
    durationRef.current = seconds;
    remainingRef.current = seconds;
    setDurationSeconds(seconds);
    setRemainingSeconds(seconds);
    setStatus("idle");
  }, []);

  const skip = useCallback(() => {
    deadlineRef.current = null;
    statusRef.current = "idle";
    setStatus("idle");
    enterPhase(skippedPhase(phaseRef.current), false, false);
  }, [enterPhase]);

  const endEarly = useCallback(() => {
    deadlineRef.current = null;
    statusRef.current = "idle";
    const seconds = phaseMinutes(presetRef.current, phaseRef.current) * 60;
    durationRef.current = seconds;
    remainingRef.current = seconds;
    setDurationSeconds(seconds);
    setRemainingSeconds(seconds);
    setStatus("idle");
  }, []);

  const extend = useCallback((minutes = 5) => {
    const added = Math.max(1, Math.round(minutes)) * 60;
    durationRef.current += added;
    remainingRef.current += added;
    setDurationSeconds(durationRef.current);
    setRemainingSeconds(remainingRef.current);
    if (statusRef.current === "running" && deadlineRef.current !== null) {
      deadlineRef.current += added * 1000;
    }
  }, []);

  const totalSeconds = Math.max(1, durationSeconds);
  const progress = Math.min(
    1,
    Math.max(0, 1 - remainingSeconds / totalSeconds),
  );

  return {
    durationMinutes: Math.max(1, Math.round(durationSeconds / 60)),
    remainingSeconds,
    running: status === "running",
    progress,
    phase,
    round: nextRound(phase, completedFocus),
    roundsBeforeLongBreak: preset.roundsBeforeLongBreak,
    start,
    pause,
    reset,
    skip,
    endEarly,
    extend,
  };
}
