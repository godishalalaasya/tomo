import type { Settings, StudySession } from "../types";
import { formatMinutes, getWeekDays, localDateKey } from "../lib/format";
import { Icon } from "../components/Icon";

export function ProgressView({
  sessions,
  settings,
}: {
  sessions: StudySession[];
  settings: Settings;
}) {
  const weekDays = getWeekDays(7);
  const byDay = new Map<string, number>();
  sessions.forEach((session) => {
    const key = localDateKey(new Date(session.date));
    byDay.set(key, (byDay.get(key) ?? 0) + session.minutes);
  });

  const weekMinutes = weekDays.reduce((total, day) => total + (byDay.get(day.key) ?? 0), 0);
  const maxMinutes = Math.max(1, ...weekDays.map((day) => byDay.get(day.key) ?? 0));
  const bestDay = weekDays.reduce(
    (best, day) => {
      const minutes = byDay.get(day.key) ?? 0;
      return minutes > best.minutes ? { label: day.label, minutes } : best;
    },
    { label: "—", minutes: 0 },
  );
  const goalDays = weekDays.filter(
    (day) => (byDay.get(day.key) ?? 0) >= settings.dailyGoal,
  ).length;

  return (
    <div className="page page--progress">
      <header className="page-header">
        <div>
          <span className="eyebrow">PROGRESS</span>
          <h1>
            The mountain is <em>moving.</em>
          </h1>
          <p className="page-subtitle">
            No guilt. No streak worship. Just proof that the work is stacking up.
          </p>
        </div>
      </header>

      <div className="summary-grid">
        <div className="summary-card">
          <span>This week</span>
          <strong>{formatMinutes(weekMinutes)}</strong>
          <small>focused time</small>
        </div>
        <div className="summary-card">
          <span>Daily average</span>
          <strong>{formatMinutes(Math.round(weekMinutes / 7))}</strong>
          <small>over 7 days</small>
        </div>
        <div className="summary-card">
          <span>Best day</span>
          <strong>{bestDay.minutes ? bestDay.label : "—"}</strong>
          <small>{bestDay.minutes ? formatMinutes(bestDay.minutes) : "no data yet"}</small>
        </div>
      </div>

      <div className="progress-layout">
        <section className="panel chart-panel">
          <div className="panel__header">
            <div>
              <span className="eyebrow">LAST 7 DAYS</span>
              <h2>Focus rhythm</h2>
            </div>
            <span className="chart-panel__goal">
              <Icon name="target" size={15} />
              {settings.dailyGoal}m goal
            </span>
          </div>

          <div className="chart" aria-label="Focus minutes over the last seven days">
            {weekDays.map((day) => {
              const minutes = byDay.get(day.key) ?? 0;
              const height = minutes ? Math.max(8, Math.round((minutes / maxMinutes) * 100)) : 4;
              return (
                <div key={day.key} className="chart__day">
                  <span className="chart__value">{minutes ? `${minutes}m` : ""}</span>
                  <div className="chart__track">
                    <span
                      className={`chart__bar ${minutes >= settings.dailyGoal ? "is-goal" : ""} ${minutes ? "" : "is-empty"}`}
                      style={{ height: `${height}%` }}
                    />
                  </div>
                  <span className="chart__label">{day.label}</span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="panel rhythm-panel">
          <span className="eyebrow">RHYTHM</span>
          <h2>Daily goal</h2>
          <div className="rhythm-ring">
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <circle cx="60" cy="60" r="50" className="rhythm-ring__track" />
              <circle
                cx="60"
                cy="60"
                r="50"
                className="rhythm-ring__progress"
                strokeDasharray={2 * Math.PI * 50}
                strokeDashoffset={
                  2 * Math.PI * 50 * (1 - Math.min(1, weekMinutes / (settings.dailyGoal * 7)))
                }
              />
            </svg>
            <div>
              <strong>{goalDays}</strong>
              <span>goal days</span>
            </div>
          </div>
          <p>
            {weekMinutes === 0
              ? "First session starts the chart. Tomo will bring the fireworks."
              : `${formatMinutes(weekMinutes)} this week. The rhythm is already forming.`}
          </p>
          <div className="rhythm-panel__foot">
            <Icon name="leaf" size={16} />
            <span>Momentum over perfection.</span>
          </div>
        </section>
      </div>
    </div>
  );
}
