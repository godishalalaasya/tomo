/**
 * Synchronous app storage backed by atomic files written from Rust.
 *
 * The WebView keeps a small in-memory mirror so React can read values during
 * its first render, while writes are debounced and sent to native commands.
 * That keeps the existing model code synchronous without adding loading states
 * to every view, and it moves persistence out of WebView local storage, which
 * a profile reset can erase.
 *
 * Outside Tauri (plain Vite development and browser smoke tests) the same API
 * falls back to `window.localStorage`.
 */

import { invoke } from "@tauri-apps/api/core";
import {
  applyBackup,
  type BackupApplyResult,
} from "./dataBackup";
import {
  readLegacyLocalStorage,
  planLegacyMigration,
} from "./legacyMigration";
import {
  BACKUP_SUFFIX,
  backupKey,
  clearAppStorage,
  STORAGE_SCHEMA_VERSION,
  type StorageLike,
} from "./storage";
import { inTauri } from "./tauri";

const WRITE_DELAY_MS = 200;

type NativeSlot = {
  key: string;
  primary: string | null;
  backup: string | null;
};

type NativeSnapshot = {
  entries: NativeSlot[];
  legacyMigrationDone: boolean;
};

type NativeClearReport = {
  removed: number;
  remaining: number;
};

let appStorage: StorageLike | null = null;
let storageWarning: string | null = null;
let writeQueue: Promise<void> = Promise.resolve();
const warningListeners = new Set<(message: string) => void>();

function reportStorageWarning(message: string) {
  storageWarning = message;
  for (const listener of warningListeners) {
    try {
      listener(message);
    } catch {
      // A broken toast listener must not stop other listeners.
    }
  }
}

function isBackupSlot(slot: string) {
  return slot.endsWith(BACKUP_SUFFIX);
}

function baseKey(slot: string) {
  return isBackupSlot(slot) ? slot.slice(0, -BACKUP_SUFFIX.length) : slot;
}

function enqueueWrite(operation: () => Promise<unknown>) {
  writeQueue = writeQueue
    .then(operation)
    .then(() => undefined)
    .catch((error) => {
      console.error("Tomo could not save local data.", error);
      reportStorageWarning(
        "Tomo could not save a local change. Export a backup before closing.",
      );
    });
}

class FileBackedStorage implements StorageLike {
  private slots = new Map<string, string>();
  private timers = new Map<string, number>();

  constructor(entries: readonly NativeSlot[]) {
    for (const entry of entries) {
      if (entry.primary !== null) this.slots.set(entry.key, entry.primary);
      if (entry.backup !== null) {
        this.slots.set(backupKey(entry.key), entry.backup);
      }
    }
  }

  get length() {
    let count = 0;
    for (const slot of this.slots.keys()) {
      if (!isBackupSlot(slot)) count += 1;
    }
    return count;
  }

  key(index: number) {
    const primaries = [...this.slots.keys()].filter(
      (slot) => !isBackupSlot(slot),
    );
    return primaries[index] ?? null;
  }

  getItem(key: string) {
    return this.slots.has(key) ? (this.slots.get(key) as string) : null;
  }

  setItem(key: string, value: string) {
    this.slots.set(key, String(value));
    this.schedule(key);
  }

  removeItem(key: string) {
    this.slots.delete(key);
    this.schedule(key);
  }

  rawSlots() {
    return [...this.slots.keys()];
  }

  /** Adds a migrated value without queueing a second native write. */
  adopt(slot: string, value: string) {
    this.slots.set(slot, value);
  }

  reset() {
    for (const timer of this.timers.values()) window.clearTimeout(timer);
    this.timers.clear();
    this.slots.clear();
  }

  flushNow() {
    const slots = [...this.timers.keys()];
    for (const timer of this.timers.values()) window.clearTimeout(timer);
    this.timers.clear();

    // Persist backups before primaries. The native primary write rotates the
    // previous value into the backup slot anyway, so this keeps disk order
    // deterministic without changing the recovery result.
    slots.sort(
      (left, right) => Number(isBackupSlot(right)) - Number(isBackupSlot(left)),
    );
    for (const slot of slots) this.persist(slot);
  }

  private schedule(slot: string) {
    const existing = this.timers.get(slot);
    if (existing !== undefined) window.clearTimeout(existing);
    const timer = window.setTimeout(() => {
      this.timers.delete(slot);
      this.persist(slot);
    }, WRITE_DELAY_MS);
    this.timers.set(slot, timer);
  }

  private persist(slot: string) {
    const value = this.slots.get(slot);
    const backup = isBackupSlot(slot);
    const key = baseKey(slot);

    if (value === undefined) {
      enqueueWrite(() => invoke("storage_remove", { key, backup }));
      return;
    }

    enqueueWrite(() =>
      invoke(backup ? "storage_write_backup" : "storage_write", {
        key,
        value,
      }),
    );
  }
}

