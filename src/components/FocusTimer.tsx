import type { TimerApi } from "../types";
import { formatClock, minuteLabel } from "../lib/format";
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
  const isBreak = timer.phase !== "focus";
  const completion = timer.completion;
  const stateLabel = completion
    ? "Awaiting your call"
    : timer.running
      ? isBreak
        ? "On break"
        : "Focusing"
      : timer.paused
        ? "Paused"
        : isBreak
          ? "Break ready"
          : `${timer.durationMinutes} min`;
  const phaseLabel = isBreak
    ? timer.phaseLabel
    : `Round ${timer.round} of ${timer.roundsBeforeLongBreak}`;

  return (
    <div
      className={`focus-timer focus-timer--${variant} ${
        isBreak ? "focus-timer--break" : ""
      }`}
    >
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
          <span className="focus-timer__phase">{phaseLabel}</span>
          <span className="focus-timer__time">
            {formatClock(timer.remainingSeconds)}
          </span>
          <span className="focus-timer__label">{stateLabel}</span>
        </div>
      </div>

      {completion ? (
        <div className="focus-timer__confirm">
          <p>
            <strong>{minuteLabel(completion.minutes)} done.</strong>{" "}
            <span>Log it when you're ready. Nothing is saved yet.</span>
          </p>
          <div className="focus-timer__controls">
            <button
              type="button"
              className="button button--primary"
              onClick={timer.confirmCompletion}
            >
              <Icon name="check" size={16} />
              Log session
            </button>
            <button
              type="button"
              className="button button--ghost"
              onClick={timer.cancelCompletion}
            >
              Don't log
            </button>
          </div>
        </div>
      ) : (
        <div className="focus-timer__controls">
          <button
            type="button"
            className="button button--primary"
            onClick={timer.running ? timer.pause : timer.start}
          >
            <Icon name={timer.running ? "pause" : "play"} size={16} />
            {timer.running
              ? "Pause"
              : isBreak
                ? timer.paused
                  ? "Resume break"
                  : "Start break"
                : timer.paused
                  ? "Resume"
                  : "Start"}
          </button>

          {!isBreak && (timer.running || timer.paused) ? (
            <button
              type="button"
              className="button button--ghost"
              onClick={timer.extend}
            >
              +5 min
            </button>
          ) : null}

          {isBreak ? (
            <button
              type="button"
              className="button button--ghost"
              onClick={timer.skipBreak}
            >
              Skip break
            </button>
          ) : (timer.running || timer.paused) ? (
            <button
              type="button"
              className="button button--ghost"
              onClick={timer.endEarly}
            >
              End early
            </button>
          ) : null}

          {variant === "large" && (timer.running || timer.paused || isBreak) ? (
            <button
              type="button"
              className="button button--ghost button--icon"
              onClick={timer.reset}
              aria-label="Reset timer"
              title="Reset timer"
            >
              <Icon name="reset" size={16} />
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}
