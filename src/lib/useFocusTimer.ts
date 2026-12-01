import { useCallback, useEffect, useRef, useState } from "react";
import type { TimerApi } from "../types";

export function useFocusTimer(
  initialMinutes: number,
  onComplete: (minutes: number) => void,
): TimerApi {
  const [durationMinutes, setDurationState] = useState(initialMinutes);
  const [remainingSeconds, setRemainingSeconds] = useState(initialMinutes * 60);
  const [running, setRunning] = useState(false);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(() => {
      setRemainingSeconds((current) => Math.max(0, current - 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [running]);

  useEffect(() => {
    if (!running || remainingSeconds > 0) return;
    setRunning(false);
    onCompleteRef.current(durationMinutes);
    setRemainingSeconds(durationMinutes * 60);
  }, [durationMinutes, remainingSeconds, running]);

  const start = useCallback(() => {
    setRemainingSeconds((current) =>
      current === 0 ? durationMinutes * 60 : current,
    );
    setRunning(true);
  }, [durationMinutes]);

  const pause = useCallback(() => setRunning(false), []);

  const reset = useCallback(() => {
    setRunning(false);
    setRemainingSeconds(durationMinutes * 60);
  }, [durationMinutes]);

  const setDurationMinutes = useCallback((minutes: number) => {
    setDurationState(minutes);
    setRunning(false);
    setRemainingSeconds(minutes * 60);
  }, []);

  const totalSeconds = durationMinutes * 60;
  const progress = totalSeconds
    ? Math.min(1, Math.max(0, 1 - remainingSeconds / totalSeconds))
    : 0;

  return {
    durationMinutes,
    remainingSeconds,
    running,
    progress,
    start,
    pause,
    reset,
    setDurationMinutes,
  };
}