/**
 * Loads the native mirror before React renders. If the file store cannot be
 * opened (or older values cannot finish migrating), this session falls back to
 * WebView storage and records a warning for the first toast. Falling back keeps
 * the app usable and lets the user export a backup; it never deletes a file,
 * and migration retries on the next launch because the marker is only written
 * after every value reached disk.
 */
export async function initializeAppStorage(): Promise<void> {
  if (!inTauri()) {
    appStorage = window.localStorage;
    return;
  }

  let storage: FileBackedStorage;
  try {
    const snapshot = await invoke<NativeSnapshot>("storage_load");
    storage = new FileBackedStorage(snapshot.entries);
    if (!snapshot.legacyMigrationDone) {
      await migrateLegacyLocalStorage(storage);
    }
  } catch (error) {
    console.error("Tomo could not open its local data folder.", error);
    reportStorageWarning(
      "Tomo could not open its local data folder. This session is using WebView storage; export a backup before closing.",
    );
    appStorage = window.localStorage;
    return;
  }

  appStorage = storage;
}

async function migrateLegacyLocalStorage(storage: FileBackedStorage) {
  const entries = readLegacyLocalStorage(window.localStorage);
  const writes = planLegacyMigration(entries, new Set(storage.rawSlots()));

  for (const write of writes) {
    await invoke(write.backup ? "storage_write_backup" : "storage_write", {
      key: write.key,
      value: write.value,
    });
    storage.adopt(
      write.backup ? backupKey(write.key) : write.key,
      write.value,
    );
  }

  // Only mark the migration complete after every value reached disk. A failure
  // throws and the caller falls back to the untouched WebView copies, so a
  // later retry cannot mistake fresh defaults for older user data.
  await invoke("storage_mark_legacy_migrated");

  // File storage is canonical now. Drop the old copies only after the marker
  // succeeded, so a failed migration can retry on the next launch.
  for (const entry of entries) {
    try {
      window.localStorage.removeItem(entry.slot);
    } catch {
      // A stale copy is harmless once the marker exists.
    }
  }
}

export function getAppStorage(): StorageLike {
  if (appStorage) return appStorage;
  // initializeAppStorage runs before the first render. This fallback keeps a
  // stray early caller from throwing.
  appStorage = typeof window === "undefined" ? null : window.localStorage;
  if (!appStorage) throw new Error("Local storage is unavailable.");
  return appStorage;
}

/** Waits until every queued native write has finished. */
export async function flushAppStorage(): Promise<void> {
  const storage = appStorage;
  if (storage instanceof FileBackedStorage) storage.flushNow();
  await writeQueue;
}

export function takeStorageWarning(): string | null {
  const warning = storageWarning;
  storageWarning = null;
  return warning;
}

/** Reports storage failures that happen after startup (for example a failed save). */
export function subscribeStorageWarning(listener: (message: string) => void) {
  warningListeners.add(listener);
  return () => {
    warningListeners.delete(listener);
  };
}

/**
 * Writes a validated import through one native transaction. The native side
 * snapshots both slots for every key, writes all values, and restores the exact
 * previous bytes if any write fails.
 */
export async function importAppData(
  values: Record<string, unknown>,
): Promise<BackupApplyResult> {
  if (!inTauri()) {
    return applyBackup(window.localStorage, values);
  }

  const entries: { key: string; value: string }[] = [];
  for (const [key, value] of Object.entries(values)) {
    try {
      entries.push({
        key,
        value: JSON.stringify({ tomoSchema: STORAGE_SCHEMA_VERSION, value }),
      });
    } catch {
      return { ok: false, written: 0, failedKey: key, rolledBack: false };
    }
  }

  try {
    return await invoke<BackupApplyResult>("storage_import", { entries });
  } catch (error) {
    console.error("Tomo could not import local data.", error);
    return { ok: false, written: 0, failedKey: null, rolledBack: false };
  }
}

/**
 * Removes file storage plus any legacy WebView copies. Pending debounced writes
 * are flushed first so an old value cannot land after the clear.
 */
export async function clearAppData(): Promise<{
  removed: number;
  remaining: number;
}> {
  await flushAppStorage();
  const legacy = clearAppStorage(window.localStorage);

  if (!inTauri()) return legacy;

  try {
    const report = await invoke<NativeClearReport>("storage_clear");
    const storage = getAppStorage();
    if (storage instanceof FileBackedStorage) storage.reset();
    return {
      removed: report.removed + legacy.removed,
      remaining: report.remaining + legacy.remaining,
    };
  } catch (error) {
    console.error("Tomo could not clear its local data folder.", error);
    return {
      removed: legacy.removed,
      remaining: Math.max(1, legacy.remaining),
    };
  }
}
