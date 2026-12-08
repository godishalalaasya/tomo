import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const root = new URL("../", import.meta.url);
const cache = new Map();

function loadTs(relativePath) {
  if (cache.has(relativePath)) return cache.get(relativePath).exports;

  const source = fs.readFileSync(new URL(relativePath, root), "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText;

  const module = { exports: {} };
  cache.set(relativePath, module);

  const require = (id) => {
    if (!id.startsWith(".")) {
      throw new Error(`Unexpected runtime import ${id} in ${relativePath}`);
    }
    const resolved = path.posix.normalize(
      path.posix.join(path.posix.dirname(relativePath), id),
    );
    return loadTs(resolved.endsWith(".ts") ? resolved : `${resolved}.ts`);
  };

  new Function("exports", "module", "require", compiled)(
    module.exports,
    module,
    require,
  );
  return module.exports;
}

const storage = loadTs("src/lib/storage.ts");
const settingsModel = loadTs("src/lib/settings.ts");
const pathModel = loadTs("src/path/model.ts");
const pomodoroModel = loadTs("src/pomodoro/model.ts");
const voiceModel = loadTs("src/voice/model.ts");
const records = loadTs("src/lib/records.ts");
const backup = loadTs("src/lib/dataBackup.ts");

const {
  STORAGE_SCHEMA_VERSION,
  backupKey,
  clearAppStorage,
  countAppStorageKeys,
  writeStoredValue,
} = storage;
const { defaultSettings } = settingsModel;
const { DEFAULT_PATH, DEFAULT_GROWTH } = pathModel;
const { DEFAULT_POMODORO_CONFIG } = pomodoroModel;
const { DEFAULT_VOICE_CONFIG } = voiceModel;
const { normalizeTasks, normalizeSessions } = records;
const {
  APP_DATA_SPECS,
  BACKUP_APP_ID,
  BACKUP_FORMAT_VERSION,
  applyBackup,
  backupFileName,
  createBackup,
  describeBackup,
  parseBackup,
  serializeBackup,
  summarizeBackupFile,
  summarizeBackupValues,
} = backup;

let checks = 0;
function check(label, fn) {
  fn();
  checks += 1;
  console.log(`PASS  ${label}`);
}

class FakeStorage {
  constructor(entries = {}) {
    this.map = new Map(Object.entries(entries));
  }

  get length() {
    return this.map.size;
  }

  key(index) {
    return [...this.map.keys()][index] ?? null;
  }

  getItem(key) {
    return this.map.has(key) ? this.map.get(key) : null;
  }

  setItem(key, value) {
    this.map.set(key, String(value));
  }

  removeItem(key) {
    this.map.delete(key);
  }
}

const sampleTasks = [
  {
    id: "task-chem",
    title: "Review organic chemistry notes",
    subject: "College",
    done: false,
  },
  {
    id: "task-python",
    title: "Finish Python list exercises",
    subject: "Python",
    done: true,
  },
];
const sampleSessions = [
  {
    id: "session-1",
    date: "2026-12-08T10:00:00.000Z",
    minutes: 25,
    label: "Focus session",
    topicId: "topic-1",
    topicTitle: "College · Organic chemistry",
  },
];

function sampleValues() {
  return {
    "tomo.settings.v2": defaultSettings,
    "tomo.tasks.v2": sampleTasks,
    "tomo.sessions.v2": sampleSessions,
    "tomo.path.v1": DEFAULT_PATH,
    "tomo.growth.v1": DEFAULT_GROWTH,
    "tomo.pomodoro.v1": DEFAULT_POMODORO_CONFIG,
    "tomo.schedules.v1": [],
    "tomo.voice.v1": DEFAULT_VOICE_CONFIG,
    "tomo.voice.history.v1": [],
    "tomo.stunt-budget.v1": { date: "2026-12-08", spent: 2 },
  };
}

function seed(entries) {
  const store = new FakeStorage();
  for (const [key, value] of Object.entries(entries)) {
    assert.equal(writeStoredValue(store, key, value), true);
  }
  return store;
}

function storedValue(store, key) {
  return JSON.parse(store.getItem(key)).value;
}

function sampleBackupFile() {
  const file = createBackup(seed(sampleValues()), {
    appVersion: "0.8.0",
    now: new Date("2026-12-08T14:30:00.000Z"),
  });
  return JSON.parse(serializeBackup(file));
}

check("the backup registry covers every known persisted value", () => {
  assert.deepEqual(
    APP_DATA_SPECS.map((spec) => spec.key),
    Object.keys(sampleValues()),
  );
});

check("createBackup wraps every value in the current schema", () => {
  const file = createBackup(seed(sampleValues()), {
    appVersion: "0.8.0",
    now: new Date("2026-12-08T14:30:00.000Z"),
  });
  assert.equal(file.app, BACKUP_APP_ID);
  assert.equal(file.format, BACKUP_FORMAT_VERSION);
  assert.equal(file.appVersion, "0.8.0");
  assert.equal(file.exportedAt, "2026-12-08T14:30:00.000Z");
  assert.equal(Object.keys(file.values).length, APP_DATA_SPECS.length);
  for (const entry of Object.values(file.values)) {
    assert.equal(entry.schema, STORAGE_SCHEMA_VERSION);
  }
});

check("createBackup omits values that do not exist", () => {
  const store = seed({
    "tomo.tasks.v2": sampleTasks,
    "tomo.settings.v2": defaultSettings,
  });
  const file = createBackup(store);
  assert.deepEqual(Object.keys(file.values).sort(), [
    "tomo.settings.v2",
    "tomo.tasks.v2",
  ]);
});

check("createBackup recovers a corrupt primary from its backup", () => {
  const store = seed({ "tomo.tasks.v2": sampleTasks });
  // A second write rotates the first value into the backup slot.
  assert.equal(writeStoredValue(store, "tomo.tasks.v2", sampleTasks), true);
  store.setItem("tomo.tasks.v2", "{corrupt");
  const file = createBackup(store);
  assert.deepEqual(file.values["tomo.tasks.v2"].value, sampleTasks);
});

check("createBackup normalizes unsafe imported shapes", () => {
  const store = new FakeStorage({
    "tomo.settings.v2": JSON.stringify({
      tomoSchema: STORAGE_SCHEMA_VERSION,
      value: { focusMinutes: 999, dailyGoal: 5 },
    }),
    "tomo.tasks.v2": JSON.stringify({
      tomoSchema: STORAGE_SCHEMA_VERSION,
      value: [{ id: "ok", title: "Keep", subject: "", done: false }, {}],
    }),
  });
  const file = createBackup(store);
  assert.equal(file.values["tomo.settings.v2"].value.focusMinutes, 180);
  assert.equal(file.values["tomo.settings.v2"].value.dailyGoal, 30);
  assert.deepEqual(file.values["tomo.tasks.v2"].value, [
    { id: "ok", title: "Keep", subject: "", done: false },
  ]);
});

check("serialize and parse round-trip every value", () => {
  const file = createBackup(seed(sampleValues()), {
    appVersion: "0.8.0",
    now: new Date("2026-12-08T14:30:00.000Z"),
  });
  const parsed = parseBackup(serializeBackup(file));
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.values["tomo.tasks.v2"], sampleTasks);
  assert.deepEqual(parsed.values["tomo.sessions.v2"], sampleSessions);
  assert.equal(parsed.file.appVersion, "0.8.0");
  assert.equal(parsed.summary.tasks, 2);
  assert.equal(parsed.summary.tasksDone, 1);
  assert.equal(parsed.summary.sessions, 1);
  assert.equal(parsed.summary.subjects, DEFAULT_PATH.subjects.length);
  assert.equal(parsed.summary.presets, DEFAULT_POMODORO_CONFIG.presets.length);
});

