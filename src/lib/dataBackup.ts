/**
 * Local data export and import.
 *
 * The backup is one JSON file with every persisted Tomo value. Each value is
 * wrapped in the same schema envelope used by local storage, so a future build
 * can migrate an old backup instead of guessing at its shape.
 *
 * This module is pure: it never touches the DOM or a real browser. The App
 * passes the app storage facade, downloads the file, and performs the reload
 * after a successful import. In the Tauri build the actual write is one native
 * transaction; the browser fallback applies the same values to local storage.
 */

import { normalizeGrowth, normalizePath } from "../path/model";
import type { PomodoroConfig } from "../pomodoro/model";
import { normalizePomodoroConfig } from "../pomodoro/model";
import type { ScheduleEntry } from "../schedule/model";
import { normalizeSchedules } from "../schedule/model";
import type { VoiceExchange } from "../voice/model";
import {
  normalizeVoiceConfig,
  normalizeVoiceHistory,
} from "../voice/model";
import { normalizeSessions, normalizeTasks } from "./records";
import { normalizeSettings } from "./settings";
import type { StudySession, Task } from "../types";
import { normalizeStuntBudget } from "./stuntBudget";
import {
  backupKey,
  migrateStoredValue,
  readStoredEntry,
  STORAGE_SCHEMA_VERSION,
  writeStoredValue,
  type StorageLike,
} from "./storage";

export const BACKUP_APP_ID = "tomo";
export const BACKUP_FORMAT_VERSION = 1;

type AppDataSpec = {
  key: string;
  label: string;
  kind: "array" | "object";
  normalize: (value: unknown) => unknown;
  /** Optional structural check before the normalizer can substitute defaults. */
  validate?: (value: unknown) => boolean;
};

/**
 * Every persisted value the current build understands. Export only includes
 * slots that actually exist; import rejects keys this build does not know, so
 * an older app cannot silently swallow a newer backup.
 */
export const APP_DATA_SPECS: readonly AppDataSpec[] = [
  {
    key: "tomo.settings.v2",
    label: "settings",
    kind: "object",
    normalize: normalizeSettings,
  },
  {
    key: "tomo.tasks.v2",
    label: "tasks",
    kind: "array",
    normalize: normalizeTasks,
  },
  {
    key: "tomo.sessions.v2",
    label: "sessions",
    kind: "array",
    normalize: normalizeSessions,
  },
  {
    key: "tomo.path.v1",
    label: "study path",
    kind: "object",
    normalize: normalizePath,
    validate: (value) => isRecord(value) && Array.isArray(value.subjects),
  },
  {
    key: "tomo.growth.v1",
    label: "growth",
    kind: "object",
    normalize: normalizeGrowth,
  },
  {
    key: "tomo.pomodoro.v1",
    label: "Pomodoro presets",
    kind: "object",
    normalize: normalizePomodoroConfig,
    validate: (value) => isRecord(value) && Array.isArray(value.presets),
  },
  {
    key: "tomo.schedules.v1",
    label: "schedules",
    kind: "array",
    normalize: normalizeSchedules,
  },
  {
    key: "tomo.voice.v1",
    label: "voice settings",
    kind: "object",
    normalize: normalizeVoiceConfig,
  },
  {
    key: "tomo.voice.history.v1",
    label: "saved transcripts",
    kind: "array",
    normalize: normalizeVoiceHistory,
  },
  {
    key: "tomo.stunt-budget.v1",
    label: "stunt budget",
    kind: "object",
    normalize: normalizeStuntBudget,
  },
];

const specByKey = new Map(APP_DATA_SPECS.map((spec) => [spec.key, spec]));

export type BackupValue = {
  schema: number;
  value: unknown;
};

export type BackupFile = {
  app: typeof BACKUP_APP_ID;
  format: number;
  appVersion: string;
  exportedAt: string;
  values: Record<string, BackupValue>;
};

export type BackupSummary = {
  keys: number;
  tasks: number;
  tasksDone: number;
  sessions: number;
  subjects: number;
  topics: number;
  milestones: number;
  schedules: number;
  presets: number;
  transcripts: number;
};

export type BackupParseSuccess = {
  ok: true;
  file: BackupFile;
  /** Normalized values, ready to write with `applyBackup`. */
  values: Record<string, unknown>;
  summary: BackupSummary;
};

export type BackupParseFailure = {
  ok: false;
  error: string;
};

