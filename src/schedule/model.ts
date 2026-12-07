/**
 * Scheduled appearances.
 *
 * A schedule is a wall-clock reminder, not a timer that starts sessions. The
 * model is pure: it decides whether an occurrence is due and when the next one
 * should fire. Suppression and presentation live in the app.
 */

export type ScheduleAction = "show" | "prompt" | "preset";

export type ScheduleEntry = {
  id: string;
  label: string;
  time: string;
  days: number[];
  action: ScheduleAction;
  message: string;
  presetId: string;
  enabled: boolean;
  /** Local date + time of the last occurrence that fired or was dropped. */
  lastFiredKey: string;
};

export const DEFAULT_SCHEDULE_GRACE_MS = 2 * 60_000;
export const MAX_SCHEDULES = 24;

export const WEEKDAYS: { value: number; short: string; long: string }[] = [
  { value: 1, short: "Mon", long: "Monday" },
  { value: 2, short: "Tue", long: "Tuesday" },
  { value: 3, short: "Wed", long: "Wednesday" },
  { value: 4, short: "Thu", long: "Thursday" },
  { value: 5, short: "Fri", long: "Friday" },
  { value: 6, short: "Sat", long: "Saturday" },
  { value: 0, short: "Sun", long: "Sunday" },
];

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const KEY_PATTERN = /^\d{4}-\d{2}-\d{2}@\d{2}:\d{2}$/;

function dateKey(date: Date): string {
  const year = date.getFullYear();
  const month = (date.getMonth() + 1).toString().padStart(2, "0");
  const day = date.getDate().toString().padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function cleanText(value: unknown, fallback: string, maxLength: number) {
  if (typeof value !== "string") return fallback;
  const text = value.trim().slice(0, maxLength);
  return text || fallback;
}

function normalizeDays(value: unknown): number[] {
  if (!Array.isArray(value)) return [...ALL_DAYS];
  const unique = new Set<number>();
  for (const item of value) {
    if (typeof item === "number" && Number.isInteger(item) && item >= 0 && item <= 6) {
      unique.add(item);
    }
  }
  return [...unique].sort((a, b) => a - b);
}

export function normalizeSchedule(
  value: unknown,
  fallbackId = "schedule",
): ScheduleEntry {
  const raw =
    value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const action: ScheduleAction =
    raw.action === "show" || raw.action === "preset" || raw.action === "prompt"
      ? raw.action
      : "prompt";
  return {
    id:
      typeof raw.id === "string" && raw.id.trim()
        ? raw.id.trim().slice(0, 80)
        : fallbackId,
    label: cleanText(raw.label, "Study check-in", 60),
    time:
      typeof raw.time === "string" && TIME_PATTERN.test(raw.time)
        ? raw.time
        : "18:00",
    days: normalizeDays(raw.days),
    action,
    message: cleanText(
      raw.message,
      action === "prompt" ? "Ready for a clean round?" : "",
      160,
    ),
    presetId:
      typeof raw.presetId === "string" ? raw.presetId.trim().slice(0, 80) : "",
    enabled: raw.enabled !== false,
    lastFiredKey:
      typeof raw.lastFiredKey === "string" && KEY_PATTERN.test(raw.lastFiredKey)
        ? raw.lastFiredKey
        : "",
  };
}

export function normalizeSchedules(value: unknown): ScheduleEntry[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const schedules: ScheduleEntry[] = [];
  value.forEach((item, index) => {
    const schedule = normalizeSchedule(item, `schedule-${index + 1}`);
    if (seen.has(schedule.id)) return;
    seen.add(schedule.id);
    schedules.push(schedule);
  });
  return schedules.slice(0, MAX_SCHEDULES);
}

export function occurrenceKey(entry: ScheduleEntry, date: Date): string {
  return `${dateKey(date)}@${entry.time}`;
}

function occurrenceOn(entry: ScheduleEntry, date: Date): Date | null {
  const match = TIME_PATTERN.exec(entry.time);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    hours,
    minutes,
    0,
    0,
  );
}

export function nextOccurrence(
  entry: ScheduleEntry,
  from: Date,
): Date | null {
  if (!entry.enabled || entry.days.length === 0) return null;
  for (let offset = 0; offset < 8; offset += 1) {
    const day = new Date(
      from.getFullYear(),
      from.getMonth(),
      from.getDate() + offset,
      12,
      0,
      0,
      0,
    );
    if (!entry.days.includes(day.getDay())) continue;
    const occurrence = occurrenceOn(entry, day);
    if (occurrence && occurrence.getTime() > from.getTime()) {
      return occurrence;
    }
  }
  return null;
}

export function nextSchedule(
  schedules: ScheduleEntry[],
  from: Date,
): { entry: ScheduleEntry; at: Date } | null {
  let best: { entry: ScheduleEntry; at: Date } | null = null;
  for (const entry of schedules) {
    const at = nextOccurrence(entry, from);
    if (!at) continue;
    if (!best || at.getTime() < best.at.getTime()) {
      best = { entry, at };
    }
  }
  return best;
}

/**
 * True only during a short grace window after the scheduled time. Anything
 * older is deliberately dropped, so reopening Tomo after a long absence can
 * never replay a pile of missed alerts.
 */
export function isOccurrenceDue(
  entry: ScheduleEntry,
  now: Date,
  graceMs = DEFAULT_SCHEDULE_GRACE_MS,
): boolean {
  if (!entry.enabled || entry.days.length === 0) return false;
  if (!entry.days.includes(now.getDay())) return false;
  const occurrence = occurrenceOn(entry, now);
  if (!occurrence) return false;
  const age = now.getTime() - occurrence.getTime();
  if (age < 0 || age > graceMs) return false;
  return entry.lastFiredKey !== occurrenceKey(entry, occurrence);
}

export function scheduleActionLabel(action: ScheduleAction): string {
  if (action === "show") return "Show Tomo";
  if (action === "preset") return "Offer a preset";
  return "Show a prompt";
}

export function describeDays(days: number[]): string {
  if (days.length === 7) return "Every day";
  if (days.length === 0) return "No days";
  if (
    days.length === 5 &&
    [1, 2, 3, 4, 5].every((day) => days.includes(day))
  ) {
    return "Weekdays";
  }
  if (days.length === 2 && days.includes(0) && days.includes(6)) {
    return "Weekends";
  }
  return WEEKDAYS.filter((day) => days.includes(day.value))
    .map((day) => day.short)
    .join(", ");
}