check("parse rejects a file that is not valid JSON", () => {
  const parsed = parseBackup("{nope");
  assert.equal(parsed.ok, false);
  assert.match(parsed.error, /not valid JSON/i);
});

check("parse rejects a file from another app", () => {
  const file = sampleBackupFile();
  file.app = "another-app";
  const parsed = parseBackup(JSON.stringify(file));
  assert.equal(parsed.ok, false);
  assert.match(parsed.error, /not created by Tomo/i);
});

check("parse rejects an unsupported backup format", () => {
  const file = sampleBackupFile();
  file.format = 99;
  const parsed = parseBackup(JSON.stringify(file));
  assert.equal(parsed.ok, false);
  assert.match(parsed.error, /format is not supported/i);
});

check("parse rejects a backup with no values object", () => {
  const parsed = parseBackup(
    JSON.stringify({ app: "tomo", format: BACKUP_FORMAT_VERSION }),
  );
  assert.equal(parsed.ok, false);
  assert.match(parsed.error, /no Tomo records/i);
});

check("parse rejects an empty values object", () => {
  const parsed = parseBackup(
    JSON.stringify({
      app: "tomo",
      format: BACKUP_FORMAT_VERSION,
      values: {},
    }),
  );
  assert.equal(parsed.ok, false);
  assert.match(parsed.error, /no Tomo records/i);
});

