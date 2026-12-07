import { useEffect, useState } from "react";
import { Icon } from "./Icon";

export type PendingSession = {
  minutes: number;
  label: string;
  topicId: string;
};

export function SessionConfirm({
  session,
  topics,
  onConfirm,
  onCancel,
}: {
  session: PendingSession;
  topics: { id: string; label: string }[];
  onConfirm: (topicId: string) => void;
  onCancel: () => void;
}) {
  const [topicId, setTopicId] = useState(session.topicId);

  useEffect(() => {
    setTopicId(session.topicId);
  }, [session]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onCancel]);

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div
        className="session-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="session-confirm-title"
      >
        <div className="session-modal__mark">
          <Icon name="target" size={22} />
        </div>
        <span className="eyebrow">ROUND COMPLETE</span>
        <h2 id="session-confirm-title">Log this one?</h2>
        <p>
          {session.minutes} minutes{ session.label ? ` · ${session.label}` : ""}.
          Nothing is logged until you say so.
        </p>

        <label className="pomodoro-field pomodoro-field--wide">
          <span>Link to a path topic (optional)</span>
          <select
            value={topicId}
            onChange={(event) => setTopicId(event.target.value)}
          >
            <option value="">No topic link</option>
            {topics.map((topic) => (
              <option key={topic.id} value={topic.id}>
                {topic.label}
              </option>
            ))}
          </select>
        </label>

        <div className="session-modal__actions">
          <button
            type="button"
            className="button button--primary"
            autoFocus
            onClick={() => onConfirm(topicId)}
          >
            <Icon name="check" size={16} />
            Log session
          </button>
          <button
            type="button"
            className="button button--ghost"
            onClick={onCancel}
          >
            Discard
          </button>
        </div>
        <p className="settings-hint">
          Discarding logs nothing. No penalty, no guilt copy, no streak debt.
        </p>
      </div>
    </div>
  );
}
