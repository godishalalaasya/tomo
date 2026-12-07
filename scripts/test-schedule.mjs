import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

const source = fs.readFileSync(
  new URL("../src/schedule/model.ts", import.meta.url),
  "utf8",
);
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020,
  },
}).outputText;

const model = { exports: {} };
new Function("exports", "module", "require", compiled)(
  model.exports,
  model,
  (id) => {
    throw new Error(`schedule/model.ts should not import runtime modules (saw ${id})`);
  },
);

const {
  DEFAULT_SCHEDULE_GRACE_MS,
  describeDays,
  isOccurrenceDue,
  nextOccurrence,
  nextSchedule,
  normalizeSchedule,
  normalizeSchedules,
  occurrenceKey,
  scheduleActionLabel,
} = model.exports;

let checks = 0;
function check(label, fn) {
  fn();
  checks += 1;
  console.log(`PASS  ${label}`);
}

function entry(overrides = {}) {
  return normalizeSchedule({
    id: "six-pm",
    label: "6 PM study session",
    time: "18:00",
    days: [0, 1, 2, 3, 4, 5, 6],
    action: "prompt",
    message: "Ready for a clean round?",
    presetId: "classic-25-5",
    enabled: true,
    lastFiredKey: "",
    ...overrides,
  });
}

check("invalid schedule data normalizes to safe defaults", () => {
  const schedule = normalizeSchedule({
    id: "",
    label: "  ",
    time: "25:99",
    action: "explode",
    enabled: "yes",
  });
  assert.equal(schedule.label, "Study check-in");
  assert.equal(schedule.time, "18:00");
  assert.equal(schedule.action, "prompt");
  assert.equal(schedule.enabled, true);
  assert.deepEqual(schedule.days, [0, 1, 2, 3, 4, 5, 6]);
});

check("duplicate schedule ids are removed and the list is bounded", () => {
  const schedules = normalizeSchedules([
    { id: "one", label: "One", time: "09:00" },
    { id: "one", label: "Duplicate", time: "10:00" },
    { id: "two", label: "Two", time: "11:00" },
  ]);
  assert.equal(schedules.length, 2);
  assert.equal(schedules[0].label, "One");
  assert.equal(schedules[1].label, "Two");
});

check("nextOccurrence finds today's remaining time", () => {
  const now = new Date(2026, 11, 3, 17, 30, 0);
  const at = nextOccurrence(entry(), now);
  assert.ok(at);
  assert.equal(at.getDate(), 3);
  assert.equal(at.getHours(), 18);
  assert.equal(at.getMinutes(), 0);
});

check("nextOccurrence catches an occurrence less than a second away", () => {
  const now = new Date(2026, 11, 3, 17, 59, 59, 400);
  const at = nextOccurrence(entry(), now);
  assert.ok(at);
  assert.equal(at.getDate(), 3);
  assert.equal(at.getHours(), 18);
  assert.equal(at.getMinutes(), 0);
});

check("nextOccurrence rolls past today's time", () => {
  const now = new Date(2026, 11, 3, 19, 0, 0);
  const at = nextOccurrence(entry(), now);
  assert.ok(at);
  assert.equal(at.getDate(), 4);
  assert.equal(at.getHours(), 18);
});

check("weekday schedules skip the weekend", () => {
  const now = new Date(2026, 11, 4, 19, 0, 0); // Friday evening
  const at = nextOccurrence(entry({ days: [1, 2, 3, 4, 5] }), now);
  assert.ok(at);
  assert.equal(at.getDay(), 1);
  assert.equal(at.getDate(), 7);
});

check("disabled schedules never produce an occurrence", () => {
  const now = new Date(2026, 11, 3, 17, 0, 0);
  assert.equal(nextOccurrence(entry({ enabled: false }), now), null);
});

check("nextSchedule picks the earliest enabled occurrence", () => {
  const now = new Date(2026, 11, 3, 17, 0, 0);
  const next = nextSchedule(
    [
      entry({ id: "late", label: "Late", time: "19:00" }),
      entry({ id: "soon", label: "Soon", time: "17:30" }),
      entry({ id: "off", label: "Off", time: "17:15", enabled: false }),
    ],
    now,
  );
  assert.ok(next);
  assert.equal(next.entry.label, "Soon");
  assert.equal(next.at.getHours(), 17);
  assert.equal(next.at.getMinutes(), 30);
});

check("an occurrence is due only inside the grace window", () => {
  const occurrence = new Date(2026, 11, 3, 18, 0, 0);
  assert.equal(
    isOccurrenceDue(entry(), new Date(occurrence.getTime() + 30_000)),
    true,
  );
  assert.equal(
    isOccurrenceDue(
      entry(),
      new Date(occurrence.getTime() + DEFAULT_SCHEDULE_GRACE_MS + 1),
    ),
    false,
  );
});

check("a missed occurrence is dropped, not replayed later", () => {
  const now = new Date(2026, 11, 3, 21, 0, 0);
  assert.equal(isOccurrenceDue(entry(), now), false);
});

check("lastFiredKey prevents a duplicate alert", () => {
  const now = new Date(2026, 11, 3, 18, 0, 30);
  const key = occurrenceKey(entry(), now);
  assert.equal(isOccurrenceDue(entry({ lastFiredKey: key }), now), false);
});

check("days outside the schedule never fire", () => {
  const now = new Date(2026, 11, 3, 18, 0, 20); // Thursday
  assert.equal(isOccurrenceDue(entry({ days: [6, 0] }), now), false);
});

check("day descriptions stay short and clear", () => {
  assert.equal(describeDays([0, 1, 2, 3, 4, 5, 6]), "Every day");
  assert.equal(describeDays([1, 2, 3, 4, 5]), "Weekdays");
  assert.equal(describeDays([0, 6]), "Weekends");
  assert.equal(describeDays([1, 3]), "Mon, Wed");
  assert.equal(describeDays([]), "No days");
});

check("action labels explain what will happen", () => {
  assert.equal(scheduleActionLabel("show"), "Show Tomo");
  assert.equal(scheduleActionLabel("prompt"), "Show a prompt");
  assert.equal(scheduleActionLabel("preset"), "Offer a preset");
});

console.log(`\n${checks}/${checks} schedule checks passed.`);
