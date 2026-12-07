import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

const source = fs.readFileSync(
  new URL("../src/voice/model.ts", import.meta.url),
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
    throw new Error(`voice/model.ts should not import runtime modules (saw ${id})`);
  },
);

const hotkeySource = fs.readFileSync(
  new URL("../src/lib/hotkey.ts", import.meta.url),
  "utf8",
);
const hotkeyCompiled = ts.transpileModule(hotkeySource, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020,
  },
}).outputText;

const hotkey = { exports: {} };
new Function("exports", "module", "require", hotkeyCompiled)(
  hotkey.exports,
  hotkey,
  (id) => {
    throw new Error(`lib/hotkey.ts should not import runtime modules (saw ${id})`);
  },
);

const {
  DEFAULT_PTT_HOTKEY,
  DEFAULT_VOICE_CONFIG,
  MAX_VOICE_HISTORY,
  describeVoiceRate,
  isVoiceProviderAvailable,
  navigationLabel,
  normalizeVoiceConfig,
  normalizeVoiceHistory,
  parseVoiceCommand,
  voiceReply,
} = model.exports;

const { eventMatchesHotkey, formatHotkey } = hotkey.exports;

let checks = 0;
function check(label, fn) {
  fn();
  checks += 1;
  console.log(`PASS  ${label}`);
}

const readyContext = {
  phase: "focus",
  running: false,
  paused: false,
  remainingSeconds: 25 * 60,
  todayFocus: 50,
  dailyGoal: 90,
};

check("voice is opt-in, consent-gated, and keeps transcripts off by default", () => {
  assert.equal(DEFAULT_VOICE_CONFIG.enabled, false);
  assert.equal(DEFAULT_VOICE_CONFIG.consentAccepted, false);
  assert.equal(DEFAULT_VOICE_CONFIG.retainTranscripts, false);
  assert.equal(DEFAULT_VOICE_CONFIG.speakReplies, true);
  assert.equal(DEFAULT_VOICE_CONFIG.muted, false);
  assert.equal(DEFAULT_PTT_HOTKEY, "Alt+Shift+Space");
});

check("enabled voice is forced off when privacy consent is missing", () => {
  const config = normalizeVoiceConfig({ enabled: true, consentAccepted: false });
  assert.equal(config.enabled, false);
  const accepted = normalizeVoiceConfig({ enabled: true, consentAccepted: true });
  assert.equal(accepted.enabled, true);
});

check("invalid voice settings clamp to safe defaults", () => {
  const config = normalizeVoiceConfig({
    rate: 99,
    pttHotkey: "   ",
    inputProvider: "cloud",
    voiceName: 42,
    retainTranscripts: "yes",
  });
  assert.equal(config.rate, 1.6);
  assert.equal(config.pttHotkey, DEFAULT_PTT_HOTKEY);
  assert.equal(config.inputProvider, "windows");
  assert.equal(config.voiceName, "");
  assert.equal(config.retainTranscripts, false);
});

check("only the Windows provider is available in this build", () => {
  assert.equal(isVoiceProviderAvailable("windows"), true);
  assert.equal(isVoiceProviderAvailable("cloud"), false);
});

check("saved transcripts are filtered, deduplicated, and bounded", () => {
  const entries = Array.from({ length: MAX_VOICE_HISTORY + 5 }, (_, index) => ({
    id: `voice-${index}`,
    at: "2026-12-07T10:00:00.000Z",
    transcript: `command ${index}`,
    reply: `reply ${index}`,
  }));
  const history = normalizeVoiceHistory([
    { id: "duplicate", transcript: "", reply: "missing transcript" },
    ...entries,
    entries[0],
  ]);
  assert.equal(history.length, MAX_VOICE_HISTORY);
  assert.equal(history[0].transcript, "command 0");
  assert.equal(history.at(-1).transcript, `command ${MAX_VOICE_HISTORY - 1}`);
});

check("start phrases map to the focus command", () => {
  assert.equal(parseVoiceCommand("start focus").kind, "start");
  assert.equal(parseVoiceCommand("let's go").kind, "start");
  assert.equal(parseVoiceCommand("begin the clock").kind, "start");
});

