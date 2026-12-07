import type { StudySession, Task, TimerApi, View } from "../types";
import type { PathSubject } from "../path/model";
import { formatMinutes } from "../lib/format";
import { FocusTimer } from "../components/FocusTimer";
import { Icon, type IconName } from "../components/Icon";
import { TaskList } from "../components/TaskList";
import { AnimationAdapter } from "../character/AnimationAdapter";

function StatCard({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: IconName;
}) {
  return (
    <div className="stat-card">
      <span className="stat-card__icon">
        <Icon name={icon} size={17} />
      </span>
      <div>
        <span className="stat-card__label">{label}</span>
        <strong>{value}</strong>
        <small>{detail}</small>
      </div>
    </div>
  );
}

export function TodayView({
  greeting,
  dateLabel,
  timer,
  tasks,
  sessions,
  todayFocus,
  dailyGoal,
  pathSubjects,
  onStartFocus,
  onNavigate,
  onToggleTask,
  onAddTask,
  onRemoveTask,
}: {
  greeting: string;
  dateLabel: string;
  timer: TimerApi;
  tasks: Task[];
  sessions: StudySession[];
  todayFocus: number;
  dailyGoal: number;
  pathSubjects: PathSubject[];
  onStartFocus: () => void;
  onNavigate: (view: View) => void;
  onToggleTask: (id: string) => void;
  onAddTask: (title: string, subject: string) => void;
  onRemoveTask: (id: string) => void;
}) {
  const tasksDone = tasks.filter((task) => task.done).length;
  const dailyProgress = Math.min(100, Math.round((todayFocus / dailyGoal) * 100));
  const timerPaused =
    !timer.running &&
    timer.remainingSeconds > 0 &&
    timer.remainingSeconds < timer.durationMinutes * 60;
  const onBreak = timer.phase !== "focus";
  const domainCounts = pathSubjects.slice(0, 6).map((subject) => ({
    domain: subject.title,
    accent: subject.accent,
    count: subject.topics.length,
  }));

  return (
    <div className="page page--today">
      <header className="page-header">
        <div>
          <span className="eyebrow">TODAY · {dateLabel}</span>
          <h1>
            {greeting}, <em>Laasya.</em>
          </h1>
          <p className="page-subtitle">
            Tomo is awake and taking this personally. Pick a target and charge.
          </p>
        </div>
        <button type="button" className="button button--primary" onClick={onStartFocus}>
          <Icon name="target" size={17} />
          Start focus
        </button>
      </header>

      <div className="dashboard-grid">
        <section className="hero-panel">
          <div className="hero-panel__sun" aria-hidden="true" />
          <div className="hero-panel__copy">
            <span className="hero-kicker">
              <span className="hero-kicker__line" />
              BOAR-MASK TRAINING PARTNER
            </span>
            <h2>
              Bring the work.
              <br />
              Tomo brings the <em>horns.</em>
            </h2>
            <p>
              No streaks. No guilt. Just loud, ridiculous confidence and one
              honest session at a time. Tomo will handle the hype.
            </p>
            <div className="hero-panel__actions">
              <button type="button" className="button button--primary" onClick={onStartFocus}>
                Enter focus room
                <Icon name="arrow-right" size={16} />
              </button>
              <button
                type="button"
                className="button button--ghost"
                onClick={() => onNavigate("log")}
              >
                View study log
              </button>
            </div>
            <div className="hero-panel__quote">
              “You bring the brains. I bring the horns.”
            </div>
          </div>
          <div className="hero-panel__character">
            <AnimationAdapter mood="happy" />
          </div>
        </section>

        <div className="dashboard-side">
          <section className="panel focus-card">
            <div className="panel__header">
              <div>
                <span className="eyebrow">FOCUS</span>
                <h2>One clean win</h2>
              </div>
              <span
                className={`live-pill ${timer.running ? "is-live" : timerPaused ? "is-paused" : ""}`}
              >
                {timer.running
                  ? onBreak
                    ? "BREAK"
                    : "LIVE"
                  : timerPaused
                    ? "PAUSED"
                    : "READY"}
              </span>
            </div>
            <FocusTimer timer={timer} variant="compact" />
            <div className="focus-card__footer">
              <span>Today</span>
              <strong>{formatMinutes(todayFocus)}</strong>
              <span>of {formatMinutes(dailyGoal)}</span>
            </div>
            <div className="progress-bar" aria-hidden="true">
              <span style={{ width: `${dailyProgress}%` }} />
            </div>
          </section>

          <div className="stat-grid">
            <StatCard
              label="Tasks done"
              value={`${tasksDone}/${tasks.length}`}
              detail="small steps"
              icon="check"
            />
            <StatCard
              label="Sessions"
              value={String(sessions.length)}
              detail="all time"
              icon="clock"
            />
          </div>
        </div>
      </div>

      <div className="dashboard-lower">
        <TaskList
          tasks={tasks}
          subjects={pathSubjects.map((subject) => subject.title)}
          onToggle={onToggleTask}
          onAdd={onAddTask}
          onRemove={onRemoveTask}
        />

        <section className="panel path-panel">
          <div className="panel__header">
            <div>
              <span className="eyebrow">STUDY PATH</span>
              <h2>Your domains</h2>
            </div>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => onNavigate("path")}
            >
              Open path
              <Icon name="arrow-right" size={14} />
            </button>
          </div>
          <div className="domain-list">
            {domainCounts.length === 0 ? (
              <p className="path-note__empty">
                The path is empty. Open it and add your first subject.
              </p>
            ) : (
              domainCounts.map(({ domain, count, accent }) => (
                <div key={domain} className="domain-row">
                  <span className={`domain-dot path-accent-${accent}`} />
                  <span>{domain}</span>
                  <small>
                    {count
                      ? `${count} topic${count === 1 ? "" : "s"}`
                      : "open"}
                  </small>
                </div>
              ))
            )}
          </div>
          <div className="path-note">
            <Icon name="leaf" size={18} />
            <p>
              Pick one domain. Give it 25 honest minutes. Tomo will brag about
              it for the rest of the day.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
