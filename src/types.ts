import type { CompletedFocus, PomodoroPhase } from "./pomodoro/model";
import type { StuntFrequency } from "./stunts/types";

export type View =
  | "today"
  | "focus"
  | "schedule"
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
  topicId?: string | null;
  topicTitle?: string | null;
  subjectTitle?: string | null;
};

export type VisibilityMode = "always" | "summon" | "scheduled";

export type Settings = {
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
  breakSound: boolean;
  breakBubble: boolean;
};

export type TimerApi = {
  presetId: string;
  presetName: string;
  phase: PomodoroPhase;
  phaseLabel: string;
  round: number;
  roundsBeforeLongBreak: number;
  durationMinutes: number;
  remainingSeconds: number;
  running: boolean;
  paused: boolean;
  progress: number;
  completion: CompletedFocus | null;
  start: () => void;
  pause: () => void;
  reset: () => void;
  extend: () => void;
  skipBreak: () => void;
  endEarly: () => void;
  confirmCompletion: () => void;
  cancelCompletion: () => void;
};
