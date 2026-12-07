/**
 * Pure Pomodoro domain model.
 *
 * The runtime hook owns wall-clock timers; everything in this file is pure so
 * preset editing and phase transitions can be tested without a browser.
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

export type PomodoroConfig = {
  activePresetId: string;
  presets: PomodoroPreset[];
};

export const CLASSIC_PRESET_ID = "classic-25-5";

export const CLASSIC_PRESET: PomodoroPreset = {
  id: CLASSIC_PRESET_ID,
  name: "Classic 25/5",
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  roundsBeforeLongBreak: 4,
};

export const DEFAULT_POMODORO_CONFIG: PomodoroConfig = {
  activePresetId: CLASSIC_PRESET_ID,
  presets: [CLASSIC_PRESET],
};

export const MAX_PRESETS = 12;

function clampInteger(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
) {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function cleanText(value: unknown, fallback: string, maxLength: number) {
  if (typeof value !== "string") return fallback;
  const text = value.trim().slice(0, maxLength);
  return text || fallback;
}

export function normalizePreset(value: unknown): PomodoroPreset {
  const raw =
    value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return {
    id:
      typeof raw.id === "string" && raw.id.trim()
        ? raw.id.trim().slice(0, 80)
        : CLASSIC_PRESET_ID,
    name: cleanText(raw.name, "Custom", 40),
    focusMinutes: clampInteger(raw.focusMinutes, 25, 1, 180),
    shortBreakMinutes: clampInteger(raw.shortBreakMinutes, 5, 1, 60),
    longBreakMinutes: clampInteger(raw.longBreakMinutes, 15, 1, 120),
    roundsBeforeLongBreak: clampInteger(
      raw.roundsBeforeLongBreak,
      4,
      1,
      12,
    ),
  };
}

export function normalizePomodoroConfig(value: unknown): PomodoroConfig {
  const raw =
    value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const rawPresets = Array.isArray(raw.presets) ? raw.presets : [];
  const seen = new Set<string>();
  const presets: PomodoroPreset[] = [];

  for (const item of rawPresets) {
    const preset = normalizePreset(item);
    if (seen.has(preset.id)) continue;
    seen.add(preset.id);
    presets.push(preset);
    if (presets.length >= MAX_PRESETS) break;
  }

  if (presets.length === 0) presets.push({ ...CLASSIC_PRESET });

  const activePresetId =
    typeof raw.activePresetId === "string" &&
    presets.some((preset) => preset.id === raw.activePresetId)
      ? raw.activePresetId
      : presets[0].id;

  return { activePresetId, presets };
}

export function getActivePreset(config: PomodoroConfig): PomodoroPreset {
  return (
    config.presets.find((preset) => preset.id === config.activePresetId) ??
    config.presets[0] ??
    CLASSIC_PRESET
  );
}

export function phaseMinutes(
  preset: PomodoroPreset,
  phase: PomodoroPhase,
): number {
  if (phase === "short-break") return preset.shortBreakMinutes;
  if (phase === "long-break") return preset.longBreakMinutes;
  return preset.focusMinutes;
}

export function phaseLabel(phase: PomodoroPhase): string {
  if (phase === "short-break") return "Short break";
  if (phase === "long-break") return "Long break";
  return "Focus";
}

/** The break that follows a completed focus round. */
export function breakAfterFocus(
  completedFocusCount: number,
  preset: PomodoroPreset,
): PomodoroPhase {
  return completedFocusCount % preset.roundsBeforeLongBreak === 0
    ? "long-break"
    : "short-break";
}

/** The next phase when the user explicitly skips the current one. */
export function skippedPhase(phase: PomodoroPhase): PomodoroPhase {
  return phase === "focus" ? "short-break" : "focus";
}

export function nextRound(
  phase: PomodoroPhase,
  completedFocusCount: number,
): number {
  // During focus, the round is the one being worked on. During a break, show
  // the round that was just completed.
  return phase === "focus"
    ? completedFocusCount + 1
    : Math.max(1, completedFocusCount);
}

export function presetSummary(preset: PomodoroPreset): string {
  return `${preset.focusMinutes} focus · ${preset.shortBreakMinutes} short · ${preset.longBreakMinutes} long · ${preset.roundsBeforeLongBreak} rounds`;
}
