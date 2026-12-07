/**
 * Small, crash-tolerant wrapper around WebView local storage.
 *
 * Every app value keeps a previous-good backup at `${key}.bak`. Reads try the
 * primary slot first, then the backup, so a half-written or corrupted JSON
 * value cannot wipe a user's study path, sessions, or preferences.
 */

export const APP_STORAGE_PREFIX = "tomo.";
export const BACKUP_SUFFIX = ".bak";

export type StorageLike = {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export function backupKey(key: string) {
  return `${key}${BACKUP_SUFFIX}`;
}

export function readStoredValue<T>(
  storage: StorageLike,
  key: string,
  fallback: T,
  normalize?: (value: unknown) => T,
): T {
  for (const candidate of [key, backupKey(key)]) {
    let raw: string | null;
    try {
      raw = storage.getItem(candidate);
    } catch {
      continue;
    }
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as unknown;
      return normalize ? normalize(parsed) : (parsed as T);
    } catch {
      // A corrupt primary value falls through to the previous-good backup.
      // A throwing normalizer is treated the same way.
    }
  }
  try {
    return normalize ? normalize(fallback) : fallback;
  } catch {
    return fallback;
  }
}

export function writeStoredValue<T>(
  storage: StorageLike,
  key: string,
  value: T,
): boolean {
  let serialized: string;
  try {
    const encoded = JSON.stringify(value);
    if (typeof encoded !== "string") return false;
    serialized = encoded;
  } catch {
    return false;
  }

  try {
    const previous = storage.getItem(key);
    if (previous) {
      try {
        // Never replace a good backup with corrupt data.
        JSON.parse(previous);
        storage.setItem(backupKey(key), previous);
      } catch {
        // Keep the existing backup.
      }
    }
  } catch {
    // The backup is best-effort; the primary write below is the real goal.
  }

  try {
    storage.setItem(key, serialized);
    return true;
  } catch {
    return false;
  }
}

export function removeStoredValue(storage: StorageLike, key: string) {
  try {
    storage.removeItem(key);
  } catch {
    // Ignore unavailable storage.
  }
  try {
    storage.removeItem(backupKey(key));
  } catch {
    // Ignore unavailable storage.
  }
}

export function countAppStorageKeys(storage: StorageLike): number {
  let count = 0;
  try {
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key && key.startsWith(APP_STORAGE_PREFIX)) count += 1;
    }
  } catch {
    return count;
  }
  return count;
}

/**
 * Removes every Tomo key, including backups, and reports what remains so
 * Settings can verify the clear instead of only claiming it happened.
 */
export function clearAppStorage(storage: StorageLike): {
  removed: number;
  remaining: number;
} {
  const keys: string[] = [];
  try {
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key && key.startsWith(APP_STORAGE_PREFIX)) keys.push(key);
    }
  } catch {
    return { removed: 0, remaining: countAppStorageKeys(storage) };
  }

  for (const key of keys) {
    try {
      storage.removeItem(key);
    } catch {
      // Report it as remaining below.
    }
  }

  const remaining = countAppStorageKeys(storage);
  return {
    // A storage implementation can ignore removeItem without throwing, so the
    // verified remaining count is the source of truth.
    removed: Math.max(0, keys.length - remaining),
    remaining,
  };
}
