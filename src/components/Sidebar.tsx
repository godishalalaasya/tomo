import type { TimerApi, View } from "../types";
import { formatClock } from "../lib/format";
import { BoarMark } from "./BoarMark";
import { Icon, type IconName } from "./Icon";

const workspaceItems: { id: View; label: string; icon: IconName }[] = [
  { id: "today", label: "Today", icon: "sun" },
  { id: "focus", label: "Focus room", icon: "target" },
  { id: "schedule", label: "Schedule", icon: "calendar" },
  { id: "path", label: "Study path", icon: "map" },
];

const recordItems: { id: View; label: string; icon: IconName }[] = [
  { id: "log", label: "Study log", icon: "book" },
  { id: "progress", label: "Progress", icon: "chart" },
];

const systemItems: { id: View; label: string; icon: IconName }[] = [
  { id: "settings", label: "Settings", icon: "settings" },
];

export function Sidebar({
  view,
  onNavigate,
  timer,
  queuedAppearances,
}: {
  view: View;
  onNavigate: (view: View) => void;
  timer: TimerApi;
  queuedAppearances: number;
}) {
  const sessionActive = timer.running || timer.paused;

  function renderItems(items: typeof workspaceItems) {
    return items.map((item) => (
      <button
        key={item.id}
        type="button"
        className={`nav-item ${view === item.id ? "is-active" : ""}`}
        onClick={() => onNavigate(item.id)}
        aria-current={view === item.id ? "page" : undefined}
      >
        <span className="nav-item__icon">
          <Icon name={item.icon} size={18} />
        </span>
        <span>{item.label}</span>
        {item.id === "focus" && sessionActive ? (
          <span className={`nav-item__live ${timer.paused ? "is-paused" : ""}`}>
            {formatClock(timer.remainingSeconds)}
          </span>
        ) : null}
        {item.id === "schedule" && queuedAppearances > 0 ? (
          <span
            className="nav-item__live nav-item__live--quiet"
            title={`${queuedAppearances} quiet appearance${
              queuedAppearances === 1 ? "" : "s"
            } waiting`}
          >
            {queuedAppearances}
          </span>
        ) : null}
      </button>
    ));
  }

  return (
    <aside className="sidebar">
      <div className="sidebar__intro">
        <span className="eyebrow">WORKSPACE</span>
        <p>Loud encouragement. Zero guilt. One target at a time.</p>
      </div>

      <nav className="sidebar__nav" aria-label="Main navigation">
        <div className="nav-group">{renderItems(workspaceItems)}</div>
        <span className="nav-label">RECORDS</span>
        <div className="nav-group">{renderItems(recordItems)}</div>
        <span className="nav-label">SYSTEM</span>
        <div className="nav-group">{renderItems(systemItems)}</div>
      </nav>

      <div className="sidebar__footer">
        <div
          className={`companion-card ${timer.running ? "is-live" : timer.paused ? "is-paused" : ""}`}
        >
          <div className="companion-card__top">
            <span className="companion-card__mark">
              <BoarMark size={30} />
            </span>
            <span>
              <strong>
                {timer.running
                  ? timer.phase === "focus"
                    ? "IN THE ZONE"
                    : "ON A BREAK"
                  : timer.paused
                    ? "Holding the line"
                    : "Boar at your back"}
              </strong>
              <small>
                {sessionActive
                  ? `${formatClock(timer.remainingSeconds)} remaining`
                  : "Original troublemaker"}
              </small>
            </span>
          </div>
          <button type="button" onClick={() => onNavigate("focus")}>
            {timer.running
              ? "View focus room"
              : timer.paused
                ? "Return to session"
                : "Enter focus room"}
            <Icon name="arrow-right" size={14} />
          </button>
        </div>
        <div className="sidebar__signature">
          <span>Tomo v0.6.0</span>
          <span>Phase 4</span>
        </div>
      </div>
    </aside>
  );
}
