import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

const source = fs.readFileSync(
  new URL("../src/pomodoro/model.ts", import.meta.url),
  "utf8",
);
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020,
  },
}).outputText;

const pomodoroModule = { exports: {} };
new Function("exports", "module", "require", compiled)(
  pomodoroModule.exports,
  pomodoroModule,
  (id) => {
    throw new Error(`pomodoro/model.ts should not import runtime modules (saw ${id})`);
  },
);

const {
  CLASSIC_PRESET_ID,
  DEFAULT_PRESETS,
  advanceTimer,
  cancelCompletion,
  confirmCompletion,
  createPreset,
  createTimerState,
  deletePreset,
  endEarly,
  extendTimer,
  normalizePresets,
  pauseTimer,
  presetById,
  presetSummary,
  resetTimer,
  savePreset,
  skipBreak,
  startTimer,
  tickTimer,
} = pomodoroModule.exports;

let checks = 0;
function check(label, fn) {
  fn();
  checks += 1;
  console.log(`PASS  ${label}`);
}

const classic = DEFAULT_PRESETS[0];
const meta = {
  label: "Finish the Python drills",
  topic: {
    id: "topic-list-exercises",
    title: "List exercises",
    subjectTitle: "Python",
  },
};

function runningState(overrides = {}) {
  return {
    ...startTimer(createTimerState(classic), classic, meta),
    ...overrides,
  };
}

check("classic 25/5 is the shipped default preset", () => {
  assert.equal(classic.id, CLASSIC_PRESET_ID);
  assert.equal(classic.name, "Classic 25/5");
  assert.equal(classic.focusMinutes, 25);
  assert.equal(classic.shortBreakMinutes, 5);
  assert.equal(classic.longBreakMinutes, 15);
  assert.equal(classic.roundsBeforeLongBreak, 4);
});

check("a new timer is ready but never running", () => {
  const state = createTimerState(classic);
  assert.equal(state.running, false);
  assert.equal(state.phase, "focus");
  assert.equal(state.round, 1);
  assert.equal(state.remainingSeconds, 25 * 60);
  assert.equal(state.completion, null);
});

check("presets are clamped to safe ranges", () => {
  const preset = createPreset({
    name: "  Deep work  ",
    focusMinutes: 999,
    shortBreakMinutes: 0,
    longBreakMinutes: -4,
    roundsBeforeLongBreak: 99,
  });
  assert.equal(preset.name, "Deep work");
  assert.equal(preset.focusMinutes, 180);
  assert.equal(preset.shortBreakMinutes, 1);
  assert.equal(preset.longBreakMinutes, 1);
  assert.equal(preset.roundsBeforeLongBreak, 12);
});

check("invalid preset storage falls back to classic", () => {
  assert.deepEqual(normalizePresets(null), DEFAULT_PRESETS);
  assert.deepEqual(normalizePresets([]), DEFAULT_PRESETS);
  assert.deepEqual(normalizePresets("nope"), DEFAULT_PRESETS);
});

check("saved presets replace by id and append new ones", () => {
  const custom = createPreset({
    name: "Deep 50",
    focusMinutes: 50,
    shortBreakMinutes: 10,
    longBreakMinutes: 25,
    roundsBeforeLongBreak: 3,
  });
  const withCustom = savePreset(DEFAULT_PRESETS, custom);
  assert.equal(withCustom.length, 2);
  const renamed = savePreset(withCustom, { ...custom, name: "Deep 50 v2" });
  assert.equal(renamed.length, 2);
  assert.equal(presetById(renamed, custom.id).name, "Deep 50 v2");
});

check("deleting every preset restores the classic default", () => {
  assert.deepEqual(
    deletePreset(DEFAULT_PRESETS, CLASSIC_PRESET_ID),
    DEFAULT_PRESETS,
  );
});

check("start captures the label and topic for the session", () => {
  const state = startTimer(createTimerState(classic), classic, meta);
  assert.equal(state.running, true);
  assert.equal(state.focusMeta.label, meta.label);
  assert.equal(state.focusMeta.topic.id, "topic-list-exercises");
});

