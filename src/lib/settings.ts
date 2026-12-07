import type { Settings } from "../types";
import {
  DEFAULT_QUIET_HOURS_END,
  DEFAULT_QUIET_HOURS_START,
  DEFAULT_STUNT_BUDGET,
  DEFAULT_STUNT_FREQUENCY,
} from "../stunts/policy";
import { DEFAULT_SUMMON_HOTKEY } from "./hotkey";

export const defaultSettings: Settings = {
  focusMinutes: 25,
  dailyGoal: 90,
  reducedMotion: false,
  visibilityMode: "always",
  summonHotkey: DEFAULT_SUMMON_HOTKEY,
  stuntFrequency: DEFAULT_STUNT_FREQUENCY,
  stuntBudget: DEFAULT_STUNT_BUDGET,
  quietHoursEnabled: true,
  quietHoursStart: DEFAULT_QUIET_HOURS_START,
  quietHoursEnd: DEFAULT_QUIET_HOURS_END,
  doNotDisturb: false,
  activityAwareness: false,
  pomodoroAutoStart: false,
  breakSoundEnabled: false,
  breakBubbleEnabled: false,
  autostart: false,
  startHidden: false,
};

function numberInRange(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
) {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function timeValue(value: unknown, fallback: string) {
  return typeof value === "string" &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
    ? value
    : fallback;
}

export function normalizeSettings(value: unknown): Settings {
  const raw =
    value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const stuntFrequency = raw.stuntFrequency;

  return {
    focusMinutes: numberInRange(raw.focusMinutes, 25, 1, 180),
    dailyGoal: numberInRange(raw.dailyGoal, 90, 30, 180),
    reducedMotion: raw.reducedMotion === true,
    visibilityMode:
      raw.visibilityMode === "summon" || raw.visibilityMode === "scheduled"
        ? raw.visibilityMode
        : "always",
    summonHotkey:
      typeof raw.summonHotkey === "string" && raw.summonHotkey.trim()
        ? raw.summonHotkey.trim()
        : DEFAULT_SUMMON_HOTKEY,
    stuntFrequency:
      stuntFrequency === "off" ||
      stuntFrequency === "normal" ||
      stuntFrequency === "extra" ||
      stuntFrequency === "rare"
        ? stuntFrequency
        : DEFAULT_STUNT_FREQUENCY,
    stuntBudget: numberInRange(
      raw.stuntBudget,
      DEFAULT_STUNT_BUDGET,
      0,
      10,
    ),
    quietHoursEnabled: raw.quietHoursEnabled !== false,
    quietHoursStart: timeValue(
      raw.quietHoursStart,
      DEFAULT_QUIET_HOURS_START,
    ),
    quietHoursEnd: timeValue(raw.quietHoursEnd, DEFAULT_QUIET_HOURS_END),
    doNotDisturb: raw.doNotDisturb === true,
    activityAwareness: raw.activityAwareness === true,
    pomodoroAutoStart: raw.pomodoroAutoStart === true,
    breakSoundEnabled: raw.breakSoundEnabled === true,
    breakBubbleEnabled: raw.breakBubbleEnabled === true,
    autostart: raw.autostart === true,
    startHidden: raw.startHidden === true,
  };
}
