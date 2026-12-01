import { useEffect, useState } from "react";

export function useIdleAnimation(enabled: boolean) {
  const [breathing, setBreathing] = useState(false);
  const [blinking, setBlinking] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setBreathing(false);
      setBlinking(false);
      return;
    }

    const timers = new Set<number>();
    const later = (callback: () => void, delay: number) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        callback();
      }, delay);
      timers.add(id);
    };

    const breathe = () => {
      setBreathing(true);
      later(() => setBreathing(false), 1200);
      later(breathe, 18000 + Math.random() * 8000);
    };

    const blink = () => {
      setBlinking(true);
      later(() => setBlinking(false), 120);
      later(blink, 8000 + Math.random() * 5000);
    };

    later(breathe, 1200);
    later(blink, 2500);

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
      setBreathing(false);
      setBlinking(false);
    };
  }, [enabled]);

  return { breathing, blinking };
}
