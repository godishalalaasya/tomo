import { useEffect, useState } from "react";
import { getAppStorage } from "./fileStorage";
import { readStoredValue, writeStoredValue } from "./storage";

export function usePersistentState<T>(
  key: string,
  initialValue: T,
  normalize?: (value: unknown) => T,
) {
  const [value, setValue] = useState<T>(() =>
    readStoredValue(getAppStorage(), key, initialValue, normalize),
  );

  useEffect(() => {
    // Writes go through the file-backed storage facade, which keeps the
    // previous good value as `${key}.bak`. A corrupt primary value is recovered
    // on the next read instead of silently resetting data.
    writeStoredValue(getAppStorage(), key, value);
  }, [key, value]);

  return [value, setValue] as const;
}
