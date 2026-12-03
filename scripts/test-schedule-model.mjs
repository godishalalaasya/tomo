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

const scheduleModule = { exports: {} };
new Function("exports", "module", "require", compiled)(
  scheduleModule.exports,
  scheduleModule,
  (id) => {
    throw new Error(`schedule/model.ts should not import runtime modules (saw ${id})`);
  },
);

const {
  CATCH_UP_WINDOW_MS,
  createSchedule,
  decideScheduleAppearance,
  deleteSchedule,
  daysLabel,
  dueOccurrences,
  markScheduleFired,
  nextOccurrence,
  nextWakeAt,
  normalizeQueuedAppearance,
  normalizeSchedules,
  occurrenceKey,
  parseScheduleTime,
  queueReasonCopy,
  updateSchedule,
} = scheduleModule.exports;

let checks = 0;
function check(label, fn) {
  fn();
  checks += 1;
  console.log(`PASS  ${label}`);
}

function schedule(overrides = {}) {
  return {
    id: "schedule-study",
    title: "6 PM study session",
    message: "One honest session.",
    time: "18:00",
    days: [0, 1, 2, 3, 4, 5, 6],
    action: "prompt",
    presetId: null,
    enabled: true,
    lastFiredKey: null,
    ...overrides,
  };
}

function context(overrides = {}) {
  return {
    visibilityMode: "always",
    windowVisible: true,
    compact: false,
    focusActive: false,
    fullscreen: false,
    quietHours: false,
    doNotDisturb: false,
    systemIdle: false,
    notificationBudget: 3,
    notificationSpent: 0,
    ...overrides,
  };
}

function decisionType(decision) {
  return decision.type === "skip" || decision.type === "queue"
    ? `${decision.type}:${decision.reason}`
    : decision.type;
}

check("schedule times accept only valid 24-hour values", () => {
  assert.equal(parseScheduleTime("18:00"), 18 * 60);
  assert.equal(parseScheduleTime("00:05"), 5);
  assert.equal(parseScheduleTime("24:00"), null);
  assert.equal(parseScheduleTime("8:00"), null);
  assert.equal(parseScheduleTime("noon"), null);
});

check("invalid stored schedules are repaired or dropped", () => {
  const normalized = normalizeSchedules([
    null,
    { title: "Bad time", time: "25:00" },
    {
      id: "good",
      title: "Good",
      time: "07:30",
      days: [1, 1, 9, 3],
      action: "explode",
    },
  ]);
  assert.equal(normalized.length, 1);
  assert.equal(normalized[0].id, "good");
  assert.equal(normalized[0].time, "07:30");
  assert.deepEqual(normalized[0].days, [1, 3]);
  assert.equal(normalized[0].action, "show");
  assert.equal(normalized[0].enabled, true);
});

check("new schedules default to enabled with every day", () => {
  const created = createSchedule({ title: "Study", time: "18:00" });
  assert.equal(created.enabled, true);
  assert.deepEqual(created.days, [0, 1, 2, 3, 4, 5, 6]);
  assert.equal(created.lastFiredKey, null);
});

check("schedule edits and deletions keep the rest intact", () => {
  const first = schedule({ id: "a" });
  const second = schedule({ id: "b", time: "20:00" });
  const updated = updateSchedule([first, second], "b", {
    title: "Evening review",
    time: "21:15",
    action: "pomodoro",
    presetId: "preset-classic-25-5",
  });
  assert.equal(updated[1].title, "Evening review");
  assert.equal(updated[1].time, "21:15");
  assert.equal(updated[1].action, "pomodoro");
  assert.equal(deleteSchedule(updated, "a").length, 1);
});

check("day labels stay short and readable", () => {
  assert.equal(daysLabel([0, 1, 2, 3, 4, 5, 6]), "Every day");
  assert.equal(daysLabel([1, 2, 3, 4, 5]), "Weekdays");
  assert.equal(daysLabel([0, 6]), "Weekends");
  assert.equal(daysLabel([1, 3]), "Mon, Wed");
});

check("next occurrence honours weekday selection and future times", () => {
  const thursday = new Date(2026, 11, 3, 9, 0);
  const laterToday = nextOccurrence(schedule({ time: "18:00" }), thursday);
  assert.equal(laterToday.getDate(), 3);
  assert.equal(laterToday.getHours(), 18);

  const fridayOnly = nextOccurrence(
    schedule({ time: "08:00", days: [5] }),
    thursday,
  );
  assert.equal(fridayOnly.getDate(), 4);

  const alreadyPassed = nextOccurrence(
    schedule({ time: "08:00", days: [4] }),
    thursday,
  );
  assert.equal(alreadyPassed.getDate(), 10);
});

check("disabled schedules have no next occurrence", () => {
  const now = new Date(2026, 11, 3, 9, 0);
  assert.equal(nextOccurrence(schedule({ enabled: false }), now), null);
  assert.equal(nextWakeAt([schedule({ enabled: false })], now), null);
});

check("the earliest next wake is selected across schedules", () => {
  const now = new Date(2026, 11, 3, 9, 0);
  const wake = nextWakeAt(
    [
      schedule({ id: "late", time: "20:00" }),
      schedule({ id: "early", time: "10:00" }),
    ],
    now,
  );
  assert.equal(wake.getHours(), 10);
});

