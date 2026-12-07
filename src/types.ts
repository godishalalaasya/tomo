import type { PomodoroPhase } from "./pomodoro/model";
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
  topicId?: string;
  topicTitle?: string;
};

export type VisibilityMode = "always" | "summon" | "scheduled";

export type { PomodoroPhase } from "./pomodoro/model";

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
  activityAwareness: boolean;
  pomodoroAutoStart: boolean;
  breakSoundEnabled: boolean;
  breakBubbleEnabled: boolean;
  autostart: boolean;
  startHidden: boolean;
};

export type TimerApi = {
  durationMinutes: number;
  remainingSeconds: number;
  running: boolean;
  progress: number;
  phase: PomodoroPhase;
  round: number;
  roundsBeforeLongBreak: number;
  start: () => void;
  pause: () => void;
  reset: () => void;
  skip: () => void;
  endEarly: () => void;
  extend: (minutes?: number) => void;
};
