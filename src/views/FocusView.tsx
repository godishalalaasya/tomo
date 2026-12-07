import type { StudySession, TimerApi, View } from "../types";
import type { PomodoroPreset } from "../pomodoro/model";
import { formatMinutes, formatSessionTime } from "../lib/format";
import { AnimationAdapter } from "../character/AnimationAdapter";
import { FocusTimer } from "../components/FocusTimer";
import { Icon } from "../components/Icon";

export function FocusView({
  timer,
  presets,
  activePresetId,
  onPresetChange,
  topics,
  focusTopicId,
  onFocusTopicChange,
  intention,
  onIntentionChange,
  onSkip,
  onEndEarly,
  todaySessions,
  onNavigate,
}: {
  timer: TimerApi;
  presets: PomodoroPreset[];
  activePresetId: string;
  onPresetChange: (id: string) => void;
  topics: { id: string; label: string }[];
  focusTopicId: string;
  onFocusTopicChange: (id: string) => void;
  intention: string;
  onIntentionChange: (value: string) => void;
  onSkip: () => void;
  onEndEarly: () => void;
  todaySessions: StudySession[];
  onNavigate: (view: View) => void;
}) {
  const paused =
    !timer.running &&
    timer.remainingSeconds > 0 &&
    timer.remainingSeconds < timer.durationMinutes * 60;
  const onBreak = timer.phase !== "focus";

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
              {timer.running
                ? onBreak
                  ? "BREAK"
                  : "WATCHING"
                : paused
                  ? "PAUSED"
                  : "READY"}
            </span>
          </div>
          <AnimationAdapter
            className="focus-stage__character"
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
          <div className="focus-stage__quote">
            <span>“</span>
            {onBreak
              ? "Water. Shoulders down. Then we take the next hill."
              : timer.running
                ? "That’s it! Keep swinging. I’m not blinking."
                : paused
                  ? "Catch your breath. The session isn’t going anywhere."
                  : "Point me at the hard part. I’ll headbutt it first."}
          </div>
        </section>

        <section className="panel focus-console">
          <div className="focus-console__header">
            <span className="eyebrow">
              {onBreak ? "BREAK ROOM" : "SESSION"} · ROUND {timer.round}/
              {timer.roundsBeforeLongBreak}
            </span>
            <h2>
              {timer.running
                ? onBreak
                  ? "Breathe. Then back in."
                  : "Stay with it."
                : paused
                  ? "Take a breath."
                  : onBreak
                    ? "Break is ready."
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
              disabled={onBreak}
            />
          </label>

          <label className="intention-field">
            <span>Link to a path topic</span>
            <select
              value={focusTopicId}
              onChange={(event) => onFocusTopicChange(event.target.value)}
              disabled={onBreak}
            >
              <option value="">No topic link</option>
              {topics.map((topic) => (
                <option key={topic.id} value={topic.id}>
                  {topic.label}
                </option>
              ))}
            </select>
          </label>

          <FocusTimer timer={timer} />

          <div className="focus-pomodoro-actions">
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => timer.extend(5)}
            >
              <Icon name="plus" size={14} />
              +5 min
            </button>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={onSkip}
            >
              {onBreak ? "Skip break" : "Skip focus"}
            </button>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={onEndEarly}
            >
              End early
            </button>
          </div>

          <div className="focus-console__meta">
            <span>Preset</span>
            <select
              className="focus-preset-select"
              value={activePresetId}
              onChange={(event) => onPresetChange(event.target.value)}
              aria-label="Pomodoro preset"
            >
              {presets.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.name} · {preset.focusMinutes}/
                  {preset.shortBreakMinutes}
                </option>
              ))}
            </select>
          </div>

          <p className="focus-console__hint">
            <Icon name="info" size={15} />
            Pause, extend, skip, or end early — no penalty. A session is logged
            only after you confirm it.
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
                    {session.topicTitle ? ` · ${session.topicTitle}` : ""}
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
