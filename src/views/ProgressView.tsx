import type { Settings, StudySession, View } from "../types";
import type { Growth, StudyPath } from "../path/model";
import {
  LOOKS,
  completionPoints,
  nextRankProgress,
  pathStats,
  rankForPoints,
} from "../path/model";
import { formatMinutes, getWeekDays, localDateKey } from "../lib/format";
import { BoarMark } from "../components/BoarMark";
import { Icon } from "../components/Icon";

export function ProgressView({
  sessions,
  settings,
  path,
  growth,
  onNavigate,
}: {
  sessions: StudySession[];
  settings: Settings;
  path: StudyPath;
  growth: Growth;
  onNavigate: (view: View) => void;
}) {
  const points = completionPoints(path);
  const rank = rankForPoints(points);
  const rankProgress = nextRankProgress(points);
  const stats = pathStats(path);
  const activeLook = LOOKS.find((look) => look.id === growth.activeLook) ?? LOOKS[0];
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

      <section className="rank-banner rank-banner--progress">
        <span className="rank-banner__mark">
          <BoarMark size={46} />
        </span>
        <div className="rank-banner__identity">
          <span className="eyebrow">CURRENT RANK</span>
          <h2>{rank.name}</h2>
          <p>{rank.motto}</p>
        </div>
        <div className="rank-banner__progress">
          <div className="rank-banner__line">
            <span>{points} points</span>
            <span>
              {rankProgress.next
                ? `${rankProgress.pointsToNext} to ${rankProgress.next.name}`
                : "Top rank reached"}
            </span>
          </div>
          <div className="progress-bar" aria-hidden="true">
            <span
              style={{ width: `${Math.round(rankProgress.progress * 100)}%` }}
            />
          </div>
          <small>
            {stats.doneTopics}/{stats.topics} topics ·{" "}
            {stats.doneMilestones}/{stats.milestones} milestones · wearing{" "}
            {activeLook.name} · no decay
          </small>
        </div>
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={() => onNavigate("path")}
        >
          Open path
          <Icon name="arrow-right" size={14} />
        </button>
      </section>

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
