import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

const source = fs.readFileSync(
  new URL("../src/stunts/policy.ts", import.meta.url),
  "utf8",
);
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020,
  },
}).outputText;

const policyModule = { exports: {} };
new Function("exports", "module", "require", compiled)(
  policyModule.exports,
  policyModule,
  (id) => {
    throw new Error(`policy.ts should not import runtime modules (saw ${id})`);
  },
);

const {
  chooseStunt,
  idleDelayMs,
  isWithinQuietHours,
  parseTimeToMinutes,
  STUNT_DEFINITIONS,
  STUNT_FREQUENCY_OPTIONS,
} = policyModule.exports;

let checks = 0;
function check(label, fn) {
  fn();
  checks += 1;
  console.log(`PASS  ${label}`);
}

function context(overrides = {}) {
  return {
    frequency: "rare",
    reducedMotion: false,
    quietHoursEnabled: false,
    quietHoursStart: "22:00",
    quietHoursEnd: "07:00",
    doNotDisturb: false,
    windowVisible: true,
    compact: false,
    focusActive: false,
    fullscreen: false,
    notificationBudget: 3,
    notificationSpent: 0,
    now: new Date(2026, 11, 2, 12, 0, 0),
    lastStuntAt: null,
    random: () => 0,
    ...overrides,
  };
}

function outcome(decision) {
  return decision.type === "suppress" ? `suppress:${decision.reason}` : decision.type;
}

check("frequency off suppresses every trigger", () => {
  for (const trigger of ["task", "session", "rank", "idle", "drag"]) {
    assert.equal(
      outcome(chooseStunt(trigger, context({ frequency: "off" }))),
      "suppress:frequency-off",
    );
  }
});

check("hidden window suppresses", () => {
  assert.equal(
    outcome(chooseStunt("task", context({ windowVisible: false }))),
    "suppress:hidden",
  );
});

check("compact mode suppresses", () => {
  assert.equal(
    outcome(chooseStunt("task", context({ compact: true }))),
    "suppress:compact",
  );
});

check("active focus session suppresses", () => {
  assert.equal(
    outcome(chooseStunt("task", context({ focusActive: true }))),
    "suppress:focus",
  );
});

check("foreground fullscreen suppresses", () => {
  assert.equal(
    outcome(chooseStunt("session", context({ fullscreen: true }))),
    "suppress:fullscreen",
  );
});

check("overnight quiet hours cross midnight", () => {
  const quiet = (hour, minute = 0) =>
    isWithinQuietHours(new Date(2026, 11, 2, hour, minute), true, "22:00", "07:00");
  assert.equal(quiet(23, 30), true);
  assert.equal(quiet(6, 59), true);
  assert.equal(quiet(7, 0), false);
  assert.equal(quiet(12, 0), false);
});

check("daytime quiet hours stay inside their range", () => {
  const quiet = (hour) =>
    isWithinQuietHours(new Date(2026, 11, 2, hour, 0), true, "09:00", "17:00");
  assert.equal(quiet(8), false);
  assert.equal(quiet(9), true);
  assert.equal(quiet(16), true);
  assert.equal(quiet(17), false);
});

check("invalid or disabled quiet hours never suppress", () => {
  const now = new Date(2026, 11, 2, 23, 0);
  assert.equal(isWithinQuietHours(now, true, "nonsense", "07:00"), false);
  assert.equal(isWithinQuietHours(now, false, "22:00", "07:00"), false);
  assert.equal(isWithinQuietHours(now, true, "22:00", "22:00"), false);
});

check("quiet hours suppress a stunt", () => {
  assert.equal(
    outcome(
      chooseStunt(
        "session",
        context({
          quietHoursEnabled: true,
          now: new Date(2026, 11, 2, 23, 30),
        }),
      ),
    ),
    "suppress:quiet-hours",
  );
});

check("do not disturb suppresses a stunt", () => {
  assert.equal(
    outcome(chooseStunt("session", context({ doNotDisturb: true }))),
    "suppress:dnd",
  );
});

check("proactive budget blocks idle stunts when spent", () => {
  assert.equal(
    outcome(
      chooseStunt("idle", context({ notificationSpent: 3, notificationBudget: 3 })),
    ),
    "suppress:budget",
  );
});

check("proactive budget allows idle stunts with room left", () => {
  const decision = chooseStunt(
    "idle",
    context({ notificationSpent: 2, notificationBudget: 3 }),
  );
  assert.equal(decision.type, "play");
  assert.equal(decision.proactive, true);
});

check("direct wins are never blocked by the proactive budget", () => {
  const decision = chooseStunt(
    "task",
    context({ notificationSpent: 99, notificationBudget: 0 }),
  );
  assert.equal(decision.type, "play");
  assert.equal(decision.proactive, false);
});

