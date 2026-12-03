import type { StudySession, TimerApi, View } from "../types";
import { formatMinutes, formatSessionTime } from "../lib/format";
import { presetById, presetSummary, type FocusTopic, type PomodoroPreset } from "../pomodoro/model";
import { AnimationAdapter } from "../character/AnimationAdapter";
import { FocusTimer } from "../components/FocusTimer";
import { Icon } from "../components/Icon";

export function FocusView({
  timer,
  intention,
  onIntentionChange,
  focusTopics,
  focusTopicId,
  onFocusTopicChange,
  presets,
  activePresetId,
  onSelectPreset,
  todaySessions,
  onNavigate,
}: {
  timer: TimerApi;
  intention: string;
  onIntentionChange: (value: string) => void;
  focusTopics: FocusTopic[];
  focusTopicId: string | null;
  onFocusTopicChange: (topicId: string | null) => void;
  presets: PomodoroPreset[];
  activePresetId: string;
  onSelectPreset: (presetId: string) => void;
  todaySessions: StudySession[];
  onNavigate: (view: View) => void;
}) {
  const activePreset = presetById(presets, activePresetId);
  const completion = timer.completion;
  const isBreak = timer.phase !== "focus";
  const sessionLocked = timer.running || timer.paused || Boolean(completion);

  const topicsBySubject = new Map<string, FocusTopic[]>();
  focusTopics.forEach((topic) => {
    const group = topicsBySubject.get(topic.subjectTitle) ?? [];
    group.push(topic);
    topicsBySubject.set(topic.subjectTitle, group);
  });

  const stageMood = completion
    ? "thinking"
    : timer.running
      ? isBreak
        ? "sleepy"
        : "encouraging"
      : timer.paused
        ? "thinking"
        : "idle";

  const quote = completion
    ? "That's the session. You decide what counts."
    : isBreak
      ? "Stretch, breathe, brag a little. The next round can wait."
      : timer.running
        ? "That's it! Keep swinging. I'm not blinking."
        : timer.paused
          ? "Catch your breath. The session isn't going anywhere."
          : "Point me at the hard part. I'll headbutt it first.";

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
              className={`live-pill ${
                timer.running ? "is-live" : timer.paused ? "is-paused" : ""
              }`}
            >
              {completion
                ? "WAITING"
                : timer.running
                  ? isBreak
                    ? "BREAK"
                    : "WATCHING"
                  : timer.paused
                    ? "PAUSED"
                    : "READY"}
            </span>
          </div>
          <AnimationAdapter
            className="focus-stage__character"
            mood={stageMood}
          />
          <div className="focus-stage__quote">
            <span>“</span>
            {quote}
          </div>
        </section>

        <section className="panel focus-console">
          <div className="focus-console__header">
            <span className="eyebrow">
              {isBreak ? "BREAK" : `ROUND ${timer.round}`}
            </span>
            <h2>
              {completion
                ? "You decide what counts."
                : timer.running
                  ? isBreak
                    ? "Recover loud."
                    : "Stay with it."
                  : timer.paused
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
              disabled={sessionLocked}
            />
          </label>

          <label className="intention-field">
            <span>Link a path topic · optional</span>
            <select
              className="intention-field__select"
              value={focusTopicId ?? ""}
              onChange={(event) =>
                onFocusTopicChange(event.target.value || null)
              }
              disabled={sessionLocked}
            >
              <option value="">No topic linked</option>
              {Array.from(topicsBySubject.entries()).map(
                ([subjectTitle, topics]) => (
                  <optgroup key={subjectTitle} label={subjectTitle}>
                    {topics.map((topic) => (
                      <option key={topic.id} value={topic.id}>
                        {topic.title}
                      </option>
                    ))}
                  </optgroup>
                ),
              )}
            </select>
          </label>

          <FocusTimer timer={timer} />

          <div className="focus-console__meta focus-console__meta--preset">
            <div>
              <span>Preset</span>
              <small>{presetSummary(activePreset)}</small>
            </div>
            <div className="focus-console__preset-actions">
              <select
                className="focus-preset-select"
                value={activePreset.id}
                onChange={(event) => onSelectPreset(event.target.value)}
                disabled={sessionLocked}
                aria-label="Pomodoro preset"
              >
                {presets.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() => onNavigate("settings")}
              >
                Edit
              </button>
            </div>
          </div>

          <p className="focus-console__hint">
            <Icon name="info" size={15} />
            The timer runs locally. Nothing is saved until you confirm the
            session.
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
            {formatMinutes(
              todaySessions.reduce(
                (total, session) => total + session.minutes,
                0,
              ),
            )}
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
                    {session.subjectTitle
                      ? `${session.subjectTitle} · `
                      : ""}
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
