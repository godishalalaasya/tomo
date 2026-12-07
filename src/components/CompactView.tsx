import { AnimationAdapter } from "../character/AnimationAdapter";
import { formatClock } from "../lib/format";
import type { TimerApi } from "../types";
import { Icon } from "./Icon";

export function CompactView({
  timer,
  onWake,
}: {
  timer: TimerApi;
  onWake: () => void;
}) {
  const paused =
    !timer.running &&
    timer.remainingSeconds > 0 &&
    timer.remainingSeconds < timer.durationMinutes * 60;
  const active = timer.running || paused;
  const onBreak = timer.phase !== "focus";

  return (
    <div className="compact-stage">
      <div className="compact-stage__aura" aria-hidden="true" />
      <button
        type="button"
        className="compact-stage__character"
        onClick={onWake}
        aria-label="Wake Tomo"
        title="Wake Tomo"
      >
        <AnimationAdapter
          mood={
            timer.running
              ? onBreak
                ? "happy"
                : "encouraging"
              : paused
                ? "thinking"
                : "idle"
          }
        />
      </button>

      <div className="compact-stage__status">
        <span className="eyebrow">
          {timer.running
            ? onBreak
              ? "BREAKING"
              : "FOCUSING"
            : paused
              ? "PAUSED"
              : "TOMO"}
        </span>
        <strong>{active ? formatClock(timer.remainingSeconds) : "Right here."}</strong>
        <small>
          {timer.running
            ? onBreak
              ? "Water. Shoulders down."
              : "Boar at your back."
            : paused
              ? "Catch your breath."
              : "Call me when you're ready."}
        </small>
      </div>

      <button type="button" className="button compact-stage__wake" onClick={onWake}>
        Wake Tomo
        <Icon name="expand" size={15} />
      </button>
    </div>
  );
}
