import type { TimerApi } from "../types";
import { formatClock } from "../lib/format";
import { Icon } from "./Icon";

export function FocusTimer({
  timer,
  variant = "large",
}: {
  timer: TimerApi;
  variant?: "large" | "compact";
}) {
  const radius = 60;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - timer.progress);
  const fullSeconds = timer.durationMinutes * 60;
  const paused =
    !timer.running &&
    timer.remainingSeconds > 0 &&
    timer.remainingSeconds < fullSeconds;
  const stateLabel = timer.running
    ? "focusing"
    : paused
      ? "paused"
      : `${timer.durationMinutes} min`;

  return (
    <div className={`focus-timer focus-timer--${variant}`}>
      <div className="focus-timer__ring">
        <svg viewBox="0 0 140 140" aria-hidden="true">
          <circle className="focus-timer__track" cx="70" cy="70" r={radius} />
          <circle
            className="focus-timer__progress"
            cx="70"
            cy="70"
            r={radius}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        </svg>
        <div className="focus-timer__center">
          <span className="focus-timer__time">{formatClock(timer.remainingSeconds)}</span>
          <span className="focus-timer__label">{stateLabel}</span>
        </div>
      </div>

      <div className="focus-timer__controls">
        <button
          type="button"
          className="button button--primary"
          onClick={timer.running ? timer.pause : timer.start}
        >
          <Icon name={timer.running ? "pause" : "play"} size={16} />
          {timer.running
            ? "Pause"
            : timer.remainingSeconds === fullSeconds
              ? "Start"
              : "Resume"}
        </button>
        <button
          type="button"
          className="button button--ghost button--icon"
          onClick={timer.reset}
          aria-label="Reset timer"
          title="Reset timer"
        >
          <Icon name="reset" size={16} />
        </button>
      </div>
    </div>
  );
}
