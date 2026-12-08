import { localDateKey } from "./format";

export type StuntBudgetState = {
  date: string;
  spent: number;
};

export function initialStuntBudgetState(now = new Date()): StuntBudgetState {
  return { date: localDateKey(now), spent: 0 };
}

export function normalizeStuntBudget(value: unknown): StuntBudgetState {
  const raw =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  const date =
    typeof raw.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.date)
      ? raw.date
      : initialStuntBudgetState().date;
  const spent =
    typeof raw.spent === "number" && Number.isFinite(raw.spent)
      ? Math.max(0, Math.min(99, Math.round(raw.spent)))
      : 0;
  return { date, spent };
}