check("resuming keeps the original focus metadata", () => {
  const paused = pauseTimer(startTimer(createTimerState(classic), classic, meta));
  const resumed = startTimer(
    paused,
    classic,
    { label: "Something else", topic: null },
  );
  assert.equal(resumed.focusMeta.label, meta.label);
});

check("ticking a running timer reduces remaining time", () => {
  const state = tickTimer(
    runningState(),
    classic,
    "2026-12-03T10:00:00.000Z",
    false,
  );
  assert.equal(state.remainingSeconds, 25 * 60 - 1);
  assert.equal(state.completion, null);
});

check("a paused timer does not tick", () => {
  const paused = pauseTimer(runningState());
  const state = tickTimer(paused, classic, "2026-12-03T10:00:00.000Z", false);
  assert.equal(state, paused);
});

check("a throttled timer catches up with wall-clock time", () => {
  const end = Date.parse("2026-12-03T10:05:00.000Z");
  const state = advanceTimer(runningState(), classic, 120, end, false);
  assert.equal(state.remainingSeconds, 25 * 60 - 120);
  assert.equal(state.completion, null);
});

check("catch-up stamps a completion with the real finish time", () => {
  const end = Date.parse("2026-12-03T10:10:00.000Z");
  const state = advanceTimer(
    runningState({ remainingSeconds: 10 }),
    classic,
    40,
    end,
    false,
  );
  assert.equal(state.running, false);
  assert.ok(state.completion);
  assert.equal(
    state.completion.completedAt,
    new Date(end - 30_000).toISOString(),
  );
});

check("catch-up crosses a break and honours auto-start", () => {
  const end = Date.parse("2026-12-03T10:10:00.000Z");
  const breakState = {
    ...createTimerState(classic),
    phase: "short-break",
    remainingSeconds: 2,
    totalSeconds: 5 * 60,
    running: true,
  };
  const state = advanceTimer(breakState, classic, 10, end, true);
  assert.equal(state.phase, "focus");
  assert.equal(state.running, true);
  assert.equal(state.remainingSeconds, 25 * 60 - 8);
});

check("focus completion is pending, not logged", () => {
  const state = tickTimer(
    runningState({ remainingSeconds: 1 }),
    classic,
    "2026-12-03T10:00:00.000Z",
    false,
  );
  assert.equal(state.running, false);
  assert.equal(state.remainingSeconds, 0);
  assert.ok(state.completion);
  assert.equal(state.completion.minutes, 25);
  assert.equal(state.completion.completedAt, "2026-12-03T10:00:00.000Z");
  assert.equal(state.completion.topicTitle, "List exercises");
});

check("an extended focus logs the time actually spent", () => {
  const extended = extendTimer(runningState({ remainingSeconds: 1 }));
  const state = tickTimer(
    { ...extended, remainingSeconds: 1 },
    classic,
    "2026-12-03T10:00:00.000Z",
    false,
  );
  assert.equal(state.completion.minutes, 30);
});

check("only confirming produces a loggable session", () => {
  const completed = tickTimer(
    runningState({ remainingSeconds: 1 }),
    classic,
    "2026-12-03T10:00:00.000Z",
    false,
  );
  const result = confirmCompletion(completed, classic, false);
  assert.ok(result.logged);
  assert.equal(result.logged.label, meta.label);
  assert.equal(result.state.completion, null);
});

check("confirm moves to a short break and the next round", () => {
  const completed = tickTimer(
    runningState({ remainingSeconds: 1 }),
    classic,
    "2026-12-03T10:00:00.000Z",
    false,
  );
  const { state } = confirmCompletion(completed, classic, false);
  assert.equal(state.phase, "short-break");
  assert.equal(state.round, 2);
  assert.equal(state.remainingSeconds, 5 * 60);
  assert.equal(state.running, false);
});

check("auto-start only starts the next phase when enabled", () => {
  const completed = tickTimer(
    runningState({ remainingSeconds: 1 }),
    classic,
    "2026-12-03T10:00:00.000Z",
    false,
  );
  assert.equal(confirmCompletion(completed, classic, false).state.running, false);
  assert.equal(confirmCompletion(completed, classic, true).state.running, true);
});

