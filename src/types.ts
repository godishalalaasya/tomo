export type View = "today" | "focus" | "log" | "progress" | "settings";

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

export type Settings = {
  focusMinutes: number;
  dailyGoal: number;
  reducedMotion: boolean;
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