check("pause, resume, skip, end, and status stay distinct", () => {
  assert.equal(parseVoiceCommand("pause").kind, "pause");
  assert.equal(parseVoiceCommand("hold on").kind, "pause");
  assert.equal(parseVoiceCommand("resume").kind, "resume");
  assert.equal(parseVoiceCommand("continue").kind, "resume");
  assert.equal(parseVoiceCommand("skip this round").kind, "skip");
  assert.equal(parseVoiceCommand("end session").kind, "end");
  assert.equal(parseVoiceCommand("stop").kind, "end");
  assert.equal(parseVoiceCommand("stop the music").kind, "unknown");
  assert.equal(parseVoiceCommand("how much time is left?").kind, "status");
  assert.equal(parseVoiceCommand("status").kind, "status");
});

check("navigation commands map to every view", () => {
  assert.equal(parseVoiceCommand("open today").view, "today");
  assert.equal(parseVoiceCommand("go to focus room").view, "focus");
  assert.equal(parseVoiceCommand("show study path").view, "path");
  assert.equal(parseVoiceCommand("open log").view, "log");
  assert.equal(parseVoiceCommand("switch to progress").view, "progress");
  assert.equal(parseVoiceCommand("open settings").view, "settings");
});

check("task phrases keep the spoken title", () => {
  const intent = parseVoiceCommand("add task Review organic chemistry");
  assert.equal(intent.kind, "add-task");
  assert.equal(intent.taskTitle, "Review organic chemistry");
  const reminder = parseVoiceCommand("remind me to stretch for five minutes");
  assert.equal(reminder.kind, "add-task");
  assert.equal(reminder.taskTitle, "stretch for five minutes");
});

check("help and unknown phrases never trigger an action", () => {
  assert.equal(parseVoiceCommand("what can you do").kind, "help");
  assert.equal(parseVoiceCommand("make me a sandwich").kind, "unknown");
  assert.equal(parseVoiceCommand("").kind, "unknown");
});

check("replies are short, specific, and guilt-free", () => {
  const running = { ...readyContext, running: true, remainingSeconds: 65 };
  const paused = { ...readyContext, paused: true, remainingSeconds: 65 };
  assert.match(voiceReply({ kind: "start", raw: "" }, readyContext), /Clock's live/);
  assert.match(voiceReply({ kind: "status", raw: "" }, running), /1:05 left/);
  assert.match(voiceReply({ kind: "status", raw: "" }, running), /50 of 90 minutes/);
  assert.match(voiceReply({ kind: "status", raw: "" }, paused), /Clock's holding/);
  assert.match(voiceReply({ kind: "resume", raw: "" }, paused), /Back on the clock/);
  assert.match(voiceReply({ kind: "skip", raw: "" }, readyContext), /No penalty/);
  assert.match(voiceReply({ kind: "end", raw: "" }, running), /No guilt/);
  assert.match(
    voiceReply({ kind: "add-task", raw: "", taskTitle: "Read chapter 3" }, readyContext),
    /Read chapter 3/,
  );
  assert.doesNotMatch(voiceReply({ kind: "pause", raw: "" }, running), /fail|lazy|streak/i);
});

check("push-to-talk accelerator matching is exact", () => {
  const space = {
    code: "Space",
    ctrlKey: false,
    altKey: true,
    shiftKey: true,
    metaKey: false,
  };
  assert.equal(eventMatchesHotkey(space, DEFAULT_PTT_HOTKEY), true);
  assert.equal(formatHotkey(DEFAULT_PTT_HOTKEY), "Alt + Shift + Space");
  assert.equal(
    eventMatchesHotkey({ ...space, ctrlKey: true }, DEFAULT_PTT_HOTKEY),
    false,
  );
  assert.equal(eventMatchesHotkey({ ...space, code: "KeyT" }, DEFAULT_PTT_HOTKEY), false);
  assert.equal(eventMatchesHotkey(space, "Alt+Shift+T"), false);
});

check("navigation labels and rate labels stay readable", () => {
  assert.equal(navigationLabel("path"), "Study path");
  assert.equal(navigationLabel("settings"), "Settings");
  assert.equal(describeVoiceRate(0.7), "Slower");
  assert.equal(describeVoiceRate(1), "Normal");
  assert.equal(describeVoiceRate(1.4), "Faster");
});

console.log(`\n${checks}/${checks} voice checks passed.`);