check("parse rejects unknown keys instead of silently dropping data", () => {
  const file = sampleBackupFile();
  file.values["tomo.future.v9"] = {
    schema: STORAGE_SCHEMA_VERSION,
    value: { secret: true },
  };
  const parsed = parseBackup(JSON.stringify(file));
  assert.equal(parsed.ok, false);
  assert.match(parsed.error, /does not understand/i);
});

check("parse rejects backup slots as data", () => {
  const file = sampleBackupFile();
  file.values[backupKey("tomo.tasks.v2")] = {
    schema: STORAGE_SCHEMA_VERSION,
    value: [],
  };
  const parsed = parseBackup(JSON.stringify(file));
  assert.equal(parsed.ok, false);
  assert.match(parsed.error, /does not understand/i);
});

check("parse rejects entries without a schema version", () => {
  const file = sampleBackupFile();
  file.values["tomo.tasks.v2"] = { value: [] };
  const parsed = parseBackup(JSON.stringify(file));
  assert.equal(parsed.ok, false);
  assert.match(parsed.error, /schema version/i);
});

check("parse rejects values from a newer schema", () => {
  const file = sampleBackupFile();
  file.values["tomo.tasks.v2"].schema = STORAGE_SCHEMA_VERSION + 1;
  const parsed = parseBackup(JSON.stringify(file));
  assert.equal(parsed.ok, false);
  assert.match(parsed.error, /newer version of Tomo/i);
});

check("parse rejects a value with the wrong top-level shape", () => {
  const file = sampleBackupFile();
  file.values["tomo.tasks.v2"].value = { not: "an array" };
  const parsed = parseBackup(JSON.stringify(file));
  assert.equal(parsed.ok, false);
  assert.match(parsed.error, /wrong shape/i);
});

check("parse rejects an incomplete study path instead of defaulting it", () => {
  const file = sampleBackupFile();
  file.values["tomo.path.v1"].value = {};
  const parsed = parseBackup(JSON.stringify(file));
  assert.equal(parsed.ok, false);
  assert.match(parsed.error, /study path.*wrong shape/i);
});

check("parse rejects incomplete Pomodoro presets instead of defaulting them", () => {
  const file = sampleBackupFile();
  file.values["tomo.pomodoro.v1"].value = { activePresetId: "missing" };
  const parsed = parseBackup(JSON.stringify(file));
  assert.equal(parsed.ok, false);
  assert.match(parsed.error, /Pomodoro presets.*wrong shape/i);
});

check("parse rejects a malformed entry object", () => {
  const file = sampleBackupFile();
  file.values["tomo.tasks.v2"] = [];
  const parsed = parseBackup(JSON.stringify(file));
  assert.equal(parsed.ok, false);
  assert.match(parsed.error, /invalid/i);
});

