import { useEffect, useState, type FormEvent } from "react";
import {
  DEFAULT_SCHEDULE_DAYS,
  daysLabel,
  nextOccurrence,
  parseScheduleTime,
  queueReasonCopy,
  type AppearanceSchedule,
  type QueuedAppearance,
  type ScheduleAction,
} from "../schedule/model";
import { presetById, type PomodoroPreset } from "../pomodoro/model";
import { Icon } from "../components/Icon";

export type ScheduleDraft = {
  id: string | null;
  title: string;
  message: string;
  time: string;
  days: number[];
  action: ScheduleAction;
  presetId: string | null;
  enabled: boolean;
};

const DAY_OPTIONS = [
  { value: 1, label: "M", name: "Monday" },
  { value: 2, label: "T", name: "Tuesday" },
  { value: 3, label: "W", name: "Wednesday" },
  { value: 4, label: "T", name: "Thursday" },
  { value: 5, label: "F", name: "Friday" },
  { value: 6, label: "S", name: "Saturday" },
  { value: 0, label: "S", name: "Sunday" },
];

const ACTION_OPTIONS: {
  value: ScheduleAction;
  label: string;
  description: string;
}[] = [
  {
    value: "show",
    label: "Show Tomo",
    description: "A quiet hello. No prompt, no start.",
  },
  {
    value: "prompt",
    label: "Show a prompt",
    description: "Your message appears with an optional focus-room shortcut.",
  },
  {
    value: "pomodoro",
    label: "Offer a Pomodoro",
    description: "Suggests a preset. You still press Start.",
  },
];

function blankDraft(presets: PomodoroPreset[]): ScheduleDraft {
  return {
    id: null,
    title: "",
    message: "",
    time: "18:00",
    days: [...DEFAULT_SCHEDULE_DAYS],
    action: "prompt",
    presetId: presets[0]?.id ?? null,
    enabled: true,
  };
}

function draftFromSchedule(schedule: AppearanceSchedule): ScheduleDraft {
  return {
    id: schedule.id,
    title: schedule.title,
    message: schedule.message,
    time: schedule.time,
    days: [...schedule.days],
    action: schedule.action,
    presetId: schedule.presetId,
    enabled: schedule.enabled,
  };
}

function nextLabel(schedule: AppearanceSchedule): string {
  const next = nextOccurrence(schedule, new Date());
  if (!next) return "Paused";
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(next);
}

function actionLabel(schedule: AppearanceSchedule, presets: PomodoroPreset[]) {
  if (schedule.action === "pomodoro") {
    return `Offers ${presetById(presets, schedule.presetId ?? "").name}`;
  }
  return schedule.action === "prompt" ? "Shows a prompt" : "Shows Tomo";
}

