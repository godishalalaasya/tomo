import { useState, type FormEvent } from "react";
import {
  PRESET_LIMITS,
  createPreset,
  presetSummary,
  type PomodoroPreset,
} from "../pomodoro/model";
import { Icon } from "./Icon";

type Draft = {
  id: string;
  name: string;
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  roundsBeforeLongBreak: number;
};

function draftFromPreset(preset: PomodoroPreset): Draft {
  return { ...preset };
}

function blankDraft(): Draft {
  return {
    id: "",
    name: "",
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    roundsBeforeLongBreak: 4,
  };
}

export function PresetManager({
  presets,
  activePresetId,
  onSelect,
  onSave,
  onDelete,
}: {
  presets: PomodoroPreset[];
  activePresetId: string;
  onSelect: (presetId: string) => void;
  onSave: (preset: PomodoroPreset) => void;
  onDelete: (presetId: string) => void;
}) {
  const [draft, setDraft] = useState<Draft | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;
    const cleanName = draft.name.trim();
    if (!cleanName) return;
    const preset = draft.id
      ? {
          id: draft.id,
          name: cleanName,
          focusMinutes: draft.focusMinutes,
          shortBreakMinutes: draft.shortBreakMinutes,
          longBreakMinutes: draft.longBreakMinutes,
          roundsBeforeLongBreak: draft.roundsBeforeLongBreak,
        }
      : createPreset({
          name: cleanName,
          focusMinutes: draft.focusMinutes,
          shortBreakMinutes: draft.shortBreakMinutes,
          longBreakMinutes: draft.longBreakMinutes,
          roundsBeforeLongBreak: draft.roundsBeforeLongBreak,
        });
    onSave(preset);
    setDraft(null);
  }

  return (
    <div className="preset-manager">
      <div className="preset-list">
        {presets.map((preset) => (
          <div
            key={preset.id}
            className={`preset-row ${
              preset.id === activePresetId ? "is-active" : ""
            }`}
          >
            <div className="preset-row__body">
              <strong>{preset.name}</strong>
              <small>{presetSummary(preset)}</small>
            </div>
            <div className="preset-row__actions">
              {preset.id === activePresetId ? (
                <span className="theme-pill">ACTIVE</span>
              ) : (
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => onSelect(preset.id)}
                >
                  Use
                </button>
              )}
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() => setDraft(draftFromPreset(preset))}
              >
                Edit
              </button>
              <button
                type="button"
                className="button button--ghost button--small button--icon"
                aria-label={`Delete ${preset.name}`}
                title={
                  presets.length === 1
                    ? "Deleting the last preset restores Classic 25/5"
                    : `Delete ${preset.name}`
                }
                onClick={() => onDelete(preset.id)}
              >
                <Icon name="trash" size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {draft ? (
        <form className="preset-editor" onSubmit={submit}>
          <label className="preset-field preset-field--name">
            <span>Preset name</span>
            <input
              autoFocus
              value={draft.name}
              onChange={(event) =>
                setDraft({ ...draft, name: event.target.value })
              }
              placeholder="Deep work"
              maxLength={40}
            />
          </label>
          <div className="preset-field-grid">
            <label className="preset-field">
              <span>Focus</span>
              <input
                type="number"
                min={PRESET_LIMITS.focusMinutes.min}
                max={PRESET_LIMITS.focusMinutes.max}
                value={draft.focusMinutes}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    focusMinutes: Number(event.target.value),
                  })
                }
              />
            </label>
            <label className="preset-field">
              <span>Short break</span>
              <input
                type="number"
                min={PRESET_LIMITS.shortBreakMinutes.min}
                max={PRESET_LIMITS.shortBreakMinutes.max}
                value={draft.shortBreakMinutes}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    shortBreakMinutes: Number(event.target.value),
                  })
                }
              />
            </label>
            <label className="preset-field">
              <span>Long break</span>
              <input
                type="number"
                min={PRESET_LIMITS.longBreakMinutes.min}
                max={PRESET_LIMITS.longBreakMinutes.max}
                value={draft.longBreakMinutes}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    longBreakMinutes: Number(event.target.value),
                  })
                }
              />
            </label>
            <label className="preset-field">
              <span>Rounds</span>
              <input
                type="number"
                min={PRESET_LIMITS.roundsBeforeLongBreak.min}
                max={PRESET_LIMITS.roundsBeforeLongBreak.max}
                value={draft.roundsBeforeLongBreak}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    roundsBeforeLongBreak: Number(event.target.value),
                  })
                }
              />
            </label>
          </div>
          <div className="preset-editor__actions">
            <button type="submit" className="button button--primary button--small">
              {draft.id ? "Save changes" : "Save preset"}
            </button>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => setDraft(null)}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          className="button button--ghost button--small preset-add"
          onClick={() => setDraft(blankDraft())}
        >
          <Icon name="plus" size={14} />
          Add preset
        </button>
      )}
    </div>
  );
}
