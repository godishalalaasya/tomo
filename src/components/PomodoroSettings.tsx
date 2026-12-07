import { useEffect, useState } from "react";
import type { Settings } from "../types";
import {
  CLASSIC_PRESET_ID,
  MAX_PRESETS,
  getActivePreset,
  presetSummary,
  type PomodoroConfig,
  type PomodoroPreset,
} from "../pomodoro/model";
import { makeId } from "../lib/format";
import { Icon } from "./Icon";
import { Toggle } from "./Toggle";

function NumberField({
  label,
  value,
  min,
  max,
  disabled = false,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <label className="pomodoro-field">
      <span>{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        disabled={disabled}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (Number.isFinite(next)) {
            onChange(Math.min(max, Math.max(min, Math.round(next))));
          }
        }}
      />
    </label>
  );
}

export function PomodoroSettings({
  config,
  settings,
  onConfigChange,
  onSettingsChange,
}: {
  config: PomodoroConfig;
  settings: Settings;
  onConfigChange: (next: PomodoroConfig) => void;
  onSettingsChange: (patch: Partial<Settings>) => void;
}) {
  const active = getActivePreset(config);
  const isClassic = active.id === CLASSIC_PRESET_ID;
  const [draft, setDraft] = useState<PomodoroPreset>(active);

  useEffect(() => {
    setDraft(active);
  }, [
    active.id,
    active.name,
    active.focusMinutes,
    active.shortBreakMinutes,
    active.longBreakMinutes,
    active.roundsBeforeLongBreak,
  ]);

  const patchDraft = (patch: Partial<PomodoroPreset>) =>
    setDraft((current) => ({ ...current, ...patch }));

  const save = () => {
    if (isClassic) return;
    const saved: PomodoroPreset = {
      ...draft,
      name: draft.name.trim() || "Custom",
    };
    onConfigChange({
      ...config,
      presets: config.presets.map((preset) =>
        preset.id === saved.id ? saved : preset,
      ),
    });
    // Editing an inactive preset must not change the current focus length.
    if (saved.id === config.activePresetId) {
      onSettingsChange({ focusMinutes: saved.focusMinutes });
    }
  };

  const saveAsNew = () => {
    if (config.presets.length >= MAX_PRESETS) return;
    const preset: PomodoroPreset = {
      ...draft,
      id: makeId("preset"),
      name: `${draft.name.trim() || "Custom"} copy`,
    };
    onConfigChange({
      activePresetId: preset.id,
      presets: [...config.presets, preset],
    });
    onSettingsChange({ focusMinutes: preset.focusMinutes });
  };

  const remove = () => {
    if (config.presets.length <= 1 || active.id === CLASSIC_PRESET_ID) return;
    const presets = config.presets.filter((preset) => preset.id !== active.id);
    const next = presets[0];
    onConfigChange({ activePresetId: next.id, presets });
    onSettingsChange({ focusMinutes: next.focusMinutes });
  };

  const choose = (id: string) => {
    const preset = config.presets.find((item) => item.id === id);
    if (!preset) return;
    onConfigChange({ ...config, activePresetId: id });
    onSettingsChange({ focusMinutes: preset.focusMinutes });
  };

  return (
    <section className="panel settings-panel">
      <div className="panel__header">
        <div>
          <span className="eyebrow">POMODORO</span>
          <h2>Round by round</h2>
        </div>
        <Icon name="clock" size={18} className="panel__spark" />
      </div>

      <div className="pomodoro-preset-list" role="radiogroup" aria-label="Pomodoro presets">
        {config.presets.map((preset) => (
          <button
            key={preset.id}
            type="button"
            role="radio"
            aria-checked={preset.id === active.id}
            className={`pomodoro-preset ${preset.id === active.id ? "is-active" : ""}`}
            onClick={() => choose(preset.id)}
          >
            <span className="pomodoro-preset__dot" />
            <span>
              <strong>{preset.name}</strong>
              <small>{presetSummary(preset)}</small>
            </span>
          </button>
        ))}
      </div>

      <div className="pomodoro-editor">
        <label className="pomodoro-field pomodoro-field--wide">
          <span>Preset name</span>
          <input
            type="text"
            value={draft.name}
            maxLength={40}
            disabled={isClassic}
            onChange={(event) => patchDraft({ name: event.target.value })}
          />
        </label>
        <div className="pomodoro-fields">
          <NumberField
            label="Focus"
            value={draft.focusMinutes}
            min={1}
            max={180}
            disabled={isClassic}
            onChange={(focusMinutes) => patchDraft({ focusMinutes })}
          />
          <NumberField
            label="Short break"
            value={draft.shortBreakMinutes}
            min={1}
            max={60}
            disabled={isClassic}
            onChange={(shortBreakMinutes) => patchDraft({ shortBreakMinutes })}
          />
          <NumberField
            label="Long break"
            value={draft.longBreakMinutes}
            min={1}
            max={120}
            disabled={isClassic}
            onChange={(longBreakMinutes) => patchDraft({ longBreakMinutes })}
          />
          <NumberField
            label="Rounds"
            value={draft.roundsBeforeLongBreak}
            min={1}
            max={12}
            disabled={isClassic}
            onChange={(roundsBeforeLongBreak) =>
              patchDraft({ roundsBeforeLongBreak })
            }
          />
        </div>
        <div className="pomodoro-actions">
          <button
            type="button"
            className="button button--primary button--small"
            onClick={save}
            disabled={isClassic}
          >
            Save changes
          </button>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={saveAsNew}
            disabled={config.presets.length >= MAX_PRESETS}
          >
            <Icon name="plus" size={14} />
            Save as new
          </button>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={remove}
            disabled={
              active.id === CLASSIC_PRESET_ID || config.presets.length <= 1
            }
          >
            <Icon name="trash" size={14} />
            Delete
          </button>
        </div>
        <p className="settings-hint">
          {isClassic
            ? "Classic 25/5 stays installed as the fallback preset. Use Save as new, then make the copy yours."
            : "Edits apply to the next full phase. A running session keeps its current length."}
        </p>
      </div>

      <Toggle
        checked={settings.pomodoroAutoStart}
        onChange={(checked) => onSettingsChange({ pomodoroAutoStart: checked })}
        label="Auto-start next phase"
        description="Off by default. When on, breaks and the next round begin without another click."
      />
      <Toggle
        checked={settings.breakBubbleEnabled}
        onChange={(checked) =>
          onSettingsChange({ breakBubbleEnabled: checked })
        }
        label="Break bubble"
        description="A short Tomo suggestion when a focus round ends. Quiet hours, DND, and reduced motion still apply."
      />
      <Toggle
        checked={settings.breakSoundEnabled}
        onChange={(checked) =>
          onSettingsChange({ breakSoundEnabled: checked })
        }
        label="Gentle break sound"
        description="A quiet two-note chime generated locally. No audio file is stored."
      />
    </section>
  );
}
