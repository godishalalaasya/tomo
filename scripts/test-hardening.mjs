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

const {
  APP_STORAGE_PREFIX,
  STORAGE_SCHEMA_VERSION,
  backupKey,
  clearAppStorage,
  countAppStorageKeys,
  decodeStoredValue,
  readStoredEntry,
  readStoredValue,
  removeStoredValue,
  writeStoredValue,
} = storage;
const { defaultSettings, normalizeSettings } = settingsModel;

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

check("settings default autostart and start-hidden to off", () => {
  assert.equal(defaultSettings.autostart, false);
  assert.equal(defaultSettings.startHidden, false);
});

check("settings normalize unsafe startup values to false", () => {
  const normalized = normalizeSettings({
    autostart: "yes",
    startHidden: 1,
    visibilityMode: "somewhere",
    summonHotkey: "   ",
  });
  assert.equal(normalized.autostart, false);
  assert.equal(normalized.startHidden, false);
  assert.equal(normalized.visibilityMode, "always");
  assert.equal(normalized.summonHotkey, defaultSettings.summonHotkey);
});

check("settings keep explicit startup and visibility choices", () => {
  const normalized = normalizeSettings({
    autostart: true,
    startHidden: true,
    visibilityMode: "summon",
    stuntFrequency: "extra",
    quietHoursStart: "23:30",
  });
  assert.equal(normalized.autostart, true);
  assert.equal(normalized.startHidden, true);
  assert.equal(normalized.visibilityMode, "summon");
  assert.equal(normalized.stuntFrequency, "extra");
  assert.equal(normalized.quietHoursStart, "23:30");
});

check("settings clamp numeric ranges and reject impossible times", () => {
  const normalized = normalizeSettings({
    focusMinutes: 999,
    dailyGoal: -10,
    stuntBudget: 50,
    quietHoursEnd: "25:99",
  });
  assert.equal(normalized.focusMinutes, 180);
  assert.equal(normalized.dailyGoal, 30);
  assert.equal(normalized.stuntBudget, 10);
  assert.equal(normalized.quietHoursEnd, defaultSettings.quietHoursEnd);
});

check("storage reads a valid primary value", () => {
  const store = new FakeStorage({ "tomo.tasks.v2": JSON.stringify([1, 2]) });
  assert.deepEqual(readStoredValue(store, "tomo.tasks.v2", []), [1, 2]);
});

check("storage writes the current schema envelope", () => {
  const store = new FakeStorage();
  assert.equal(writeStoredValue(store, "tomo.tasks.v2", [1]), true);
  const raw = JSON.parse(store.getItem("tomo.tasks.v2"));
  assert.equal(raw.tomoSchema, STORAGE_SCHEMA_VERSION);
  assert.deepEqual(raw.value, [1]);
});

check("storage reads a schema-wrapped value", () => {
  const store = new FakeStorage({
    "tomo.tasks.v2": JSON.stringify({
      tomoSchema: STORAGE_SCHEMA_VERSION,
      value: [5, 6],
    }),
  });
  assert.deepEqual(readStoredValue(store, "tomo.tasks.v2", []), [5, 6]);
});

check("storage migrates legacy unwrapped values through version zero", () => {
  const store = new FakeStorage({
    "tomo.tasks.v2": JSON.stringify([{ title: "legacy" }]),
  });
  const seen = [];
  const value = readStoredValue(
    store,
    "tomo.tasks.v2",
    [],
    (raw) => raw,
    (raw, fromVersion, key) => {
      seen.push([fromVersion, key]);
      return { ...raw[0], migrated: true };
    },
  );
  assert.deepEqual(seen, [[0, "tomo.tasks.v2"]]);
  assert.deepEqual(value, { title: "legacy", migrated: true });
});

check("storage refuses a newer schema and falls back to the backup", () => {
  const store = new FakeStorage({
    "tomo.tasks.v2": JSON.stringify({
      tomoSchema: STORAGE_SCHEMA_VERSION + 1,
      value: ["future"],
    }),
    [backupKey("tomo.tasks.v2")]: JSON.stringify(["safe"]),
  });
  assert.deepEqual(readStoredValue(store, "tomo.tasks.v2", []), ["safe"]);
});

check("storage will not overwrite a newer schema primary", () => {
  const raw = JSON.stringify({
    tomoSchema: STORAGE_SCHEMA_VERSION + 1,
    value: ["future"],
  });
  const store = new FakeStorage({ "tomo.tasks.v2": raw });
  assert.equal(writeStoredValue(store, "tomo.tasks.v2", ["mine"]), false);
  assert.equal(store.getItem("tomo.tasks.v2"), raw);
});

