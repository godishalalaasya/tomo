import { useEffect, useRef } from "react";

/**
 * Event-driven long-idle detector. It uses one timeout that is reset by real
 * input, so it adds no polling loop and no idle CPU cost.
 */
export function useLongIdle(
  enabled: boolean,
  delayMs: number,
  onIdle: () => void,
) {
  const callback = useRef(onIdle);
  callback.current = onIdle;

  useEffect(() => {
    if (!enabled) return;

    let timer: number | null = null;
    let lastReset = 0;

    const schedule = () => {
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = null;
        callback.current();
        schedule();
      }, delayMs);
    };

    const reset = () => {
      const now = Date.now();
      // Pointer moves can fire hundreds of times per second. One reset every
      // few seconds is enough to keep the idle timer honest.
      if (now - lastReset < 2500) return;
      lastReset = now;
      schedule();
    };

    const events: (keyof WindowEventMap)[] = [
      "pointerdown",
      "pointermove",
      "keydown",
      "wheel",
      "touchstart",
    ];
    events.forEach((event) =>
      window.addEventListener(event, reset, { passive: true }),
    );
    schedule();

    return () => {
      events.forEach((event) => window.removeEventListener(event, reset));
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [delayMs, enabled]);
}
