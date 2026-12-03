import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

const source = fs.readFileSync(
  new URL("../src/awareness/policy.ts", import.meta.url),
  "utf8",
);
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020,
  },
}).outputText;

const awarenessModule = { exports: {} };
new Function("exports", "module", "require", compiled)(
  awarenessModule.exports,
  awarenessModule,
  (id) => {
    throw new Error(`awareness/policy.ts should not import runtime modules (saw ${id})`);
  },
);

const {
  AWARENESS_IDLE_THRESHOLD_SECONDS,
  AWARENESS_POLL_MS,
  EMPTY_ACTIVITY_SNAPSHOT,
  effectiveDoNotDisturb,
  isAwarenessIdle,
  isSystemIdle,
  normalizeActivitySnapshot,
} = awarenessModule.exports;

let checks = 0;
function check(label, fn) {
  fn();
  checks += 1;
  console.log(`PASS  ${label}`);
}

check("awareness poll interval is low-frequency and documented", () => {
  assert.equal(AWARENESS_POLL_MS, 8_000);
  assert.ok(AWARENESS_IDLE_THRESHOLD_SECONDS >= 60);
});

check("native tuple is normalized", () => {
  assert.deepEqual(normalizeActivitySnapshot([42, true]), {
    idleSeconds: 42,
    doNotDisturb: true,
  });
  assert.deepEqual(normalizeActivitySnapshot([900, false]), {
    idleSeconds: 900,
    doNotDisturb: false,
  });
});

check("object snapshots are normalized", () => {
  assert.deepEqual(
    normalizeActivitySnapshot({ idleSeconds: 12.6, doNotDisturb: true }),
    { idleSeconds: 13, doNotDisturb: true },
  );
});

check("bad native data becomes the safe active state", () => {
  assert.deepEqual(normalizeActivitySnapshot(null), EMPTY_ACTIVITY_SNAPSHOT);
  assert.deepEqual(normalizeActivitySnapshot("nonsense"), EMPTY_ACTIVITY_SNAPSHOT);
  assert.deepEqual(normalizeActivitySnapshot([Number.NaN, "yes"]), {
    idleSeconds: 0,
    doNotDisturb: false,
  });
});

check("idle seconds are clamped to a sane day", () => {
  assert.equal(normalizeActivitySnapshot([-20, false]).idleSeconds, 0);
  assert.equal(normalizeActivitySnapshot([999_999, false]).idleSeconds, 86_400);
});

check("system idle uses the documented threshold", () => {
  assert.equal(
    isSystemIdle({ idleSeconds: AWARENESS_IDLE_THRESHOLD_SECONDS - 1, doNotDisturb: false }),
    false,
  );
  assert.equal(
    isSystemIdle({ idleSeconds: AWARENESS_IDLE_THRESHOLD_SECONDS, doNotDisturb: false }),
    true,
  );
});

check("manual do not disturb always wins", () => {
  assert.equal(
    effectiveDoNotDisturb(true, false, { idleSeconds: 0, doNotDisturb: false }),
    true,
  );
});

check("OS do not disturb only applies while awareness is enabled", () => {
  const snapshot = { idleSeconds: 0, doNotDisturb: true };
  assert.equal(effectiveDoNotDisturb(false, true, snapshot), true);
  assert.equal(effectiveDoNotDisturb(false, false, snapshot), false);
});

check("switching awareness off removes every OS effect", () => {
  const snapshot = { idleSeconds: 99_999, doNotDisturb: true };
  assert.equal(effectiveDoNotDisturb(false, false, snapshot), false);
  assert.equal(isAwarenessIdle(false, snapshot), false);
  assert.equal(isAwarenessIdle(true, snapshot), true);
});

console.log(`\n${checks} activity-awareness checks passed.`);