check("parse accepts a legacy schema-zero value and migrates it", () => {
  const parsed = parseBackup(
    JSON.stringify({
      app: "tomo",
      format: BACKUP_FORMAT_VERSION,
      appVersion: "0.1.0",
      exportedAt: "",
      values: {
        "tomo.tasks.v2": {
          schema: 0,
          value: [
            { id: "legacy", title: "Legacy task", subject: "", done: false },
          ],
        },
      },
    }),
  );
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.values["tomo.tasks.v2"], [
    { id: "legacy", title: "Legacy task", subject: "", done: false },
  ]);
});

check("parse accepts a partial backup of known values", () => {
  const file = sampleBackupFile();
  delete file.values["tomo.path.v1"];
  delete file.values["tomo.schedules.v1"];
  const parsed = parseBackup(JSON.stringify(file));
  assert.equal(parsed.ok, true);
  assert.equal(parsed.summary.keys, APP_DATA_SPECS.length - 2);
  assert.equal(parsed.values["tomo.path.v1"], undefined);
});

check("applyBackup writes every value and keeps previous backups", () => {
  const store = seed({ "tomo.tasks.v2": [{ id: "old" }] });
  const previousPrimary = store.getItem("tomo.tasks.v2");
  const result = applyBackup(store, {
    "tomo.tasks.v2": sampleTasks,
    "tomo.settings.v2": defaultSettings,
  });
  assert.equal(result.ok, true);
  assert.equal(result.written, 2);
  assert.deepEqual(storedValue(store, "tomo.tasks.v2"), sampleTasks);
  assert.equal(store.getItem(backupKey("tomo.tasks.v2")), previousPrimary);
  assert.equal(
    JSON.parse(store.getItem("tomo.tasks.v2")).tomoSchema,
    STORAGE_SCHEMA_VERSION,
  );
});

check("applyBackup leaves values absent from the file untouched", () => {
  const store = seed({
    "tomo.tasks.v2": sampleTasks,
    "tomo.schedules.v1": [],
  });
  const schedulesRaw = store.getItem("tomo.schedules.v1");
  applyBackup(store, { "tomo.settings.v2": defaultSettings });
  assert.equal(store.getItem("tomo.schedules.v1"), schedulesRaw);
});

check("applyBackup rolls back every slot when a write fails", () => {
  const store = seed({
    "tomo.tasks.v2": sampleTasks,
    "tomo.settings.v2": defaultSettings,
  });
  const before = new Map();
  for (const key of ["tomo.tasks.v2", "tomo.settings.v2"]) {
    before.set(key, store.getItem(key));
    before.set(backupKey(key), store.getItem(backupKey(key)));
  }

  let failed = false;
  const originalSet = store.setItem.bind(store);
  store.setItem = (key, value) => {
    if (!failed && key === "tomo.settings.v2") {
      failed = true;
      throw new Error("quota");
    }
    originalSet(key, value);
  };

  const result = applyBackup(store, {
    "tomo.tasks.v2": [{ id: "new", title: "New", subject: "", done: false }],
    "tomo.settings.v2": { ...defaultSettings, dailyGoal: 30 },
  });

  assert.equal(result.ok, false);
  assert.equal(result.rolledBack, true);
  assert.equal(result.failedKey, "tomo.settings.v2");
  for (const [key, raw] of before) {
    assert.equal(store.getItem(key), raw, `${key} should be restored`);
  }
});