check("a recent due appearance fires once", () => {
  const now = new Date(2026, 11, 3, 18, 5);
  const due = dueOccurrences([schedule()], now);
  assert.equal(due.length, 1);
  assert.equal(due[0].occurrence.getHours(), 18);
  assert.equal(due[0].schedule.id, "schedule-study");
});

check("an appearance marked fired does not fire again", () => {
  const now = new Date(2026, 11, 3, 18, 5);
  const item = dueOccurrences([schedule()], now)[0];
  const fired = markScheduleFired([schedule()], item.schedule.id, item.key);
  assert.equal(dueOccurrences(fired, now).length, 0);
});

check("old appearances are dropped instead of replayed", () => {
  const old = new Date(
    2026,
    11,
    3,
    18,
    5 + Math.ceil(CATCH_UP_WINDOW_MS / 60_000) + 1,
  );
  assert.equal(dueOccurrences([schedule()], old).length, 0);
});

check("a schedule just after midnight catches yesterday's occurrence", () => {
  const now = new Date(2026, 11, 4, 0, 5);
  const due = dueOccurrences([schedule({ time: "23:58" })], now);
  assert.equal(due.length, 1);
  assert.equal(due[0].occurrence.getDate(), 3);
});

check("occurrence keys are unique per date and time", () => {
  const first = occurrenceKey(schedule(), new Date(2026, 11, 3, 18, 0));
  const second = occurrenceKey(schedule(), new Date(2026, 11, 4, 18, 0));
  assert.notEqual(first, second);
  assert.ok(first.includes("schedule-study"));
});

check("summon mode queues instead of self-appearing", () => {
  assert.equal(
    decisionType(
      decideScheduleAppearance(schedule(), context({ visibilityMode: "summon" })),
    ),
    "queue:summon",
  );
});

check("an exhausted notification budget skips the appearance", () => {
  assert.equal(
    decisionType(
      decideScheduleAppearance(
        schedule(),
        context({ notificationBudget: 3, notificationSpent: 3 }),
      ),
    ),
    "skip:budget",
  );
});

check("focus queues quietly", () => {
  assert.equal(
    decisionType(
      decideScheduleAppearance(schedule(), context({ focusActive: true })),
    ),
    "queue:focus",
  );
});

check("fullscreen queues quietly", () => {
  assert.equal(
    decisionType(
      decideScheduleAppearance(schedule(), context({ fullscreen: true })),
    ),
    "queue:fullscreen",
  );
});

check("quiet hours queue quietly", () => {
  assert.equal(
    decisionType(
      decideScheduleAppearance(schedule(), context({ quietHours: true })),
    ),
    "queue:quiet-hours",
  );
});

check("do not disturb queues quietly", () => {
  assert.equal(
    decisionType(
      decideScheduleAppearance(schedule(), context({ doNotDisturb: true })),
    ),
    "queue:dnd",
  );
});

check("system idle queues quietly", () => {
  assert.equal(
    decisionType(
      decideScheduleAppearance(schedule(), context({ systemIdle: true })),
    ),
    "queue:system-idle",
  );
});

check("compact mode queues quietly", () => {
  assert.equal(
    decisionType(
      decideScheduleAppearance(schedule(), context({ compact: true })),
    ),
    "queue:compact",
  );
});

check("a visible allowed schedule delivers without showing the window", () => {
  const decision = decideScheduleAppearance(schedule(), context());
  assert.equal(decision.type, "deliver");
  assert.equal(decision.showWindow, false);
  assert.equal(decision.action, "prompt");
});

check("a hidden allowed schedule may show the window", () => {
  const decision = decideScheduleAppearance(
    schedule({ action: "show" }),
    context({ windowVisible: false }),
  );
  assert.equal(decision.type, "deliver");
  assert.equal(decision.showWindow, true);
  assert.equal(decision.action, "show");
});

check("the Pomodoro action carries its preset id", () => {
  const decision = decideScheduleAppearance(
    schedule({ action: "pomodoro", presetId: "preset-classic-25-5" }),
    context(),
  );
  assert.equal(decision.type, "deliver");
  assert.equal(decision.presetId, "preset-classic-25-5");
});

check("disabled schedules never deliver", () => {
  assert.equal(
    decisionType(
      decideScheduleAppearance(schedule({ enabled: false }), context()),
    ),
    "skip:disabled",
  );
});

check("a queued quiet note persists safely and collapses its count", () => {
  const queued = normalizeQueuedAppearance({
    schedule: schedule(),
    reason: "summon",
    queuedAt: "2026-12-03T18:05:00.000Z",
    count: 3,
  });
  assert.equal(queued.schedule.id, "schedule-study");
  assert.equal(queued.reason, "summon");
  assert.equal(queued.count, 3);
  assert.equal(
    normalizeQueuedAppearance({
      schedule: schedule(),
      reason: "invalid",
      count: 999,
      queuedAt: "not-a-date",
    }).count,
    99,
  );
  assert.equal(normalizeQueuedAppearance(null), null);
  assert.equal(
    normalizeQueuedAppearance({
      schedule: { ...schedule(), time: "25:00" },
      reason: "summon",
    }),
    null,
  );
});

check("queue copy is calm and non-nagging", () => {
  for (const reason of [
    "summon",
    "compact",
    "focus",
    "fullscreen",
    "quiet-hours",
    "dnd",
    "system-idle",
  ]) {
    const copy = queueReasonCopy(reason);
    assert.ok(copy.length > 0);
    assert.equal(/failed|missed|guilt/i.test(copy), false);
  }
});

console.log(`\n${checks} scheduled-appearance checks passed.`);
