import { useEffect, useState } from "react";

export function usePersistentState<T>(
  key: string,
  initialValue: T,
  normalize?: (value: unknown) => T,
) {
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = window.localStorage.getItem(key);
      const parsed = stored ? (JSON.parse(stored) as unknown) : initialValue;
      return normalize ? normalize(parsed) : (parsed as T);
    } catch {
      return normalize ? normalize(initialValue) : initialValue;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Local persistence is a convenience; the app still works without it.
    }
  }, [key, value]);

  return [value, setValue] as const;
}
