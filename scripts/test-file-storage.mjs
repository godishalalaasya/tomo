import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const root = new URL("../", import.meta.url);
const cache = new Map();
let invokeStub = async () => null;
const stubs = new Map([
  ["@tauri-apps/api/core", { invoke: (...args) => invokeStub(...args) }],
]);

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
      if (stubs.has(id)) return stubs.get(id);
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

const migration = loadTs("src/lib/legacyMigration.ts");

const {
  IMPORT_NOTICE_KEY,
  planLegacyMigration,
  readLegacyLocalStorage,
} = migration;

let checks = 0;
async function check(label, fn) {
  await fn();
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

const primary = JSON.stringify({
  tomoSchema: 1,
  value: [{ id: "task-1" }],
});
const backup = JSON.stringify({ tomoSchema: 1, value: [] });

await check("legacy reader picks up Tomo primaries and backups", () => {
  const storage = new FakeStorage({
    "tomo.tasks.v2": primary,
    "tomo.tasks.v2.bak": backup,
    "other.settings": "{}",
    [IMPORT_NOTICE_KEY]: "{}",
  });
  const entries = readLegacyLocalStorage(storage);
  assert.deepEqual(
    entries.map((entry) => entry.slot),
    ["tomo.tasks.v2", "tomo.tasks.v2.bak"],
  );
  assert.equal(entries[0].value, primary);
  assert.equal(entries[1].value, backup);
});

await check("legacy reader contains storage errors instead of throwing", () => {
  const storage = {
    get length() {
      throw new Error("unavailable");
    },
    key() {
      return null;
    },
    getItem() {
      return null;
    },
    setItem() {},
    removeItem() {},
  };
  assert.deepEqual(readLegacyLocalStorage(storage), []);
});

await check("planner writes missing primary values", () => {
  const writes = planLegacyMigration(
    [{ slot: "tomo.tasks.v2", value: primary }],
    new Set(),
  );
  assert.deepEqual(writes, [
    { key: "tomo.tasks.v2", value: primary, backup: false },
  ]);
});

await check("planner moves backup slots to the backup path", () => {
  const writes = planLegacyMigration(
    [{ slot: "tomo.tasks.v2.bak", value: backup }],
    new Set(),
  );
  assert.deepEqual(writes, [
    { key: "tomo.tasks.v2", value: backup, backup: true },
  ]);
});

await check("planner never overwrites a slot that already reached disk", () => {
  const writes = planLegacyMigration(
    [
      { slot: "tomo.tasks.v2", value: primary },
      { slot: "tomo.tasks.v2.bak", value: backup },
    ],
    new Set(["tomo.tasks.v2"]),
  );
  assert.deepEqual(writes, [
    { key: "tomo.tasks.v2", value: backup, backup: true },
  ]);
});

await check("planner ignores the import notice and unrelated keys", () => {
  const writes = planLegacyMigration(
    [
      { slot: IMPORT_NOTICE_KEY, value: "{}" },
      { slot: "other.tasks", value: primary },
      { slot: "tomo.tasks.v2", value: primary },
    ],
    new Set(),
  );
  assert.deepEqual(writes, [
    { key: "tomo.tasks.v2", value: primary, backup: false },
  ]);
});

await check("planner skips a backup slot whose base key is not a Tomo key", () => {
  const writes = planLegacyMigration(
    [{ slot: "tomo.bak", value: backup }],
    new Set(),
  );
  assert.deepEqual(writes, []);
});

// ── File-backed facade with a stubbed Tauri bridge ──────────────────────
const calls = [];
const tasksPrimary = JSON.stringify({
  tomoSchema: 1,
  value: [{ id: "kept-task" }],
});
const legacySettings = JSON.stringify({
  tomoSchema: 1,
  value: { dailyGoal: 30 },
});
const legacySettingsBackup = JSON.stringify({
  tomoSchema: 1,
  value: { dailyGoal: 60 },
});
const local = new FakeStorage({
  "tomo.settings.v2": legacySettings,
  "tomo.settings.v2.bak": legacySettingsBackup,
  [IMPORT_NOTICE_KEY]: "{}",
});

global.window = {
  __TAURI_INTERNALS__: {},
  localStorage: local,
  setTimeout,
  clearTimeout,
};

invokeStub = async (command, args = {}) => {
  calls.push({ command, args });
  if (command === "storage_load") {
    return {
      entries: [{ key: "tomo.tasks.v2", primary: tasksPrimary, backup: null }],
      legacyMigrationDone: false,
    };
  }
  if (command === "storage_clear") {
    return { removed: 2, remaining: 0 };
  }
  if (command === "storage_import") {
    return {
      ok: true,
      written: args.entries.length,
      failedKey: null,
      rolledBack: false,
    };
  }
  return null;
};

const fileStorage = loadTs("src/lib/fileStorage.ts");
const storageModule = loadTs("src/lib/storage.ts");
let facadeReady = false;

await check("initialize loads native values and migrates legacy slots", async () => {
  await fileStorage.initializeAppStorage();
  facadeReady = true;

  const storage = fileStorage.getAppStorage();
  assert.equal(storage.getItem("tomo.tasks.v2"), tasksPrimary);
  assert.equal(storage.getItem("tomo.settings.v2"), legacySettings);
  assert.equal(storage.getItem("tomo.settings.v2.bak"), legacySettingsBackup);
  assert.equal(local.getItem("tomo.settings.v2"), null);
  assert.equal(local.getItem("tomo.settings.v2.bak"), null);
  assert.equal(local.getItem(IMPORT_NOTICE_KEY), "{}");
  assert.equal(fileStorage.takeStorageWarning(), null);

  assert.deepEqual(
    calls
      .filter((call) => call.command === "storage_write")
      .map((call) => call.args),
    [{ key: "tomo.settings.v2", value: legacySettings }],
  );
  assert.deepEqual(
    calls
      .filter((call) => call.command === "storage_write_backup")
      .map((call) => call.args),
    [{ key: "tomo.settings.v2", value: legacySettingsBackup }],
  );
  assert.equal(
    calls.filter((call) => call.command === "storage_mark_legacy_migrated")
      .length,
    1,
  );
});

await check("writes flush a backup before the new primary", async () => {
  assert.equal(facadeReady, true);
  const storage = fileStorage.getAppStorage();
  calls.length = 0;

  assert.equal(
    storageModule.writeStoredValue(storage, "tomo.tasks.v2", [
      { id: "new-task" },
    ]),
    true,
  );
  await fileStorage.flushAppStorage();

  const backupWrite = calls.find(
    (call) =>
      call.command === "storage_write_backup" &&
      call.args.key === "tomo.tasks.v2",
  );
  const primaryWrite = calls.find(
    (call) =>
      call.command === "storage_write" &&
      call.args.key === "tomo.tasks.v2",
  );
  assert.ok(backupWrite);
  assert.equal(backupWrite.args.value, tasksPrimary);
  assert.ok(primaryWrite);
  assert.ok(
    calls.indexOf(backupWrite) < calls.indexOf(primaryWrite),
    "backup write should be queued before the primary write",
  );

  const envelope = JSON.parse(primaryWrite.args.value);
  assert.equal(envelope.tomoSchema, 1);
  assert.deepEqual(envelope.value, [{ id: "new-task" }]);
});

await check("import sends envelope-wrapped values through one command", async () => {
  calls.length = 0;
  const result = await fileStorage.importAppData({
    "tomo.tasks.v2": [{ id: "imported" }],
  });
  assert.equal(result.ok, true);
  const call = calls.find((entry) => entry.command === "storage_import");
  assert.ok(call);
  assert.equal(call.args.entries.length, 1);
  assert.equal(call.args.entries[0].key, "tomo.tasks.v2");
  const envelope = JSON.parse(call.args.entries[0].value);
  assert.equal(envelope.tomoSchema, 1);
  assert.deepEqual(envelope.value, [{ id: "imported" }]);
});

await check("clear reports removed slots and resets the in-memory mirror", async () => {
  calls.length = 0;
  const report = await fileStorage.clearAppData();
  assert.equal(report.removed, 3);
  assert.equal(report.remaining, 0);
  assert.equal(local.getItem(IMPORT_NOTICE_KEY), null);

  const storage = fileStorage.getAppStorage();
  assert.equal(storage.getItem("tomo.tasks.v2"), null);
  assert.equal(storage.getItem("tomo.tasks.v2.bak"), null);
  assert.equal(
    calls.filter((call) => call.command === "storage_clear").length,
    1,
  );
});

await check("startup failure falls back to WebView storage with a warning", async () => {
  local.setItem("tomo.tasks.v2", tasksPrimary);
  cache.delete("src/lib/fileStorage.ts");
  invokeStub = async () => {
    throw new Error("disk unavailable");
  };

  const originalError = console.error;
  console.error = () => {};
  try {
    const reloaded = loadTs("src/lib/fileStorage.ts");
    await reloaded.initializeAppStorage();

    assert.equal(reloaded.getAppStorage(), local);
    assert.equal(
      reloaded.getAppStorage().getItem("tomo.tasks.v2"),
      tasksPrimary,
    );
    assert.match(reloaded.takeStorageWarning(), /using WebView storage/);
    assert.equal(reloaded.takeStorageWarning(), null);
  } finally {
    console.error = originalError;
  }
});

await check("a failed save reports a warning after startup", async () => {
  const originalError = console.error;
  console.error = () => {};
  try {
    const messages = [];
    const unsubscribe = fileStorage.subscribeStorageWarning((message) =>
      messages.push(message),
    );

    storageModule.writeStoredValue(
      fileStorage.getAppStorage(),
      "tomo.tasks.v2",
      [],
    );
    await fileStorage.flushAppStorage();
    unsubscribe();

    assert.equal(messages.length, 1);
    assert.match(messages[0], /could not save a local change/);
    assert.match(fileStorage.takeStorageWarning(), /could not save/);
  } finally {
    console.error = originalError;
  }
});

console.log(`\n${checks} file-storage checks passed.`);
