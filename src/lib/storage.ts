/**
 * Small, crash-tolerant wrapper around a StorageLike implementation.
 *
 * In the app, StorageLike is backed by atomic JSON files in the app data
 * directory (see `fileStorage.ts`); tests and the browser fallback use a plain
 * local-storage-shaped object.
 *
 * Every app value is written inside a small schema envelope:
 *
 *   { "tomoSchema": 1, "value": ... }
 *
 * Values written by older builds (before the envelope existed) are read as
 * schema version 0 and migrated in memory, so an upgrade never drops data.
 * Every value also keeps a previous-good backup at `${key}.bak`; reads try the
 * primary slot first, then the backup, so a half-written or corrupted JSON
 * value cannot wipe a user's study path, sessions, or preferences.
 */

export const APP_STORAGE_PREFIX = "tomo.";
export const BACKUP_SUFFIX = ".bak";

/** Version of the value envelope, not of the app or of an individual key. */
export const STORAGE_SCHEMA_VERSION = 1;

const SCHEMA_FIELD = "tomoSchema";

export type StorageLike = {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type StoredEnvelope = {
  tomoSchema: number;
  value: unknown;
};

/**
 * A future schema can register a migration here. `fromVersion` is the version
 * stored on disk; return the value in the shape expected by the next version.
 */
export type StoredValueMigration = (
  value: unknown,
  fromVersion: number,
  key: string,
) => unknown;

export type StoredEntry<T> = {
  value: T;
  schema: number;
};

export function backupKey(key: string) {
  return `${key}${BACKUP_SUFFIX}`;
}

function asEnvelope(parsed: unknown): StoredEnvelope | null {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const raw = parsed as Record<string, unknown>;
  const schema = raw[SCHEMA_FIELD];
  if (typeof schema !== "number" || !Number.isInteger(schema) || schema < 0) {
    return null;
  }
  if (!Object.prototype.hasOwnProperty.call(raw, "value")) return null;
  return { tomoSchema: schema, value: raw.value };
}

/**
 * Applies registered migrations until the value reaches the current schema.
 * Version 0 is the legacy, unwrapped format used before schema envelopes.
 */
export function migrateStoredValue(
  value: unknown,
  fromVersion: number,
  key: string,
  migrate?: StoredValueMigration,
): unknown {
  let current = value;
  let version = fromVersion;
  while (version < STORAGE_SCHEMA_VERSION) {
    current = migrate ? migrate(current, version, key) : current;
    version += 1;
  }
  return current;
}

/** Decodes one raw stored string, rejecting unreadable or newer schemas. */
export function decodeStoredValue(
  raw: string,
  key: string,
  migrate?: StoredValueMigration,
): unknown {
  const parsed = JSON.parse(raw) as unknown;
  const envelope = asEnvelope(parsed);
  if (!envelope) {
    // Legacy values have no envelope. They were written by the current data
    // model, so version 0 migrations are shape-compatible no-ops by default.
    return migrateStoredValue(parsed, 0, key, migrate);
  }
  if (envelope.tomoSchema > STORAGE_SCHEMA_VERSION) {
    throw new Error(`Stored value ${key} uses a newer schema.`);
  }
  return migrateStoredValue(
    envelope.value,
    envelope.tomoSchema,
    key,
    migrate,
  );
}

/**
 * Reads the first valid primary or backup slot. Returns null instead of a
 * fallback so data export can tell missing data from an empty value.
 */
export function readStoredEntry<T>(
  storage: StorageLike,
  key: string,
  normalize?: (value: unknown) => T,
  migrate?: StoredValueMigration,
): StoredEntry<T> | null {
  for (const candidate of [key, backupKey(key)]) {
    let raw: string | null;
    try {
      raw = storage.getItem(candidate);
    } catch {
      continue;
    }
    if (!raw) continue;
    try {
      const decoded = decodeStoredValue(raw, key, migrate);
      return {
        value: normalize ? normalize(decoded) : (decoded as T),
        schema: STORAGE_SCHEMA_VERSION,
      };
    } catch {
      // A corrupt primary value falls through to the previous-good backup.
      // A throwing normalizer or newer schema is treated the same way.
    }
  }
  return null;
}

export function readStoredValue<T>(
  storage: StorageLike,
  key: string,
  fallback: T,
  normalize?: (value: unknown) => T,
  migrate?: StoredValueMigration,
): T {
  const entry = readStoredEntry(storage, key, normalize, migrate);
  if (entry) return entry.value;
  try {
    return normalize ? normalize(fallback) : fallback;
  } catch {
    return fallback;
  }
}

function hasNewerPrimarySchema(storage: StorageLike, key: string) {
  try {
    const raw = storage.getItem(key);
    if (!raw) return false;
    const envelope = asEnvelope(JSON.parse(raw) as unknown);
    return Boolean(
      envelope && envelope.tomoSchema > STORAGE_SCHEMA_VERSION,
    );
  } catch {
    return false;
  }
}

/**
 * Writes the current schema envelope and rotates the previous valid value into
 * the backup slot. Refuses to overwrite data written by a newer app build, so
 * a downgrade cannot silently destroy fields this build does not understand.
 */
export function writeStoredValue<T>(
  storage: StorageLike,
  key: string,
  value: T,
): boolean {
  if (hasNewerPrimarySchema(storage, key)) return false;

  let serialized: string;
  try {
    const envelope: StoredEnvelope = {
      tomoSchema: STORAGE_SCHEMA_VERSION,
      value,
    };
    const encoded = JSON.stringify(envelope);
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
