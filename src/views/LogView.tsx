import type { StudySession, View } from "../types";
import { formatMinutes, formatSessionDate, formatSessionTime } from "../lib/format";
import { BoarMark } from "../components/BoarMark";
import { Icon } from "../components/Icon";

export function LogView({
  sessions,
  onNavigate,
}: {
  sessions: StudySession[];
  onNavigate: (view: View) => void;
}) {
  const totalMinutes = sessions.reduce((total, session) => total + session.minutes, 0);
  const average = sessions.length ? Math.round(totalMinutes / sessions.length) : 0;

  return (
    <div className="page page--log">
      <header className="page-header">
        <div>
          <span className="eyebrow">STUDY LOG</span>
          <h1>
            Proof of <em>loud effort.</em>
          </h1>
          <p className="page-subtitle">
            Every finished session is a hit on the mountain. Stack them up.
          </p>
        </div>
        <button
          type="button"
          className="button button--primary"
          onClick={() => onNavigate("focus")}
        >
          <Icon name="plus" size={16} />
          New session
        </button>
      </header>

      <div className="summary-grid">
        <div className="summary-card">
          <span>Sessions</span>
          <strong>{sessions.length}</strong>
          <small>all time</small>
        </div>
        <div className="summary-card">
          <span>Total focus</span>
          <strong>{formatMinutes(totalMinutes)}</strong>
          <small>all time</small>
        </div>
        <div className="summary-card">
          <span>Average</span>
          <strong>{average ? `${average}m` : "—"}</strong>
          <small>per session</small>
        </div>
      </div>

      <section className="panel log-panel">
        <div className="panel__header">
          <div>
            <span className="eyebrow">RECENT SESSIONS</span>
            <h2>Study history</h2>
          </div>
          <span className="count-badge">{sessions.length}</span>
        </div>

        {sessions.length === 0 ? (
          <div className="empty-state empty-state--log">
            <span className="empty-state__mark">
              <BoarMark size={52} />
            </span>
            <h3>No sessions yet.</h3>
            <p>Good. The first victory is still undefeated. Take it down in 25 minutes.</p>
            <button
              type="button"
              className="button button--primary"
              onClick={() => onNavigate("focus")}
            >
              Enter focus room
              <Icon name="arrow-right" size={16} />
            </button>
          </div>
        ) : (
          <div className="log-table">
            <div className="log-table__head">
              <span>Session</span>
              <span>Date</span>
              <span>Time</span>
              <span>Focus</span>
            </div>
            {sessions.map((session) => (
              <div key={session.id} className="log-table__row">
                <span className="log-table__title">
                  <span className="session-chip__dot" />
                  <span>
                    {session.label || "Focus session"}
                    {session.topicTitle ? (
                      <small className="log-table__topic">
                        {session.topicTitle}
                      </small>
                    ) : null}
                  </span>
                </span>
                <span>{formatSessionDate(session.date)}</span>
                <span>{formatSessionTime(session.date)}</span>
                <span className="log-table__minutes">{session.minutes} min</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
