/**
 * Scheduled appearances.
 *
 * A schedule can ask Tomo to appear, open a prompt, or offer a Pomodoro preset.
 * It can never start a focus session, award progress, or override the user's
 * visibility mode. All decisions here are pure so the suppression and catch-up
 * rules can be tested without a browser.
 */

import type { VisibilityMode } from "../types";

export type ScheduleAction = "show" | "prompt" | "pomodoro";

export type AppearanceSchedule = {
  id: string;
  title: string;
  message: string;
  time: string;
  days: number[];
  action: ScheduleAction;
  presetId: string | null;
  enabled: boolean;
  lastFiredKey: string | null;
};

export type DueAppearance = {
  schedule: AppearanceSchedule;
  occurrence: Date;
  key: string;
};

export type ScheduleSkipReason = "disabled" | "not-due" | "budget";

export type ScheduleQueueReason =
  | "summon"
  | "compact"
  | "focus"
  | "fullscreen"
  | "quiet-hours"
  | "dnd"
  | "system-idle";

export type ScheduleDecision =
  | { type: "skip"; reason: ScheduleSkipReason }
  | { type: "queue"; reason: ScheduleQueueReason }
  | {
      type: "deliver";
      showWindow: boolean;
      action: ScheduleAction;
      presetId: string | null;
    };

/** One quiet indicator, even if several appearances were held back. */
export type QueuedAppearance = {
  schedule: AppearanceSchedule;
  reason: ScheduleQueueReason;
  queuedAt: string;
  count: number;
};

export type ScheduleContext = {
  visibilityMode: VisibilityMode;
  windowVisible: boolean;
  compact: boolean;
  focusActive: boolean;
  fullscreen: boolean;
  quietHours: boolean;
  doNotDisturb: boolean;
  systemIdle: boolean;
  notificationBudget: number;
  notificationSpent: number;
};

export const DEFAULT_SCHEDULE_DAYS = [0, 1, 2, 3, 4, 5, 6];
export const CATCH_UP_WINDOW_MS = 15 * 60_000;
export const MAX_SCHEDULES = 50;

const QUEUE_REASONS: ScheduleQueueReason[] = [
  "summon",
  "compact",
  "focus",
  "fullscreen",
  "quiet-hours",
  "dnd",
  "system-idle",
];

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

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

function singleLine(value: unknown, max: number): string {
  return text(value, max).replace(/\s+/g, " ");
}

