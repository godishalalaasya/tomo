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

const model = { exports: {} };
new Function("exports", "module", "require", compiled)(
  model.exports,
  model,
  (id) => {
    throw new Error(`pomodoro/model.ts should not import runtime modules (saw ${id})`);
  },
);

const {
  CLASSIC_PRESET,
  DEFAULT_POMODORO_CONFIG,
  breakAfterFocus,
  getActivePreset,
  nextRound,
  normalizePomodoroConfig,
  phaseLabel,
  phaseMinutes,
  presetSummary,
  skippedPhase,
} = model.exports;

let checks = 0;
function check(label, fn) {
  fn();
  checks += 1;
  console.log(`PASS  ${label}`);
}

check("classic 25/5 ships as the default preset", () => {
  assert.equal(DEFAULT_POMODORO_CONFIG.activePresetId, CLASSIC_PRESET.id);
  assert.equal(DEFAULT_POMODORO_CONFIG.presets.length, 1);
  assert.deepEqual(
    {
      focus: CLASSIC_PRESET.focusMinutes,
      short: CLASSIC_PRESET.shortBreakMinutes,
      long: CLASSIC_PRESET.longBreakMinutes,
      rounds: CLASSIC_PRESET.roundsBeforeLongBreak,
    },
    { focus: 25, short: 5, long: 15, rounds: 4 },
  );
});

check("invalid preset values clamp instead of crashing", () => {
  const config = normalizePomodoroConfig({
    activePresetId: "focus",
    presets: [
      {
        id: "focus",
        name: "",
        focusMinutes: 999,
        shortBreakMinutes: -4,
        longBreakMinutes: 0,
        roundsBeforeLongBreak: 100,
      },
    ],
  });
  const preset = config.presets[0];
  assert.equal(preset.name, "Custom");
  assert.equal(preset.focusMinutes, 180);
  assert.equal(preset.shortBreakMinutes, 1);
  assert.equal(preset.longBreakMinutes, 1);
  assert.equal(preset.roundsBeforeLongBreak, 12);
});

check("duplicate preset ids are removed and the first wins", () => {
  const config = normalizePomodoroConfig({
    activePresetId: "missing",
    presets: [
      { id: "one", name: "First", focusMinutes: 30 },
      { id: "one", name: "Second", focusMinutes: 40 },
    ],
  });
  assert.equal(config.presets.length, 1);
  assert.equal(config.presets[0].name, "First");
  assert.equal(config.activePresetId, "one");
});

check("an empty preset list falls back to classic", () => {
  const config = normalizePomodoroConfig({ presets: [] });
  assert.equal(config.presets.length, 1);
  assert.equal(config.activePresetId, CLASSIC_PRESET.id);
  assert.equal(getActivePreset(config).focusMinutes, 25);
});

check("phase durations come from the active preset", () => {
  const preset = {
    ...CLASSIC_PRESET,
    focusMinutes: 45,
    shortBreakMinutes: 10,
    longBreakMinutes: 25,
  };
  assert.equal(phaseMinutes(preset, "focus"), 45);
  assert.equal(phaseMinutes(preset, "short-break"), 10);
  assert.equal(phaseMinutes(preset, "long-break"), 25);
  assert.equal(phaseLabel("focus"), "Focus");
  assert.equal(phaseLabel("long-break"), "Long break");
});

check("the fourth completed round earns a long break", () => {
  const preset = { ...CLASSIC_PRESET, roundsBeforeLongBreak: 4 };
  assert.equal(breakAfterFocus(1, preset), "short-break");
  assert.equal(breakAfterFocus(3, preset), "short-break");
  assert.equal(breakAfterFocus(4, preset), "long-break");
  assert.equal(breakAfterFocus(8, preset), "long-break");
});

check("skipping a focus phase goes to a short break", () => {
  assert.equal(skippedPhase("focus"), "short-break");
  assert.equal(skippedPhase("short-break"), "focus");
  assert.equal(skippedPhase("long-break"), "focus");
});

check("round numbers are one-based for both focus and breaks", () => {
  assert.equal(nextRound("focus", 0), 1);
  assert.equal(nextRound("focus", 3), 4);
  assert.equal(nextRound("short-break", 4), 4);
  assert.equal(nextRound("long-break", 0), 1);
});

check("preset summaries stay human-readable", () => {
  assert.equal(
    presetSummary(CLASSIC_PRESET),
    "25 focus · 5 short · 15 long · 4 rounds",
  );
});

console.log(`\n${checks}/${checks} Pomodoro checks passed.`);
