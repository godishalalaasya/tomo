import type { StudySession, TimerApi, View } from "../types";
import { formatMinutes, formatSessionTime } from "../lib/format";
import { AnimationAdapter } from "../character/AnimationAdapter";
import { FocusTimer } from "../components/FocusTimer";
import { Icon } from "../components/Icon";

const durations = [25, 45, 60];

export function FocusView({
  timer,
  intention,
  onIntentionChange,
  onFocusMinutesChange,
  todaySessions,
  onNavigate,
}: {
  timer: TimerApi;
  intention: string;
  onIntentionChange: (value: string) => void;
  onFocusMinutesChange: (minutes: number) => void;
  todaySessions: StudySession[];
  onNavigate: (view: View) => void;
}) {
  const paused =
    !timer.running &&
    timer.remainingSeconds > 0 &&
    timer.remainingSeconds < timer.durationMinutes * 60;

  return (
    <div className="page page--focus">
      <header className="page-header">
        <div>
          <span className="eyebrow">FOCUS ROOM</span>
          <h1>
            One thing <em>at a time.</em>
          </h1>
          <p className="page-subtitle">
            Name the target. Start the clock. Tomo is already roaring.
          </p>
        </div>
        <button
          type="button"
          className="button button--ghost"
          onClick={() => onNavigate("today")}
        >
          <Icon name="arrow-right" size={16} className="icon-flip" />
          Back to today
        </button>
      </header>

      <div className="focus-layout">
        <section className="panel focus-stage">
          <div className="focus-stage__top">
            <span className="eyebrow">COMPANION</span>
            <span
              className={`live-pill ${timer.running ? "is-live" : paused ? "is-paused" : ""}`}
            >
              {timer.running ? "WATCHING" : paused ? "PAUSED" : "READY"}
            </span>
          </div>
          <AnimationAdapter
            className="focus-stage__character"
            mood={timer.running ? "encouraging" : paused ? "thinking" : "idle"}
          />
          <div className="focus-stage__quote">
            <span>“</span>
            {timer.running
              ? "That’s it! Keep swinging. I’m not blinking."
              : paused
                ? "Catch your breath. The session isn’t going anywhere."
                : "Point me at the hard part. I’ll headbutt it first."}
          </div>
        </section>

        <section className="panel focus-console">
          <div className="focus-console__header">
            <span className="eyebrow">SESSION</span>
            <h2>
              {timer.running
                ? "Stay with it."
                : paused
                  ? "Take a breath."
                  : "Pick your target."}
            </h2>
          </div>

          <label className="intention-field">
            <span>What are you working on?</span>
            <input
              value={intention}
              onChange={(event) => onIntentionChange(event.target.value)}
              placeholder="e.g. finish the Python list exercises"
              maxLength={120}
            />
          </label>

          <FocusTimer timer={timer} />

          <div className="focus-console__meta">
            <span>Session length</span>
            <div className="segmented">
              {durations.map((minutes) => (
                <button
                  key={minutes}
                  type="button"
                  className={timer.durationMinutes === minutes ? "is-active" : ""}
                  onClick={() => onFocusMinutesChange(minutes)}
                >
                  {minutes}m
                </button>
              ))}
            </div>
          </div>

          <p className="focus-console__hint">
            <Icon name="info" size={15} />
            The timer runs locally. Nothing is uploaded.
          </p>
        </section>
      </div>

      <section className="panel session-strip">
        <div className="panel__header">
          <div>
            <span className="eyebrow">TODAY'S SESSIONS</span>
            <h2>Loud wins</h2>
          </div>
          <span className="count-badge">
            {formatMinutes(todaySessions.reduce((total, session) => total + session.minutes, 0))}
          </span>
        </div>
        {todaySessions.length === 0 ? (
          <div className="empty-state empty-state--inline">
            <Icon name="clock" size={20} />
            <p>No victories logged yet. The first one is right there.</p>
          </div>
        ) : (
          <div className="session-strip__list">
            {todaySessions.map((session) => (
              <div key={session.id} className="session-chip">
                <span className="session-chip__dot" />
                <div>
                  <strong>{session.label || "Focus session"}</strong>
                  <small>
                    {formatSessionTime(session.date)} · {session.minutes} min
                  </small>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
