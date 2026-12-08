import { useCallback, useEffect } from "react";
import { localDateKey } from "./format";
import {
  initialStuntBudgetState,
  normalizeStuntBudget,
  type StuntBudgetState,
} from "./stuntBudget";
import { usePersistentState } from "./usePersistentState";

/**
 * Tracks proactive (long-idle) stunts per local day. Direct reactions to a
 * completed task or session never spend this budget.
 */
export function useStuntBudget() {
  const [state, setState] = usePersistentState<StuntBudgetState>(
    "tomo.stunt-budget.v1",
    initialStuntBudgetState(),
    normalizeStuntBudget,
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
    setState(initialStuntBudgetState());
  }, [setState]);

  return {
    spent: state.date === today ? state.spent : 0,
    spend,
    reset,
  };
}