export type BackupParseResult = BackupParseSuccess | BackupParseFailure;

export type BackupApplyResult = {
  ok: boolean;
  written: number;
  failedKey: string | null;
  rolledBack: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function text(value: unknown, maxLength: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

/**
 * Serializes every known local value into the backup shape. Values are
 * normalized while reading so a corrupt primary falls back to the backup slot
 * instead of producing an unusable file.
 */
export function createBackup(
  storage: StorageLike,
  options: { appVersion?: string; now?: Date } = {},
): BackupFile {
  const values: Record<string, BackupValue> = {};

  for (const spec of APP_DATA_SPECS) {
    const entry = readStoredEntry(storage, spec.key, spec.normalize);
    if (!entry) continue;
    values[spec.key] = {
      schema: STORAGE_SCHEMA_VERSION,
      value: entry.value,
    };
  }

  return {
    app: BACKUP_APP_ID,
    format: BACKUP_FORMAT_VERSION,
    appVersion: text(options.appVersion, 40),
    exportedAt: (options.now ?? new Date()).toISOString(),
    values,
  };
}

export function serializeBackup(file: BackupFile): string {
  return `${JSON.stringify(file, null, 2)}\n`;
}

/** Returns a local-time filename such as `tomo-backup-2026-12-08-1432.json`. */
export function backupFileName(now = new Date()): string {
  const pad = (value: number) => value.toString().padStart(2, "0");
  return [
    "tomo-backup",
    `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    `${pad(now.getHours())}${pad(now.getMinutes())}`,
  ].join("-") + ".json";
}

function summarizePath(value: unknown) {
  if (!isRecord(value) || !Array.isArray(value.subjects)) {
    return { subjects: 0, topics: 0, milestones: 0 };
  }
  let topics = 0;
  let milestones = 0;
  for (const subject of value.subjects) {
    if (!isRecord(subject) || !Array.isArray(subject.topics)) continue;
    topics += subject.topics.length;
    for (const topic of subject.topics) {
      if (isRecord(topic) && Array.isArray(topic.milestones)) {
        milestones += topic.milestones.length;
      }
    }
  }
  return { subjects: value.subjects.length, topics, milestones };
}

export function summarizeBackupValues(
  values: Record<string, unknown>,
): BackupSummary {
  const tasks = Array.isArray(values["tomo.tasks.v2"])
    ? (values["tomo.tasks.v2"] as Task[])
    : [];
  const sessions = Array.isArray(values["tomo.sessions.v2"])
    ? (values["tomo.sessions.v2"] as StudySession[])
    : [];
  const schedules = Array.isArray(values["tomo.schedules.v1"])
    ? (values["tomo.schedules.v1"] as ScheduleEntry[])
    : [];
  const pomodoro = values["tomo.pomodoro.v1"] as PomodoroConfig | undefined;
  const history = Array.isArray(values["tomo.voice.history.v1"])
    ? (values["tomo.voice.history.v1"] as VoiceExchange[])
    : [];
  const path = summarizePath(values["tomo.path.v1"]);

  return {
    keys: Object.keys(values).length,
    tasks: tasks.length,
    tasksDone: tasks.filter(
      (task) => isRecord(task) && task.done === true,
    ).length,
    sessions: sessions.length,
    ...path,
    schedules: schedules.length,
    presets: pomodoro && Array.isArray(pomodoro.presets)
      ? pomodoro.presets.length
      : 0,
    transcripts: history.length,
  };
}

export function summarizeBackupFile(file: BackupFile): BackupSummary {
  const values: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(file.values)) {
    values[key] = entry.value;
  }
  return summarizeBackupValues(values);
}

function plural(count: number, singular: string) {
  return `${count} ${singular}${count === 1 ? "" : "s"}`;
}

export function describeBackup(summary: BackupSummary): string {
  const parts = [
    plural(summary.tasks, "task"),
    plural(summary.sessions, "session"),
    `${plural(summary.subjects, "subject")} / ${plural(summary.topics, "topic")} / ${plural(summary.milestones, "milestone")}`,
    plural(summary.schedules, "schedule"),
    plural(summary.presets, "preset"),
  ];
  if (summary.transcripts > 0) {
    parts.push(plural(summary.transcripts, "saved transcript"));
  }
  return parts.join(" · ");
}

/**
 * Validates an imported file without touching storage. The whole file is
 * rejected if any Tomo value is malformed, from a newer schema, or unknown, so
 * a bad import cannot partially overwrite good data.
 */
export function parseBackup(input: string): BackupParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(input) as unknown;
  } catch {
    return { ok: false, error: "That file is not valid JSON." };
  }
  if (!isRecord(parsed)) {
    return { ok: false, error: "That file is not a Tomo backup." };
  }
  if (parsed.app !== BACKUP_APP_ID) {
    return { ok: false, error: "That file was not created by Tomo." };
  }
  if (parsed.format !== BACKUP_FORMAT_VERSION) {
    return {
      ok: false,
      error: "That backup format is not supported by this version of Tomo.",
    };
  }
  if (!isRecord(parsed.values)) {
    return { ok: false, error: "That backup has no Tomo records." };
  }

  const values: Record<string, unknown> = {};
  const exportedValues = parsed.values;

  for (const [key, rawEntry] of Object.entries(exportedValues)) {
    const spec = specByKey.get(key);
    if (!spec) {
      return {
        ok: false,
        error: `That backup contains ${key}, which this version of Tomo does not understand.`,
      };
    }
    if (!isRecord(rawEntry)) {
      return {
        ok: false,
        error: `The backup entry for ${spec.label} is invalid.`,
      };
    }
    const schema = rawEntry.schema;
    if (
      typeof schema !== "number" ||
      !Number.isInteger(schema) ||
      schema < 0
    ) {
      return {
        ok: false,
        error: `The backup entry for ${spec.label} has no schema version.`,
      };
    }
    if (schema > STORAGE_SCHEMA_VERSION) {
      return {
        ok: false,
        error: `${spec.label} was saved by a newer version of Tomo. Update Tomo before importing it.`,
      };
    }
    if (!Object.prototype.hasOwnProperty.call(rawEntry, "value")) {
      return {
        ok: false,
        error: `The backup entry for ${spec.label} has no value.`,
      };
    }

    let payload: unknown;
    try {
      payload = migrateStoredValue(rawEntry.value, schema, key);
    } catch {
      return {
        ok: false,
        error: `The backup entry for ${spec.label} could not be migrated.`,
      };
    }

    const matchesKind =
      spec.kind === "array" ? Array.isArray(payload) : isRecord(payload);
    if (!matchesKind || (spec.validate && !spec.validate(payload))) {
      return {
        ok: false,
        error: `The backup entry for ${spec.label} has the wrong shape.`,
      };
    }

    try {
      values[key] = spec.normalize(payload);
    } catch {
      return {
        ok: false,
        error: `The backup entry for ${spec.label} is invalid.`,
      };
    }
  }

  if (Object.keys(values).length === 0) {
    return { ok: false, error: "That backup has no Tomo records." };
  }

  const file: BackupFile = {
    app: BACKUP_APP_ID,
    format: BACKUP_FORMAT_VERSION,
    appVersion: text(parsed.appVersion, 40),
    exportedAt: text(parsed.exportedAt, 80),
    values: exportedValues as Record<string, BackupValue>,
  };

  return {
    ok: true,
    file,
    values,
    summary: summarizeBackupValues(values),
  };
}

/**
 * Writes all validated values. The previous primary and backup slots are
 * snapshotted first; if any write fails, every touched slot is restored so an
 * import cannot leave a half-replaced study path.
 */
export function applyBackup(
  storage: StorageLike,
  values: Record<string, unknown>,
): BackupApplyResult {
  const keys = Object.keys(values);
  const snapshot = new Map<string, string | null>();

  try {
    for (const key of keys) {
      for (const slot of [key, backupKey(key)]) {
        snapshot.set(slot, storage.getItem(slot));
      }
    }
  } catch {
    return { ok: false, written: 0, failedKey: null, rolledBack: false };
  }

  const restore = () => {
    let restored = true;
    for (const [slot, raw] of snapshot) {
      try {
        if (raw === null) storage.removeItem(slot);
        else storage.setItem(slot, raw);
      } catch {
        restored = false;
      }
    }
    return restored;
  };

  for (let index = 0; index < keys.length; index += 1) {
    const key = keys[index];
    if (!writeStoredValue(storage, key, values[key])) {
      return {
        ok: false,
        written: index,
        failedKey: key,
        rolledBack: restore(),
      };
    }
  }

  return {
    ok: true,
    written: keys.length,
    failedKey: null,
    rolledBack: false,
  };
}