check("storage reads an entry without inventing a fallback", () => {
  const store = new FakeStorage();
  assert.equal(readStoredEntry(store, "tomo.tasks.v2"), null);
  writeStoredValue(store, "tomo.tasks.v2", [7]);
  assert.deepEqual(readStoredEntry(store, "tomo.tasks.v2"), {
    value: [7],
    schema: STORAGE_SCHEMA_VERSION,
  });
});

check("decode rejects a newer schema but accepts legacy raw json", () => {
  assert.deepEqual(decodeStoredValue("[1]", "tomo.tasks.v2"), [1]);
  assert.throws(() =>
    decodeStoredValue(
      JSON.stringify({
        tomoSchema: STORAGE_SCHEMA_VERSION + 1,
        value: [1],
      }),
      "tomo.tasks.v2",
    ),
  );
});

check("storage recovers from a corrupt primary via the backup", () => {
  const store = new FakeStorage({
    "tomo.tasks.v2": "{not json",
    [backupKey("tomo.tasks.v2")]: JSON.stringify([3, 4]),
  });
  assert.deepEqual(readStoredValue(store, "tomo.tasks.v2", []), [3, 4]);
});

check("storage falls back to the normalized default when both slots fail", () => {
  const store = new FakeStorage({
    "tomo.settings.v2": "{broken",
    [backupKey("tomo.settings.v2")]: "also broken",
  });
  const value = readStoredValue(
    store,
    "tomo.settings.v2",
    defaultSettings,
    normalizeSettings,
  );
  assert.equal(value.visibilityMode, "always");
  assert.equal(value.autostart, false);
});

check("storage keeps the previous good value as a backup", () => {
  const store = new FakeStorage({
    "tomo.path.v1": JSON.stringify({ subjects: ["old"] }),
  });
  assert.equal(
    writeStoredValue(store, "tomo.path.v1", { subjects: ["new"] }),
    true,
  );
  assert.equal(
    store.getItem(backupKey("tomo.path.v1")),
    JSON.stringify({ subjects: ["old"] }),
  );
  const primary = JSON.parse(store.getItem("tomo.path.v1"));
  assert.equal(primary.tomoSchema, STORAGE_SCHEMA_VERSION);
  assert.deepEqual(primary.value, { subjects: ["new"] });
});

check("storage never replaces a good backup with corrupt primary data", () => {
  const store = new FakeStorage({
    "tomo.path.v1": "{corrupt",
    [backupKey("tomo.path.v1")]: JSON.stringify({ subjects: ["good"] }),
  });
  writeStoredValue(store, "tomo.path.v1", { subjects: ["new"] });
  assert.equal(
    store.getItem(backupKey("tomo.path.v1")),
    JSON.stringify({ subjects: ["good"] }),
  );
});

check("storage remove clears both primary and backup slots", () => {
  const store = new FakeStorage({
    "tomo.voice.history.v1": "[]",
    [backupKey("tomo.voice.history.v1")]: "[1]",
  });
  removeStoredValue(store, "tomo.voice.history.v1");
  assert.equal(store.getItem("tomo.voice.history.v1"), null);
  assert.equal(store.getItem(backupKey("tomo.voice.history.v1")), null);
});

check("clear-app-storage removes Tomo keys and leaves other keys alone", () => {
  const store = new FakeStorage({
    "tomo.tasks.v2": "[]",
    "tomo.tasks.v2.bak": "[1]",
    "tomo.settings.v2": "{}",
    "vite.something": "keep",
  });
  const report = clearAppStorage(store);
  assert.equal(report.removed, 3);
  assert.equal(report.remaining, 0);
  assert.equal(store.getItem("vite.something"), "keep");
});

check("clear-app-storage reports remaining Tomo keys", () => {
  const store = new FakeStorage({
    "tomo.tasks.v2": "[]",
    "tomo.voice.v1": "{}",
  });
  const originalRemove = store.removeItem.bind(store);
  store.removeItem = (key) => {
    if (key === "tomo.voice.v1") return;
    originalRemove(key);
  };
  const report = clearAppStorage(store);
  assert.equal(report.removed, 1);
  assert.equal(report.remaining, 1);
  assert.equal(countAppStorageKeys(store), 1);
});

check("storage failures do not throw", () => {
  const store = new FakeStorage();
  store.getItem = () => {
    throw new Error("unavailable");
  };
  store.setItem = () => {
    throw new Error("quota");
  };
  store.removeItem = () => {
    throw new Error("unavailable");
  };
  assert.deepEqual(readStoredValue(store, "tomo.tasks.v2", []), []);
  assert.equal(writeStoredValue(store, "tomo.tasks.v2", []), false);
  removeStoredValue(store, "tomo.tasks.v2");
  assert.equal(APP_STORAGE_PREFIX, "tomo.");
});

console.log(`\n${checks}/${checks} hardening checks passed.`);
