import { useCallback, useEffect } from "react";
import { localDateKey } from "./format";
import { usePersistentState } from "./usePersistentState";

type StuntBudgetState = {
  date: string;
  spent: number;
};

function initialState(): StuntBudgetState {
  return { date: localDateKey(new Date()), spent: 0 };
}

function normalizeBudget(value: unknown): StuntBudgetState {
  const raw =
    value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const date =
    typeof raw.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.date)
      ? raw.date
      : initialState().date;
  const spent =
    typeof raw.spent === "number" && Number.isFinite(raw.spent)
      ? Math.max(0, Math.min(99, Math.round(raw.spent)))
      : 0;
  return { date, spent };
}

/**
 * Tracks proactive (long-idle) stunts per local day. Direct reactions to a
 * completed task or session never spend this budget.
 */
export function useStuntBudget() {
  const [state, setState] = usePersistentState<StuntBudgetState>(
    "tomo.stunt-budget.v1",
    initialState(),
    normalizeBudget,
  );
  const today = localDateKey(new Date());

  useEffect(() => {
    if (state.date !== today) {
      setState({ date: today, spent: 0 });
    }
  }, [state.date, today, setState]);

  const spend = useCallback(() => {
    setState((current) => {
      const date = localDateKey(new Date());
      return current.date === date
        ? { date, spent: current.spent + 1 }
        : { date, spent: 1 };
    });
  }, [setState]);

  const reset = useCallback(() => {
    setState({ date: localDateKey(new Date()), spent: 0 });
  }, [setState]);

  return {
    spent: state.date === today ? state.spent : 0,
    spend,
    reset,
  };
}
