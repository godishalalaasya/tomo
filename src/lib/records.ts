import type { StudySession, Task } from "../types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function cleanText(value: unknown, maxLength: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

/**
 * Normalizes tasks read from local storage or an imported backup. Invalid
 * records are dropped rather than crashing a view; duplicate ids keep the
 * first record.
 */
export function normalizeTasks(value: unknown): Task[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const tasks: Task[] = [];

  for (const item of value) {
    if (!isRecord(item)) continue;
    const id = cleanText(item.id, 120);
    const title = cleanText(item.title, 200);
    if (!id || !title || seen.has(id)) continue;
    seen.add(id);
    tasks.push({
      id,
      title,
      subject: cleanText(item.subject, 80),
      done: item.done === true,
    });
  }

  return tasks;
}

/**
 * Normalizes focus sessions read from local storage or an imported backup.
 * A session needs a valid date and a positive minute count; otherwise it could
 * poison the study-log and progress calculations.
 */
export function normalizeSessions(value: unknown): StudySession[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const sessions: StudySession[] = [];

  for (const item of value) {
    if (!isRecord(item)) continue;
    const id = cleanText(item.id, 120);
    const date = cleanText(item.date, 80);
    const label = cleanText(item.label, 200);
    const rawMinutes =
      typeof item.minutes === "number" && Number.isFinite(item.minutes)
        ? item.minutes
        : 0;
    const minutes = Math.min(1440, Math.max(1, Math.round(rawMinutes)));
    if (
      !id ||
      !label ||
      seen.has(id) ||
      Number.isNaN(Date.parse(date)) ||
      rawMinutes < 1
    ) {
      continue;
    }
    seen.add(id);
    const topicId = cleanText(item.topicId, 120);
    const topicTitle = cleanText(item.topicTitle, 200);
    sessions.push({
      id,
      date,
      minutes,
      label,
      ...(topicId && topicTitle ? { topicId, topicTitle } : {}),
    });
  }

  return sessions;
}
