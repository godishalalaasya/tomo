import { useEffect, useState } from "react";
import { readStoredValue, writeStoredValue } from "./storage";

export function usePersistentState<T>(
  key: string,
  initialValue: T,
  normalize?: (value: unknown) => T,
) {
  const [value, setValue] = useState<T>(() =>
    readStoredValue(window.localStorage, key, initialValue, normalize),
  );

  useEffect(() => {
    // Writes keep the previous good value as `${key}.bak`. A corrupt primary
    // value is recovered on the next read instead of silently resetting data.
    writeStoredValue(window.localStorage, key, value);
  }, [key, value]);

  return [value, setValue] as const;
}
