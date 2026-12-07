import { useState, type FormEvent } from "react";
import {
  MAX_SCHEDULES,
  WEEKDAYS,
  describeDays,
  normalizeSchedule,
  scheduleActionLabel,
  type ScheduleAction,
  type ScheduleEntry,
} from "../schedule/model";
import type { PomodoroPreset } from "../pomodoro/model";
import { makeId } from "../lib/format";
import { Icon } from "./Icon";

type Draft = Omit<ScheduleEntry, "id">;

const allDays = [0, 1, 2, 3, 4, 5, 6];

function emptyDraft(presetId: string): Draft {
  return {
    label: "",
    time: "18:00",
    days: [...allDays],
    action: "prompt",
    message: "Ready for a clean round?",
    presetId,
    enabled: true,
    lastFiredKey: "",
  };
}

export function ScheduleSettings({
  schedules,
  presets,
  onSchedulesChange,
}: {
  schedules: ScheduleEntry[];
  presets: PomodoroPreset[];
  onSchedulesChange: (next: ScheduleEntry[]) => void;
}) {
  const defaultPresetId = presets[0]?.id ?? "";
  const [draft, setDraft] = useState<Draft>(() => emptyDraft(defaultPresetId));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const patch = (next: Partial<Draft>) =>
    setDraft((current) => ({ ...current, ...next }));

  const reset = () => {
    setDraft(emptyDraft(defaultPresetId));
    setEditingId(null);
    setError(null);
  };

  const startEdit = (entry: ScheduleEntry) => {
    const { id, ...rest } = entry;
    setEditingId(id);
    setDraft(rest);
    setError(null);
  };

  const toggleDay = (day: number) => {
    setDraft((current) => ({
      ...current,
      days: current.days.includes(day)
        ? current.days.filter((value) => value !== day)
        : [...current.days, day].sort((a, b) => a - b),
    }));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!draft.label.trim()) {
      setError("Give the appearance a short name first.");
      return;
    }
    if (draft.days.length === 0) {
      setError("Pick at least one day, or disable the schedule.");
      return;
    }
    if (editingId === null && schedules.length >= MAX_SCHEDULES) {
      setError(`Tomo can hold ${MAX_SCHEDULES} schedules at once.`);
      return;
    }

    const entry = normalizeSchedule({
      ...draft,
      id: editingId ?? makeId("schedule"),
    });
    onSchedulesChange(
      editingId
        ? schedules.map((item) => (item.id === editingId ? entry : item))
        : [...schedules, entry],
    );
    reset();
  };

  const toggleEnabled = (entry: ScheduleEntry) => {
    onSchedulesChange(
      schedules.map((item) =>
        item.id === entry.id ? { ...item, enabled: !item.enabled } : item,
      ),
    );
  };

  const remove = (entry: ScheduleEntry) => {
    if (!window.confirm(`Delete the "${entry.label}" schedule?`)) return;
    onSchedulesChange(schedules.filter((item) => item.id !== entry.id));
    if (editingId === entry.id) reset();
  };

  const ordered = [...schedules].sort((a, b) =>
    a.time.localeCompare(b.time),
  );

  return (
    <section className="panel settings-panel">
      <div className="panel__header">
        <div>
          <span className="eyebrow">RHYTHM</span>
          <h2>Scheduled appearances</h2>
        </div>
        <Icon name="calendar" size={18} className="panel__spark" />
      </div>

      <p className="settings-paragraph">
        A schedule can show Tomo, surface a prompt, or offer a preset. It never
        starts a session. In “Only when I call him” mode the note waits quietly
        until you open Tomo.
      </p>

      {ordered.length === 0 ? (
        <div className="empty-state empty-state--inline">
          <Icon name="calendar" size={20} />
          <p>No appearances yet. Add a calm check-in for your study hour.</p>
        </div>
      ) : (
        <div className="schedule-list">
          {ordered.map((entry) => (
            <div
              key={entry.id}
              className={`schedule-row ${entry.enabled ? "" : "is-disabled"}`}
            >
              <span className="schedule-row__time">{entry.time}</span>
              <div className="schedule-row__body">
                <strong>{entry.label}</strong>
                <small>
                  {scheduleActionLabel(entry.action)} · {describeDays(entry.days)}
                  {entry.lastFiredKey
                    ? ` · last ${entry.lastFiredKey.split("@")[0]}`
                    : ""}
                </small>
              </div>
              <div className="schedule-row__actions">
                <button
                  type="button"
                  role="switch"
                  aria-checked={entry.enabled}
                  aria-label={`${entry.enabled ? "Disable" : "Enable"} ${entry.label}`}
                  className={`toggle toggle--small ${entry.enabled ? "is-on" : ""}`}
                  onClick={() => toggleEnabled(entry)}
                >
                  <span />
                </button>
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => startEdit(entry)}
                >
                  <Icon name="pencil" size={13} />
                  Edit
                </button>
                <button
                  type="button"
                  className="button button--ghost button--icon"
                  aria-label={`Delete ${entry.label}`}
                  title={`Delete ${entry.label}`}
                  onClick={() => remove(entry)}
                >
                  <Icon name="trash" size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <form className="schedule-form" onSubmit={submit}>
        <div className="schedule-form__title">
          <span className="eyebrow">
            {editingId ? "EDIT APPEARANCE" : "NEW APPEARANCE"}
          </span>
          {editingId ? (
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={reset}
            >
              Cancel edit
            </button>
          ) : null}
        </div>

        <div className="schedule-form__row">
          <label className="pomodoro-field pomodoro-field--wide">
            <span>Name</span>
            <input
              type="text"
              value={draft.label}
              maxLength={60}
              placeholder="6 PM study session"
              onChange={(event) => patch({ label: event.target.value })}
            />
          </label>
          <label className="pomodoro-field">
            <span>Time</span>
            <input
              type="time"
              value={draft.time}
              onChange={(event) => patch({ time: event.target.value })}
            />
          </label>
        </div>

        <div className="schedule-form__row">
          <label className="pomodoro-field pomodoro-field--wide">
            <span>Action</span>
            <select
              value={draft.action}
              onChange={(event) =>
                patch({ action: event.target.value as ScheduleAction })
              }
            >
              <option value="prompt">Show a prompt</option>
              <option value="show">Show Tomo</option>
              <option value="preset">Offer a Pomodoro preset</option>
            </select>
          </label>
          {draft.action === "preset" ? (
            <label className="pomodoro-field pomodoro-field--wide">
              <span>Preset</span>
              <select
                value={draft.presetId}
                onChange={(event) => patch({ presetId: event.target.value })}
              >
                {presets.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>

        {draft.action === "prompt" ? (
          <label className="pomodoro-field pomodoro-field--wide">
            <span>Prompt</span>
            <input
              type="text"
              value={draft.message}
              maxLength={160}
              placeholder="Ready for a clean round?"
              onChange={(event) => patch({ message: event.target.value })}
            />
          </label>
        ) : null}

        <div className="weekday-picker" role="group" aria-label="Days">
          {WEEKDAYS.map((day) => (
            <button
              key={day.value}
              type="button"
              className={draft.days.includes(day.value) ? "is-active" : ""}
              aria-pressed={draft.days.includes(day.value)}
              aria-label={day.long}
              onClick={() => toggleDay(day.value)}
            >
              {day.short}
            </button>
          ))}
        </div>

        {error ? (
          <p className="setting-error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="schedule-form__actions">
          <button type="submit" className="button button--primary button--small">
            <Icon name="plus" size={14} />
            {editingId ? "Save appearance" : "Add appearance"}
          </button>
          <label className="schedule-enabled">
            <input
              type="checkbox"
              checked={draft.enabled}
              onChange={(event) => patch({ enabled: event.target.checked })}
            />
            Enabled
          </label>
        </div>
        <p className="settings-hint">
          Tomo checks the next appearance with one wake timer. Missed
          appearances older than two minutes are dropped, never replayed in a
          pile.
        </p>
      </form>
    </section>
  );
}