export function ScheduleView({
  schedules,
  presets,
  queuedAppearance,
  budgetSpent,
  budget,
  onSave,
  onDelete,
  onToggle,
  onDismissQueued,
  onOpenQueued,
  onNavigate,
}: {
  schedules: AppearanceSchedule[];
  presets: PomodoroPreset[];
  queuedAppearance: QueuedAppearance | null;
  budgetSpent: number;
  budget: number;
  onSave: (draft: ScheduleDraft) => void;
  onDelete: (scheduleId: string) => void;
  onToggle: (scheduleId: string, enabled: boolean) => void;
  onDismissQueued: () => void;
  onOpenQueued: () => void;
  onNavigate: (view: "settings" | "focus") => void;
}) {
  const [draft, setDraft] = useState<ScheduleDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ordered = [...schedules].sort((a, b) => a.time.localeCompare(b.time));
  const remaining = Math.max(0, budget - budgetSpent);

  useEffect(() => {
    if (!draft) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setDraft(null);
      setError(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [draft]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;
    const title = draft.title.trim();
    if (!title) {
      setError("Give this appearance a short name.");
      return;
    }
    if (parseScheduleTime(draft.time) === null) {
      setError("Use a valid 24-hour time, like 18:00.");
      return;
    }
    if (draft.days.length === 0) {
      setError("Choose at least one day.");
      return;
    }
    onSave({ ...draft, title });
    setDraft(null);
    setError(null);
  }

  function toggleDay(day: number) {
    if (!draft) return;
    setDraft({
      ...draft,
      days: draft.days.includes(day)
        ? draft.days.filter((item) => item !== day)
        : [...draft.days, day].sort((a, b) => a - b),
    });
  }

  return (
    <div className="page page--schedule">
      <header className="page-header">
        <div>
          <span className="eyebrow">SCHEDULE</span>
          <h1>
            A time to <em>show up.</em>
          </h1>
          <p className="page-subtitle">
            Tomo can offer a nudge or a preset. You still choose every start.
          </p>
        </div>
        <button
          type="button"
          className="button button--primary"
          onClick={() => {
            setError(null);
            setDraft(blankDraft(presets));
          }}
        >
          <Icon name="plus" size={16} />
          New appearance
        </button>
      </header>

      {queuedAppearance ? (
        <section className="panel schedule-queue">
          <div className="panel__header">
            <div>
              <span className="eyebrow">WAITING QUIETLY</span>
              <h2>
                {queuedAppearance.count > 1
                  ? `${queuedAppearance.count} appearances held back`
                  : "One appearance held back"}
              </h2>
            </div>
            <span className="count-badge">{queuedAppearance.count}</span>
          </div>
          <div className="schedule-queue__body">
            <span className="schedule-queue__dot" />
            <div>
              <strong>{queuedAppearance.schedule.title}</strong>
              <p>{queueReasonCopy(queuedAppearance.reason)}</p>
              {queuedAppearance.schedule.message ? (
                <small>{queuedAppearance.schedule.message}</small>
              ) : null}
            </div>
          </div>
          <div className="schedule-queue__actions">
            <button
              type="button"
              className="button button--primary button--small"
              onClick={onOpenQueued}
            >
              Open quietly
            </button>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={onDismissQueued}
            >
              Dismiss
            </button>
          </div>
        </section>
      ) : null}

      <div className="schedule-layout">
        <section className="panel schedule-list-panel">
          <div className="panel__header">
            <div>
              <span className="eyebrow">APPEARANCES</span>
              <h2>On the calendar</h2>
            </div>
            <span className="count-badge">{schedules.length}</span>
          </div>

          {ordered.length === 0 ? (
            <div className="empty-state empty-state--inline schedule-empty">
              <Icon name="calendar" size={22} />
              <p>
                No appearances yet. Pick a time and Tomo will wait for it
                quietly.
              </p>
            </div>
          ) : (
            <div className="schedule-list">
              {ordered.map((schedule) => (
                <div
                  key={schedule.id}
                  className={`schedule-row ${schedule.enabled ? "" : "is-off"}`}
                >
                  <div className="schedule-row__time">
                    <strong>{schedule.time}</strong>
                    <small>{daysLabel(schedule.days)}</small>
                  </div>
                  <div className="schedule-row__body">
                    <strong>{schedule.title}</strong>
                    <small>{actionLabel(schedule, presets)}</small>
                    {schedule.message ? <p>{schedule.message}</p> : null}
                  </div>
                  <div className="schedule-row__meta">
                    <span>{nextLabel(schedule)}</span>
                    <div className="schedule-row__actions">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={schedule.enabled}
                        aria-label={`${schedule.enabled ? "Disable" : "Enable"} ${schedule.title}`}
                        className={`toggle toggle--small ${schedule.enabled ? "is-on" : ""}`}
                        onClick={() => onToggle(schedule.id, !schedule.enabled)}
                      >
                        <span />
                      </button>
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() => {
                          setError(null);
                          setDraft(draftFromSchedule(schedule));
                        }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="button button--ghost button--small button--icon"
                        aria-label={`Delete ${schedule.title}`}
                        title={`Delete ${schedule.title}`}
                        onClick={() => {
                          if (
                            window.confirm(
                              `Delete "${schedule.title}"? Existing sessions and logs stay.`,
                            )
                          ) {
                            onDelete(schedule.id);
                          }
                        }}
                      >
                        <Icon name="trash" size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <aside className="panel schedule-side">
          <div className="panel__header">
            <div>
              <span className="eyebrow">RULES</span>
              <h2>Quiet by default</h2>
            </div>
            <Icon name="shield" size={18} className="panel__spark" />
          </div>
          <div className="schedule-rule">
            <strong>No auto-start</strong>
            <p>
              A schedule can show Tomo, show a prompt, or offer a preset. It
              never starts a session.
            </p>
          </div>
          <div className="schedule-rule">
            <strong>Visibility wins</strong>
            <p>
              In “Only when I call him” mode, an appearance becomes a quiet
              indicator instead of showing the window.
            </p>
          </div>
          <div className="schedule-rule">
            <strong>One quiet note</strong>
            <p>
              Focus, fullscreen, quiet hours, DND, system idle, and compact mode
              hold an appearance. Several held appearances become one note, not
              a pile.
            </p>
          </div>
          <div className="schedule-budget">
            <span>Proactive budget</span>
            <strong>
              {remaining} / {budget}
            </strong>
            <small>
              {budget === 0
                ? "Set a budget above zero in Settings to let scheduled appearances surface."
                : `${budgetSpent} used today. Schedules share this budget with long-idle stunts.`}
            </small>
          </div>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => onNavigate("settings")}
          >
            <Icon name="settings" size={14} />
            Open quiet-hours settings
          </button>
        </aside>
      </div>

      {draft ? (
        <div
          className="schedule-editor-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target !== event.currentTarget) return;
            setDraft(null);
            setError(null);
          }}
        >
          <section
            className="panel schedule-editor"
            role="dialog"
            aria-modal="true"
            aria-labelledby="schedule-editor-title"
          >
            <div className="panel__header">
              <div>
                <span className="eyebrow">
                  {draft.id ? "EDIT APPEARANCE" : "NEW APPEARANCE"}
                </span>
                <h2 id="schedule-editor-title">
                  {draft.id ? "Adjust the moment" : "Pick a moment"}
                </h2>
              </div>
              <button
                type="button"
                className="button button--ghost button--icon"
                onClick={() => {
                  setDraft(null);
                  setError(null);
                }}
                aria-label="Close schedule editor"
              >
                <Icon name="x" size={14} />
              </button>
            </div>

            <form className="schedule-form" onSubmit={submit}>
              <label className="schedule-field">
                <span>Name</span>
                <input
                  autoFocus
                  value={draft.title}
                  onChange={(event) =>
                    setDraft({ ...draft, title: event.target.value })
                  }
                  placeholder="6 PM study session"
                  maxLength={80}
                />
              </label>

              <label className="schedule-field">
                <span>Message · optional</span>
                <textarea
                  value={draft.message}
                  onChange={(event) =>
                    setDraft({ ...draft, message: event.target.value })
                  }
                  placeholder="One honest session. Then you're free."
                  maxLength={240}
                  rows={3}
                />
              </label>

              <div className="schedule-form__row">
                <label className="schedule-field schedule-field--time">
                  <span>Time</span>
                  <input
                    type="time"
                    value={draft.time}
                    onChange={(event) =>
                      setDraft({ ...draft, time: event.target.value })
                    }
                  />
                </label>
                <div className="schedule-field">
                  <span>Days</span>
                  <div className="day-picker" role="group" aria-label="Days">
                    {DAY_OPTIONS.map((day, index) => {
                      const checked = draft.days.includes(day.value);
                      return (
                        <button
                          key={`${day.value}-${index}`}
                          type="button"
                          role="checkbox"
                          aria-checked={checked}
                          aria-label={day.name}
                          className={`day-pill ${checked ? "is-active" : ""}`}
                          onClick={() => toggleDay(day.value)}
                        >
                          {day.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="schedule-field">
                <span>What happens</span>
                <div className="schedule-action-grid" role="radiogroup">
                  {ACTION_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={draft.action === option.value}
                      className={`schedule-action ${
                        draft.action === option.value ? "is-active" : ""
                      }`}
                      onClick={() =>
                        setDraft({
                          ...draft,
                          action: option.value,
                          presetId:
                            option.value === "pomodoro"
                              ? draft.presetId ?? presets[0]?.id ?? null
                              : draft.presetId,
                        })
                      }
                    >
                      <strong>{option.label}</strong>
                      <small>{option.description}</small>
                    </button>
                  ))}
                </div>
              </div>

              {draft.action === "pomodoro" ? (
                <label className="schedule-field">
                  <span>Preset to offer</span>
                  <select
                    className="intention-field__select"
                    value={draft.presetId ?? presets[0]?.id ?? ""}
                    onChange={(event) =>
                      setDraft({ ...draft, presetId: event.target.value })
                    }
                  >
                    {presets.map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.name} · {preset.focusMinutes} min focus
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}

              {error ? (
                <p className="setting-error" role="alert">
                  {error}
                </p>
              ) : null}

              <div className="schedule-editor__actions">
                <button type="submit" className="button button--primary">
                  {draft.id ? "Save appearance" : "Create appearance"}
                </button>
                <button
                  type="button"
                  className="button button--ghost"
                  onClick={() => {
                    setDraft(null);
                    setError(null);
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}
    </div>
  );
}