check("quiet hours are checked before spending budget", () => {
  assert.equal(
    outcome(
      chooseStunt(
        "idle",
        context({
          quietHoursEnabled: true,
          notificationSpent: 3,
          now: new Date(2026, 11, 2, 23, 30),
        }),
      ),
    ),
    "suppress:quiet-hours",
  );
});

check("reduced motion turns a large stunt into a mood reaction", () => {
  const decision = chooseStunt("session", context({ reducedMotion: true }));
  assert.equal(decision.type, "mood");
  assert.equal(decision.mood, "celebrating");
  assert.equal(decision.proactive, false);
});

check("reduced motion keeps idle reactions on the proactive budget", () => {
  const decision = chooseStunt(
    "idle",
    context({ reducedMotion: true, frequency: "extra" }),
  );
  assert.equal(decision.type, "mood");
  assert.equal(decision.mood, "sleepy");
  assert.equal(decision.proactive, true);
});

check("rare frequency can skip a task reaction", () => {
  assert.equal(
    outcome(chooseStunt("task", context({ random: () => 0.9 }))),
    "suppress:chance",
  );
});

check("rare frequency can still play a task reaction", () => {
  const decision = chooseStunt("task", context({ random: () => 0.1 }));
  assert.equal(decision.type, "play");
  assert.ok(["charge", "victory"].includes(decision.stunt));
});

check("session milestones always pass the chance roll", () => {
  const decision = chooseStunt("session", context({ random: () => 0.99 }));
  assert.equal(decision.type, "play");
});

check("cooldown suppresses rapid non-session stunts", () => {
  const now = new Date(2026, 11, 2, 12, 0, 0);
  assert.equal(
    outcome(
      chooseStunt(
        "task",
        context({ now, lastStuntAt: now.getTime() - 1000 }),
      ),
    ),
    "suppress:cooldown",
  );
});

check("session milestones bypass the short cooldown", () => {
  const now = new Date(2026, 11, 2, 12, 0, 0);
  const decision = chooseStunt(
    "session",
    context({ now, lastStuntAt: now.getTime() - 1000 }),
  );
  assert.equal(decision.type, "play");
});

check("rank-up celebrations always play victory and bypass cooldown", () => {
  const now = new Date(2026, 11, 2, 12, 0, 0);
  const decision = chooseStunt(
    "rank",
    context({
      now,
      lastStuntAt: now.getTime() - 1000,
      random: () => 0.99,
    }),
  );
  assert.equal(decision.type, "play");
  assert.equal(decision.stunt, "victory");
  assert.equal(decision.proactive, false);
});

check("extra frequency lets an idle stretch play", () => {
  const decision = chooseStunt("idle", context({ frequency: "extra" }));
  assert.equal(decision.type, "play");
  assert.equal(decision.stunt, "stretch");
  assert.equal(decision.proactive, true);
});

check("drag release maps to the tumble", () => {
  const decision = chooseStunt("drag", context({ frequency: "extra" }));
  assert.equal(decision.type, "play");
  assert.equal(decision.stunt, "tumble");
});

check("all five stunts have a definition and duration", () => {
  const ids = ["flip", "charge", "victory", "stretch", "tumble"];
  assert.equal(Object.keys(STUNT_DEFINITIONS).length, 5);
  for (const id of ids) {
    const stunt = STUNT_DEFINITIONS[id];
    assert.equal(stunt.id, id);
    assert.ok(stunt.durationMs > 0);
    assert.equal(stunt.large, true);
    assert.ok(stunt.caption.length > 0);
  }
});

check("frequency options cover off, rare, normal, extra", () => {
  assert.deepEqual(
    STUNT_FREQUENCY_OPTIONS.map((option) => option.id),
    ["off", "rare", "normal", "extra"],
  );
});

check("idle delay gets shorter as frequency rises", () => {
  assert.equal(idleDelayMs("rare"), 30 * 60_000);
  assert.equal(idleDelayMs("normal"), 20 * 60_000);
  assert.equal(idleDelayMs("extra"), 10 * 60_000);
});

check("time parsing accepts only valid 24-hour values", () => {
  assert.equal(parseTimeToMinutes("00:00"), 0);
  assert.equal(parseTimeToMinutes("22:15"), 22 * 60 + 15);
  assert.equal(parseTimeToMinutes("24:00"), null);
  assert.equal(parseTimeToMinutes("7:30"), null);
  assert.equal(parseTimeToMinutes("nope"), null);
});

console.log(`\n${checks} stunt policy checks passed.`);
