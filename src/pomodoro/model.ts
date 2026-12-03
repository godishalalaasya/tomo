/**
 * Pure Pomodoro domain model.
 *
 * A focus session is logged only when `confirmCompletion` returns it. Pausing,
 * extending, skipping a break, ending early, or canceling the confirmation can
 * never create a session record. No function in this file starts a timer; the
 * hook only calls `startTimer` from an explicit user action.
 */

export type PomodoroPhase = "focus" | "short-break" | "long-break";

export type PomodoroPreset = {
  id: string;
  name: string;
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  roundsBeforeLongBreak: number;
};

export type CompletedFocus = {
  minutes: number;
  label: string;
  topicId: string | null;
  topicTitle: string | null;
  subjectTitle: string | null;
  completedAt: string;
};

export type FocusTopic = {
  id: string;
  title: string;
  subjectTitle: string;
};

export type FocusMeta = {
  label: string;
  topic: FocusTopic | null;
};

export type PomodoroTimerState = {
  presetId: string;
  phase: PomodoroPhase;
  round: number;
  remainingSeconds: number;
  totalSeconds: number;
  running: boolean;
  focusMeta: FocusMeta | null;
  completion: CompletedFocus | null;
};

export const CLASSIC_PRESET_ID = "preset-classic-25-5";
export const EXTEND_MINUTES = 5;

export const PRESET_LIMITS = {
  focusMinutes: { min: 1, max: 180 },
  shortBreakMinutes: { min: 1, max: 60 },
  longBreakMinutes: { min: 1, max: 120 },
  roundsBeforeLongBreak: { min: 2, max: 12 },
} as const;

export const DEFAULT_PRESETS: PomodoroPreset[] = [
  {
    id: CLASSIC_PRESET_ID,
    name: "Classic 25/5",
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    roundsBeforeLongBreak: 4,
  },
];

let idCounter = 0;