check("applyBackup refuses to overwrite a newer schema and rolls back", () => {
  const future = JSON.stringify({
    tomoSchema: STORAGE_SCHEMA_VERSION + 1,
    value: ["future"],
  });
  const store = new FakeStorage({
    "tomo.tasks.v2": future,
    "tomo.settings.v2": JSON.stringify({
      tomoSchema: STORAGE_SCHEMA_VERSION,
      value: defaultSettings,
    }),
  });
  const result = applyBackup(store, {
    "tomo.tasks.v2": sampleTasks,
    "tomo.settings.v2": defaultSettings,
  });
  assert.equal(result.ok, false);
  assert.equal(result.rolledBack, true);
  assert.equal(store.getItem("tomo.tasks.v2"), future);
  assert.deepEqual(storedValue(store, "tomo.settings.v2"), defaultSettings);
});

check("export, clear, and import restore the same data", () => {
  const store = seed(sampleValues());
  const text = serializeBackup(
    createBackup(store, {
      appVersion: "0.8.0",
      now: new Date("2026-12-08T14:30:00.000Z"),
    }),
  );
  const parsed = parseBackup(text);
  assert.equal(parsed.ok, true);

  const cleared = clearAppStorage(store);
  assert.equal(cleared.remaining, 0);
  assert.equal(countAppStorageKeys(store), 0);

  const applied = applyBackup(store, parsed.values);
  assert.equal(applied.ok, true);
  assert.equal(applied.written, APP_DATA_SPECS.length);
  assert.deepEqual(storedValue(store, "tomo.tasks.v2"), sampleTasks);
  assert.deepEqual(storedValue(store, "tomo.sessions.v2"), sampleSessions);
  assert.deepEqual(
    storedValue(store, "tomo.stunt-budget.v1"),
    { date: "2026-12-08", spent: 2 },
  );
});

check("backupFileName uses a local date and time", () => {
  assert.equal(
    backupFileName(new Date(2026, 11, 8, 14, 5)),
    "tomo-backup-2026-12-08-1405.json",
  );
});

check("the summary describes tasks, sessions, path, schedules, and presets", () => {
  const summary = summarizeBackupValues(sampleValues());
  const label = describeBackup(summary);
  assert.match(label, /2 tasks/);
  assert.match(label, /1 session/);
  assert.match(label, /subjects/);
  assert.match(label, /topics/);
  assert.match(label, /presets?/);

  const fileSummary = summarizeBackupFile({
    app: BACKUP_APP_ID,
    format: BACKUP_FORMAT_VERSION,
    appVersion: "0.8.0",
    exportedAt: "",
    values: {
      "tomo.tasks.v2": {
        schema: STORAGE_SCHEMA_VERSION,
        value: sampleTasks,
      },
    },
  });
  assert.equal(fileSummary.tasks, 2);
  assert.equal(fileSummary.sessions, 0);
});

check("task normalization drops invalid and duplicate records", () => {
  const tasks = normalizeTasks([
    { id: "a", title: "A", subject: "Math", done: true },
    { id: "a", title: "Duplicate", subject: "Math", done: false },
    { id: "", title: "No id", subject: "", done: false },
    { id: "b", title: "", subject: "", done: false },
    "not a task",
  ]);
  assert.deepEqual(tasks, [
    { id: "a", title: "A", subject: "Math", done: true },
  ]);
});

check("session normalization requires a valid date and minute count", () => {
  const sessions = normalizeSessions([
    {
      id: "s1",
      date: "2026-12-08T10:00:00.000Z",
      minutes: 25,
      label: "Focus",
      topicId: "",
      topicTitle: "",
    },
    {
      id: "s2",
      date: "not-a-date",
      minutes: 25,
      label: "Bad date",
    },
    { id: "s3", date: "2026-12-08T11:00:00.000Z", minutes: 0, label: "No time" },
    { id: "s4", date: "2026-12-08T12:00:00.000Z", minutes: 9999, label: "Long" },
  ]);
  assert.deepEqual(sessions, [
    {
      id: "s1",
      date: "2026-12-08T10:00:00.000Z",
      minutes: 25,
      label: "Focus",
    },
    {
      id: "s4",
      date: "2026-12-08T12:00:00.000Z",
      minutes: 1440,
      label: "Long",
    },
  ]);
});

console.log(`\n${checks}/${checks} data-backup checks passed.`);