export function parseScheduleTime(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function normalizeTime(value: unknown): string {
  const minutes = parseScheduleTime(value);
  if (minutes === null) return "18:00";
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(
    minutes % 60,
  ).padStart(2, "0")}`;
}

function normalizeDays(value: unknown): number[] {
  if (!Array.isArray(value)) return [...DEFAULT_SCHEDULE_DAYS];
  const days = Array.from(
    new Set(
      value
        .filter(
          (day): day is number =>
            typeof day === "number" &&
            Number.isInteger(day) &&
            day >= 0 &&
            day <= 6,
        )
        .map((day) => day),
    ),
  ).sort((a, b) => a - b);
  return days.length ? days : [...DEFAULT_SCHEDULE_DAYS];
}

function normalizeAction(value: unknown): ScheduleAction {
  return value === "prompt" || value === "pomodoro" ? value : "show";
}

function normalizeSchedule(value: unknown, index: number): AppearanceSchedule {
  const raw = isRecord(value) ? value : {};
  return {
    id: text(raw.id, 120) || `schedule-${index}`,
    title: singleLine(raw.title, 80) || "Study appearance",
    message: text(raw.message, 240),
    time: normalizeTime(raw.time),
    days: normalizeDays(raw.days),
    action: normalizeAction(raw.action),
    presetId:
      typeof raw.presetId === "string" && raw.presetId.trim()
        ? raw.presetId.trim()
        : null,
    enabled: raw.enabled !== false,
    lastFiredKey:
      typeof raw.lastFiredKey === "string" && raw.lastFiredKey
        ? raw.lastFiredKey
        : null,
  };
}

export function normalizeSchedules(
  value: unknown,
  fallback: AppearanceSchedule[] = [],
): AppearanceSchedule[] {
  if (!Array.isArray(value)) return fallback.map((item) => ({ ...item }));
  const schedules: AppearanceSchedule[] = [];
  for (let index = 0; index < value.length && schedules.length < MAX_SCHEDULES; index += 1) {
    const raw = value[index];
    // Corrupt entries and times are dropped rather than silently moved to
    // 18:00.
    if (!isRecord(raw) || parseScheduleTime(raw.time) === null) continue;
    schedules.push(normalizeSchedule(raw, index));
  }
  return schedules;
}

export function createSchedule(input: {
  title: string;
  message?: string;
  time: string;
  days?: number[];
  action?: ScheduleAction;
  presetId?: string | null;
  enabled?: boolean;
}): AppearanceSchedule {
  return normalizeSchedule(
    {
      ...input,
      id: createId("schedule"),
      lastFiredKey: null,
      enabled: input.enabled !== false,
    },
    0,
  );
}

export function updateSchedule(
  schedules: AppearanceSchedule[],
  scheduleId: string,
  patch: Partial<
    Pick<
      AppearanceSchedule,
      | "title"
      | "message"
      | "time"
      | "days"
      | "action"
      | "presetId"
      | "enabled"
    >
  >,
): AppearanceSchedule[] {
  return schedules.map((schedule) =>
    schedule.id === scheduleId
      ? normalizeSchedule({ ...schedule, ...patch }, 0)
      : schedule,
  );
}

export function deleteSchedule(
  schedules: AppearanceSchedule[],
  scheduleId: string,
): AppearanceSchedule[] {
  return schedules.filter((schedule) => schedule.id !== scheduleId);
}

export function markScheduleFired(
  schedules: AppearanceSchedule[],
  scheduleId: string,
  key: string,
): AppearanceSchedule[] {
  return schedules.map((schedule) =>
    schedule.id === scheduleId ? { ...schedule, lastFiredKey: key } : schedule,
  );
}

export function daysLabel(days: number[]): string {
  const clean = normalizeDays(days);
  if (clean.length === 7) return "Every day";
  if (
    clean.length === 5 &&
    clean.every((day, index) => day === index + 1)
  ) {
    return "Weekdays";
  }
  if (clean.length === 2 && clean[0] === 0 && clean[1] === 6) {
    return "Weekends";
  }
  return clean.map((day) => DAY_LABELS[day]).join(", ");
}

function occurrenceFor(
  schedule: AppearanceSchedule,
  year: number,
  month: number,
  day: number,
): Date | null {
  const minutes = parseScheduleTime(schedule.time);
  if (minutes === null) return null;
  return new Date(
    year,
    month,
    day,
    Math.floor(minutes / 60),
    minutes % 60,
    0,
    0,
  );
}

/**
 * The next enabled occurrence strictly after `now`, including today when the
 * time is still ahead. Disabled schedules have no next appearance.
 */
export function nextOccurrence(
  schedule: AppearanceSchedule,
  now: Date,
): Date | null {
  if (!schedule.enabled) return null;
  const days = normalizeDays(schedule.days);
  for (let offset = 0; offset <= 8; offset += 1) {
    const candidate = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + offset,
    );
    if (!days.includes(candidate.getDay())) continue;
    const occurrence = occurrenceFor(
      schedule,
      candidate.getFullYear(),
      candidate.getMonth(),
      candidate.getDate(),
    );
    if (occurrence && occurrence.getTime() > now.getTime()) return occurrence;
  }
  return null;
}

export function nextWakeAt(
  schedules: AppearanceSchedule[],
  now: Date,
): Date | null {
  let earliest: Date | null = null;
  for (const schedule of schedules) {
    const occurrence = nextOccurrence(schedule, now);
    if (!occurrence) continue;
    if (!earliest || occurrence.getTime() < earliest.getTime()) {
      earliest = occurrence;
    }
  }
  return earliest;
}

function localKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function occurrenceKey(
  schedule: AppearanceSchedule,
  occurrence: Date,
): string {
  return `${schedule.id}@${localKey(occurrence)}`;
}

/**
 * Appearances that came due inside the catch-up window and have not fired yet.
 * Anything older is dropped, so restarting the app never replays a pile of
 * alerts. A short window also covers a schedule that crossed midnight.
 */
export function dueOccurrences(
  schedules: AppearanceSchedule[],
  now: Date,
  catchUpMs = CATCH_UP_WINDOW_MS,
): DueAppearance[] {
  const due: DueAppearance[] = [];
  for (const schedule of schedules) {
    if (!schedule.enabled) continue;
    const days = normalizeDays(schedule.days);
    for (const offset of [0, -1]) {
      const day = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + offset,
      );
      if (!days.includes(day.getDay())) continue;
      const occurrence = occurrenceFor(
        schedule,
        day.getFullYear(),
        day.getMonth(),
        day.getDate(),
      );
      if (!occurrence) continue;
      const age = now.getTime() - occurrence.getTime();
      if (age < 0 || age > catchUpMs) continue;
      const key = occurrenceKey(schedule, occurrence);
      if (schedule.lastFiredKey === key) continue;
      due.push({ schedule, occurrence, key });
    }
  }
  return due.sort(
    (a, b) => a.occurrence.getTime() - b.occurrence.getTime(),
  );
}

/**
 * Decides how one due appearance may surface.
 *
 * - "Only when I call him" always queues a quiet indicator, even if the window
 *   happens to be visible.
 * - Focus, fullscreen, quiet hours, DND, system idle, and compact mode queue a
 *   single quiet note instead of interrupting.
 * - An exhausted proactive budget skips the appearance entirely.
 * - Otherwise the action is delivered; a hidden window may be shown because
 *   the user chose Always visible or Hidden until a timer.
 */
export function decideScheduleAppearance(
  schedule: AppearanceSchedule,
  context: ScheduleContext,
): ScheduleDecision {
  if (!schedule.enabled) return { type: "skip", reason: "disabled" };
  if (context.notificationSpent >= context.notificationBudget) {
    return { type: "skip", reason: "budget" };
  }
  if (context.visibilityMode === "summon") {
    return { type: "queue", reason: "summon" };
  }
  if (context.compact) return { type: "queue", reason: "compact" };
  if (context.focusActive) return { type: "queue", reason: "focus" };
  if (context.fullscreen) return { type: "queue", reason: "fullscreen" };
  if (context.quietHours) return { type: "queue", reason: "quiet-hours" };
  if (context.doNotDisturb) return { type: "queue", reason: "dnd" };
  if (context.systemIdle) return { type: "queue", reason: "system-idle" };
  return {
    type: "deliver",
    showWindow: !context.windowVisible,
    action: schedule.action,
    presetId: schedule.presetId,
  };
}

export function normalizeQueuedAppearance(
  value: unknown,
): QueuedAppearance | null {
  if (!isRecord(value)) return null;
  const [schedule] = normalizeSchedules([value.schedule]);
  if (!schedule) return null;
  const reason = QUEUE_REASONS.includes(value.reason as ScheduleQueueReason)
    ? (value.reason as ScheduleQueueReason)
    : "summon";
  const count =
    typeof value.count === "number" && Number.isFinite(value.count)
      ? Math.min(99, Math.max(1, Math.round(value.count)))
      : 1;
  const queuedAt =
    typeof value.queuedAt === "string" && !Number.isNaN(Date.parse(value.queuedAt))
      ? value.queuedAt
      : new Date().toISOString();
  return { schedule, reason, queuedAt, count };
}

export function queueReasonCopy(reason: ScheduleQueueReason): string {
  switch (reason) {
    case "summon":
      return "Queued quietly. You asked to call Tomo yourself.";
    case "compact":
      return "Waiting quietly while Tomo is compact.";
    case "focus":
      return "Held until your focus session ends.";
    case "fullscreen":
      return "Held while another app covers the screen.";
    case "quiet-hours":
      return "Held for quiet hours.";
    case "dnd":
      return "Held while do not disturb is on.";
    case "system-idle":
      return "Held while you are away from the keyboard.";
  }
}