function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function integerInRange(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function clonePreset(preset: PomodoroPreset): PomodoroPreset {
  return { ...preset };
}

function normalizePreset(value: unknown, index: number): PomodoroPreset {
  const raw = isRecord(value) ? value : {};
  return {
    id: text(raw.id, 120) || `preset-${index}`,
    name: text(raw.name, 40) || `Preset ${index + 1}`,
    focusMinutes: integerInRange(
      raw.focusMinutes,
      25,
      PRESET_LIMITS.focusMinutes.min,
      PRESET_LIMITS.focusMinutes.max,
    ),
    shortBreakMinutes: integerInRange(
      raw.shortBreakMinutes,
      5,
      PRESET_LIMITS.shortBreakMinutes.min,
      PRESET_LIMITS.shortBreakMinutes.max,
    ),
    longBreakMinutes: integerInRange(
      raw.longBreakMinutes,
      15,
      PRESET_LIMITS.longBreakMinutes.min,
      PRESET_LIMITS.longBreakMinutes.max,
    ),
    roundsBeforeLongBreak: integerInRange(
      raw.roundsBeforeLongBreak,
      4,
      PRESET_LIMITS.roundsBeforeLongBreak.min,
      PRESET_LIMITS.roundsBeforeLongBreak.max,
    ),
  };
}

export function normalizePresets(
  value: unknown,
  fallback: PomodoroPreset[] = DEFAULT_PRESETS,
): PomodoroPreset[] {
  if (!Array.isArray(value)) return fallback.map(clonePreset);
  const seen = new Set<string>();
  const presets: PomodoroPreset[] = [];
  for (let index = 0; index < value.length && presets.length < 20; index += 1) {
    const preset = normalizePreset(value[index], index);
    if (seen.has(preset.id)) continue;
    seen.add(preset.id);
    presets.push(preset);
  }
  return presets.length ? presets : fallback.map(clonePreset);
}

export function createPreset(
  input: Partial<PomodoroPreset> & { name: string },
): PomodoroPreset {
  return normalizePreset(
    {
      ...input,
      id: input.id?.trim() || createId("preset"),
      name: text(input.name, 40) || "New preset",
    },
    0,
  );
}

/**
 * Replaces a preset by id or appends a new one. The classic preset is editable
 * like any other; deleting every preset restores the classic default.
 */
export function savePreset(
  presets: PomodoroPreset[],
  preset: PomodoroPreset,
): PomodoroPreset[] {
  const clean = normalizePreset(preset, presets.length);
  const index = presets.findIndex((item) => item.id === clean.id);
  if (index < 0) return [...presets, clean];
  const next = [...presets];
  next[index] = clean;
  return next;
}

export function deletePreset(
  presets: PomodoroPreset[],
  presetId: string,
): PomodoroPreset[] {
  const next = presets.filter((preset) => preset.id !== presetId);
  return next.length ? next : DEFAULT_PRESETS.map(clonePreset);
}

export function presetById(
  presets: PomodoroPreset[],
  presetId: string,
): PomodoroPreset {
  return (
    presets.find((preset) => preset.id === presetId) ??
    presets[0] ??
    DEFAULT_PRESETS[0]
  );
}

export function phaseLabel(phase: PomodoroPhase): string {
  if (phase === "short-break") return "Short break";
  if (phase === "long-break") return "Long break";
  return "Focus";
}

export function phaseSeconds(
  preset: PomodoroPreset,
  phase: PomodoroPhase,
): number {
  if (phase === "short-break") return preset.shortBreakMinutes * 60;
  if (phase === "long-break") return preset.longBreakMinutes * 60;
  return preset.focusMinutes * 60;
}

export function presetSummary(preset: PomodoroPreset): string {
  return `${preset.focusMinutes} / ${preset.shortBreakMinutes} / ${preset.longBreakMinutes} · ${preset.roundsBeforeLongBreak} rounds`;
}

export function createTimerState(preset: PomodoroPreset): PomodoroTimerState {
  const totalSeconds = phaseSeconds(preset, "focus");
  return {
    presetId: preset.id,
    phase: "focus",
    round: 1,
    remainingSeconds: totalSeconds,
    totalSeconds,
    running: false,
    focusMeta: null,
    completion: null,
  };
}

export function startTimer(
  state: PomodoroTimerState,
  preset: PomodoroPreset,
  meta: FocusMeta,
): PomodoroTimerState {
  if (state.completion) return state;
  const current =
    state.presetId === preset.id ? state : createTimerState(preset);
  const focusMeta =
    current.phase === "focus" ? current.focusMeta ?? meta : current.focusMeta;
  return { ...current, running: true, focusMeta };
}

export function pauseTimer(state: PomodoroTimerState): PomodoroTimerState {
  return state.running ? { ...state, running: false } : state;
}

export function resetTimer(
  state: PomodoroTimerState,
  preset: PomodoroPreset,
): PomodoroTimerState {
  const totalSeconds = phaseSeconds(preset, "focus");
  return {
    ...state,
    phase: "focus",
    remainingSeconds: totalSeconds,
    totalSeconds,
    running: false,
    focusMeta: null,
    completion: null,
  };
}

/**
 * Adds time to the current phase. Both remaining and total time grow, so the
 * progress ring does not jump backwards.
 */
export function extendTimer(
  state: PomodoroTimerState,
  minutes = EXTEND_MINUTES,
): PomodoroTimerState {
  if (state.completion) return state;
  const extra = integerInRange(minutes, EXTEND_MINUTES, 1, 120) * 60;
  return {
    ...state,
    remainingSeconds: state.remainingSeconds + extra,
    totalSeconds: state.totalSeconds + extra,
  };
}

function completionFor(
  state: PomodoroTimerState,
  nowIso: string,
): CompletedFocus {
  const meta = state.focusMeta;
  return {
    // The timer's own total is authoritative, so extending a focus phase or
    // editing a preset mid-session cannot change what actually happened.
    minutes: Math.max(1, Math.round(state.totalSeconds / 60)),
    label:
      text(meta?.label, 120) ||
      text(meta?.topic?.title, 120) ||
      "Focus session",
    topicId: meta?.topic?.id ?? null,
    topicTitle: meta?.topic?.title ?? null,
    subjectTitle: meta?.topic?.subjectTitle ?? null,
    completedAt: nowIso,
  };
}

/**
 * Advances one second. A finished focus phase stops and creates a pending
 * completion; it does not log anything. A finished break moves to the next
 * focus phase, starting it automatically only when the user opted in.
 */
export function tickTimer(
  state: PomodoroTimerState,
  preset: PomodoroPreset,
  nowIso: string,
  autoStart: boolean,
): PomodoroTimerState {
  if (!state.running) return state;

  if (state.remainingSeconds > 1) {
    return { ...state, remainingSeconds: state.remainingSeconds - 1 };
  }

  if (state.phase === "focus") {
    return {
      ...state,
      remainingSeconds: 0,
      running: false,
      completion: completionFor(state, nowIso),
    };
  }

  const totalSeconds = phaseSeconds(preset, "focus");
  return {
    ...state,
    phase: "focus",
    remainingSeconds: totalSeconds,
    totalSeconds,
    running: autoStart,
    focusMeta: null,
    completion: null,
  };
}

/**
 * Catches the timer up after the WebView was hidden, minimized, or suspended.
 * It advances one second at a time from the last known point so phase changes
 * stay identical to a visible tick, and stamps a completed focus with the time
 * it actually finished rather than the time the app resumed.
 */
export function advanceTimer(
  state: PomodoroTimerState,
  preset: PomodoroPreset,
  elapsedSeconds: number,
  endedAtMs: number,
  autoStart: boolean,
): PomodoroTimerState {
  const elapsed = Math.min(86_400, Math.max(0, Math.floor(elapsedSeconds)));
  if (elapsed === 0 || !state.running) return state;

  const end = Number.isFinite(endedAtMs) ? endedAtMs : Date.now();
  let next = state;
  for (let index = 0; index < elapsed && next.running; index += 1) {
    const tickAt = end - (elapsed - 1 - index) * 1000;
    next = tickTimer(next, preset, new Date(tickAt).toISOString(), autoStart);
  }
  return next;
}

/**
 * The only path that produces a loggable session. The caller must explicitly
 * confirm. The returned state moves to the break that follows the completed
 * round, and the original completion is returned exactly once.
 */
export function confirmCompletion(
  state: PomodoroTimerState,
  preset: PomodoroPreset,
  autoStart: boolean,
): { state: PomodoroTimerState; logged: CompletedFocus | null } {
  if (!state.completion) return { state, logged: null };

  const phase: PomodoroPhase =
    state.round % preset.roundsBeforeLongBreak === 0
      ? "long-break"
      : "short-break";
  const totalSeconds = phaseSeconds(preset, phase);
  return {
    state: {
      ...state,
      phase,
      round: state.round + 1,
      remainingSeconds: totalSeconds,
      totalSeconds,
      running: autoStart,
      focusMeta: null,
      completion: null,
    },
    logged: state.completion,
  };
}

/**
 * Canceling the confirmation throws away the pending record. Nothing is logged
 * and no guilt copy or penalty is applied.
 */
export function cancelCompletion(
  state: PomodoroTimerState,
  preset: PomodoroPreset,
): PomodoroTimerState {
  const totalSeconds = phaseSeconds(preset, "focus");
  return {
    ...state,
    phase: "focus",
    remainingSeconds: totalSeconds,
    totalSeconds,
    running: false,
    focusMeta: null,
    completion: null,
  };
}

export function skipBreak(
  state: PomodoroTimerState,
  preset: PomodoroPreset,
): PomodoroTimerState {
  if (state.phase === "focus") return state;
  const totalSeconds = phaseSeconds(preset, "focus");
  return {
    ...state,
    phase: "focus",
    remainingSeconds: totalSeconds,
    totalSeconds,
    running: false,
    focusMeta: null,
    completion: null,
  };
}

/**
 * Stops the current phase without logging anything. Ending early has no
 * penalty: the round count stays where it was and the next focus is ready.
 */
export function endEarly(
  state: PomodoroTimerState,
  preset: PomodoroPreset,
): PomodoroTimerState {
  const totalSeconds = phaseSeconds(preset, "focus");
  return {
    ...state,
    phase: "focus",
    remainingSeconds: totalSeconds,
    totalSeconds,
    running: false,
    focusMeta: null,
    completion: null,
  };
}
