import type { StuntFrequency } from "./stunts/types";

export type View =
  | "today"
  | "focus"
  | "path"
  | "log"
  | "progress"
  | "settings";

export type Task = {
  id: string;
  title: string;
  subject: string;
  done: boolean;
};

export type StudySession = {
  id: string;
  date: string;
  minutes: number;
  label: string;
};

export type VisibilityMode = "always" | "summon" | "scheduled";

export type Settings = {
  focusMinutes: number;
  dailyGoal: number;
  reducedMotion: boolean;
  visibilityMode: VisibilityMode;
  summonHotkey: string;
  stuntFrequency: StuntFrequency;
  stuntBudget: number;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  doNotDisturb: boolean;
};

export type TimerApi = {
  durationMinutes: number;
  remainingSeconds: number;
  running: boolean;
  progress: number;
  start: () => void;
  pause: () => void;
  reset: () => void;
  setDurationMinutes: (minutes: number) => void;
};
