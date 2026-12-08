/**
 * One-time move from WebView local storage to file storage.
 *
 * The planner is pure so the migration order and overwrite rules can be tested
 * without Tauri. Existing file slots always win: a retry after a partial
 * migration may add missing values, but never replaces data that already
 * reached disk.
 */

import {
  APP_STORAGE_PREFIX,
  BACKUP_SUFFIX,
  type StorageLike,
} from "./storage";

export const IMPORT_NOTICE_KEY = "tomo.import-notice";

export type LegacySlotEntry = {
  slot: string;
  value: string;
};

export type LegacyMigrationWrite = {
  /** Base key without the backup suffix. */
  key: string;
  value: string;
  backup: boolean;
};

/** Reads every legacy `tomo.` slot except the short-lived import notice. */
export function readLegacyLocalStorage(
  storage: StorageLike,
): LegacySlotEntry[] {
  const entries: LegacySlotEntry[] = [];
  let length = 0;
  try {
    length = storage.length;
  } catch {
    return entries;
  }

  for (let index = 0; index < length; index += 1) {
    let slot: string | null = null;
    try {
      slot = storage.key(index);
    } catch {
      continue;
    }
    if (
      !slot ||
      !slot.startsWith(APP_STORAGE_PREFIX) ||
      slot === IMPORT_NOTICE_KEY
    ) {
      continue;
    }
    try {
      const value = storage.getItem(slot);
      if (value !== null) entries.push({ slot, value });
    } catch {
      // An unreadable legacy slot cannot be migrated.
    }
  }

  return entries;
}

export function planLegacyMigration(
  entries: readonly LegacySlotEntry[],
  existingSlots: ReadonlySet<string>,
): LegacyMigrationWrite[] {
  const writes: LegacyMigrationWrite[] = [];

  for (const { slot, value } of entries) {
    if (!slot.startsWith(APP_STORAGE_PREFIX)) continue;
    if (slot === IMPORT_NOTICE_KEY) continue;
    if (existingSlots.has(slot)) continue;

    const backup = slot.endsWith(BACKUP_SUFFIX);
    const key = backup ? slot.slice(0, -BACKUP_SUFFIX.length) : slot;
    if (!key.startsWith(APP_STORAGE_PREFIX)) continue;

    writes.push({ key, value, backup });
  }

  return writes;
}