check("the fourth round earns a long break", () => {
  const completed = tickTimer(
    runningState({ round: 4, remainingSeconds: 1 }),
    classic,
    "2026-12-03T10:00:00.000Z",
    false,
  );
  const { state } = confirmCompletion(completed, classic, false);
  assert.equal(state.phase, "long-break");
  assert.equal(state.remainingSeconds, 15 * 60);
  assert.equal(state.round, 5);
});

check("canceling the confirmation logs nothing and resets focus", () => {
  const completed = tickTimer(
    runningState({ remainingSeconds: 1 }),
    classic,
    "2026-12-03T10:00:00.000Z",
    false,
  );
  const state = cancelCompletion(completed, classic);
  assert.equal(state.completion, null);
  assert.equal(state.phase, "focus");
  assert.equal(state.running, false);
  assert.equal(state.remainingSeconds, 25 * 60);
  assert.equal(state.round, 1);
});

check("ending early logs nothing and applies no penalty", () => {
  const state = endEarly(runningState({ remainingSeconds: 300 }), classic);
  assert.equal(state.completion, null);
  assert.equal(state.phase, "focus");
  assert.equal(state.running, false);
  assert.equal(state.remainingSeconds, 25 * 60);
  assert.equal(state.round, 1);
});

check("ending early during a break returns to a ready focus phase", () => {
  const completed = tickTimer(
    runningState({ remainingSeconds: 1 }),
    classic,
    "2026-12-03T10:00:00.000Z",
    false,
  );
  const breakState = confirmCompletion(completed, classic, true).state;
  const state = endEarly(breakState, classic);
  assert.equal(state.phase, "focus");
  assert.equal(state.running, false);
  assert.equal(state.round, 2);
});

check("skipping a break returns to focus without starting it", () => {
  const completed = tickTimer(
    runningState({ remainingSeconds: 1 }),
    classic,
    "2026-12-03T10:00:00.000Z",
    false,
  );
  const breakState = confirmCompletion(completed, classic, true).state;
  const state = skipBreak(breakState, classic);
  assert.equal(state.phase, "focus");
  assert.equal(state.running, false);
  assert.equal(state.remainingSeconds, 25 * 60);
});

check("extending adds five minutes without shrinking progress", () => {
  const state = extendTimer(runningState({ remainingSeconds: 60 }));
  assert.equal(state.remainingSeconds, 60 + 5 * 60);
  assert.equal(state.totalSeconds, 25 * 60 + 5 * 60);
  const progress = 1 - state.remainingSeconds / state.totalSeconds;
  assert.equal(progress, 0.8);
});

check("reset returns the current focus to its full length", () => {
  const state = resetTimer(runningState({ remainingSeconds: 42 }), classic);
  assert.equal(state.remainingSeconds, 25 * 60);
  assert.equal(state.running, false);
  assert.equal(state.focusMeta, null);
});

check("a finished break returns to focus and honours auto-start", () => {
  const completed = tickTimer(
    runningState({ remainingSeconds: 1 }),
    classic,
    "2026-12-03T10:00:00.000Z",
    false,
  );
  const breakState = {
    ...confirmCompletion(completed, classic, false).state,
    remainingSeconds: 1,
    running: true,
  };
  const manual = tickTimer(
    breakState,
    classic,
    "2026-12-03T10:10:00.000Z",
    false,
  );
  assert.equal(manual.phase, "focus");
  assert.equal(manual.running, false);
  const automatic = tickTimer(
    breakState,
    classic,
    "2026-12-03T10:10:00.000Z",
    true,
  );
  assert.equal(automatic.phase, "focus");
  assert.equal(automatic.running, true);
});

check("preset summaries are stable for the UI", () => {
  assert.equal(presetSummary(classic), "25 / 5 / 15 · 4 rounds");
});

console.log(`\n${checks} Pomodoro model checks passed.`);
