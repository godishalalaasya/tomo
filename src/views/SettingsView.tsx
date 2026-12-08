import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Settings, VisibilityMode } from "../types";
import type { PomodoroConfig } from "../pomodoro/model";
import type { ScheduleEntry } from "../schedule/model";
import type { ActivitySnapshot } from "../lib/desktop";
import type { VoiceConfig } from "../voice/model";
import type { VoiceOption } from "../voice/providers";
import { APP_VERSION } from "../lib/appInfo";
import { formatMinutes } from "../lib/format";
import {
  formatHotkey,
  hotkeyFromKeyboardEvent,
  isModifierKey,
} from "../lib/hotkey";
import {
  STUNT_DEFINITIONS,
  STUNT_FREQUENCY_OPTIONS,
  STUNT_PREVIEWS,
} from "../stunts/policy";
import type { StuntId } from "../stunts/types";
import { BoarMark } from "../components/BoarMark";
import { Icon } from "../components/Icon";
import { Toggle } from "../components/Toggle";
import { PomodoroSettings } from "../components/PomodoroSettings";
import { ScheduleSettings } from "../components/ScheduleSettings";
import { AwarenessSettings } from "../components/AwarenessSettings";
import { VoiceSettings } from "../components/VoiceSettings";
import { LaunchSettings } from "../components/LaunchSettings";

const visibilityModes: { id: VisibilityMode; label: string; description: string }[] = [
  {
    id: "always",
    label: "Always visible",
    description: "Show Tomo when the app launches.",
  },
  {
    id: "summon",
    label: "Only when I call him",
    description: "Stay in the tray until you click or press the hotkey.",
  },
  {
    id: "scheduled",
    label: "Hidden until a timer",
    description: "Appear when a focus session finishes, or when you call him.",
  },
];

export function SettingsView({
  settings,
  budgetSpent,
  pomodoro,
  schedules,
  awareness,
  voice,
  speechVoices,
  voiceListening,
  voiceHistoryCount,
  onChange,
  onClearData,
  onExportData,
  onImportData,
  hotkeyNotice,
  onHotkeyChange,
  onPreviewStunt,
  onQuit,
  onPomodoroChange,
  onSchedulesChange,
  onVoiceChange,
  onPttHotkeyChange,
  onTestVoice,
  onClearVoiceHistory,
  onAutostartChange,
  onStartHiddenChange,
}: {
  settings: Settings;
  budgetSpent: number;
  pomodoro: PomodoroConfig;
  schedules: ScheduleEntry[];
  awareness: ActivitySnapshot | null;
  voice: VoiceConfig;
  speechVoices: VoiceOption[];
  voiceListening: boolean;
  voiceHistoryCount: number;
  onChange: (patch: Partial<Settings>) => void;
  onClearData: () => void;
  onExportData: () => void;
  onImportData: (file: File) => void;
  hotkeyNotice: string | null;
  onHotkeyChange: (hotkey: string) => Promise<string | null>;
  onPreviewStunt: (stunt: StuntId) => void;
  onQuit: () => void;
  onPomodoroChange: (next: PomodoroConfig) => void;
  onSchedulesChange: (next: ScheduleEntry[]) => void;
  onVoiceChange: (patch: Partial<VoiceConfig>) => void;
  onPttHotkeyChange: (hotkey: string) => Promise<string | null>;
  onTestVoice: () => void;
  onClearVoiceHistory: () => void;
  onAutostartChange: (enabled: boolean) => void;
  onStartHiddenChange: (enabled: boolean) => void;
}) {
  const [recording, setRecording] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hotkeyError, setHotkeyError] = useState<string | null>(null);
  const importInput = useRef<HTMLInputElement | null>(null);
  const frequencyLabel =
    STUNT_FREQUENCY_OPTIONS.find(
      (option) => option.id === settings.stuntFrequency,
    )?.label ?? "Rare";

  useEffect(() => {
    if (!recording) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();

      if (event.key === "Escape") {
        setRecording(false);
        setHotkeyError(null);
        return;
      }
      if (event.repeat || isModifierKey(event.key)) return;

      const hotkey = hotkeyFromKeyboardEvent(event);
      if (!hotkey) {
        setHotkeyError(
          "Use a modifier plus a letter, number, function key, space, or arrow key.",
        );
        return;
      }

      setSaving(true);
      void onHotkeyChange(hotkey).then((error) => {
        setSaving(false);
        if (error) {
          setHotkeyError(error);
        } else {
          setHotkeyError(null);
          setRecording(false);
        }
      });
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [recording, onHotkeyChange]);

  return (
    <div className="page page--settings">
      <header className="page-header">
        <div>
          <span className="eyebrow">SETTINGS</span>
          <h1>
            Tune the <em>beast.</em>
          </h1>
          <p className="page-subtitle">
            Small preferences, kept local. Nothing here leaves your device.
          </p>
        </div>
      </header>

      <div className="settings-layout">
        <section className="panel settings-panel">
          <div className="panel__header">
            <div>
              <span className="eyebrow">SUMMON</span>
              <h2>When Tomo shows up</h2>
            </div>
            <Icon name="spark" size={18} className="panel__spark" />
          </div>

          <div className="setting-row setting-row--column">
            <div className="setting-row__line">
              <span>
                <strong>Visibility</strong>
                <small>Choose what counts as permission to appear.</small>
              </span>
            </div>
            <div className="visibility-options" role="radiogroup" aria-label="Visibility mode">
              {visibilityModes.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  role="radio"
                  aria-checked={settings.visibilityMode === mode.id}
                  className={`visibility-option ${
                    settings.visibilityMode === mode.id ? "is-active" : ""
                  }`}
                  onClick={() => onChange({ visibilityMode: mode.id })}
                >
                  <span className="visibility-option__dot" />
                  <span>
                    <strong>{mode.label}</strong>
                    <small>{mode.description}</small>
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="setting-row">
            <span>
              <strong>Summon hotkey</strong>
              <small>Works from anywhere in Windows.</small>
            </span>
            <div className="hotkey-control">
              <kbd>{formatHotkey(settings.summonHotkey)}</kbd>
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() => {
                  setHotkeyError(null);
                  setRecording((current) => !current);
                }}
              >
                {saving ? "Saving…" : recording ? "Listening…" : "Change"}
              </button>
            </div>
          </div>

          {recording ? (
            <p className="settings-hint">
              Hold Ctrl, Alt, Shift, or Win and press a key. Esc cancels.
            </p>
          ) : null}
          {hotkeyError || hotkeyNotice ? (
            <p className="setting-error" role="alert">
              {hotkeyError ?? hotkeyNotice}
            </p>
          ) : null}

          <div className="setting-row">
            <span>
              <strong>Close button</strong>
              <small>Hides Tomo to the tray; the focus timer keeps running.</small>
            </span>
            <span className="setting-value">TO TRAY</span>
          </div>

          <div className="setting-row">
            <span>
              <strong>Quit Tomo</strong>
              <small>Stops the app and removes the tray icon.</small>
            </span>
            <button type="button" className="button button--ghost button--small" onClick={onQuit}>
              Quit
            </button>
          </div>
        </section>

        <LaunchSettings
          settings={settings}
          onAutostartChange={onAutostartChange}
          onStartHiddenChange={onStartHiddenChange}
        />

        <section className="panel settings-panel">
          <div className="panel__header">
            <div>
              <span className="eyebrow">FOCUS</span>
              <h2>Daily target</h2>
            </div>
            <Icon name="target" size={18} className="panel__spark" />
          </div>

          <div className="setting-row setting-row--column">
            <div className="setting-row__line">
              <span>
                <strong>Daily goal</strong>
                <small>A target to chase, not a debt.</small>
              </span>
              <span className="setting-value">{formatMinutes(settings.dailyGoal)}</span>
            </div>
            <input
              type="range"
              min="30"
              max="180"
              step="15"
              value={settings.dailyGoal}
              onChange={(event) => onChange({ dailyGoal: Number(event.target.value) })}
              aria-label="Daily focus goal in minutes"
              style={
                {
                  "--range-fill": `${Math.round(((settings.dailyGoal - 30) / 150) * 100)}%`,
                } as CSSProperties
              }
            />
            <div className="range-labels">
              <span>30m</span>
              <span>3h</span>
            </div>
          </div>
        </section>

        <PomodoroSettings
          config={pomodoro}
          settings={settings}
          onConfigChange={onPomodoroChange}
          onSettingsChange={onChange}
        />

        <ScheduleSettings
          schedules={schedules}
          presets={pomodoro.presets}
          onSchedulesChange={onSchedulesChange}
        />

        <section className="panel settings-panel">
          <div className="panel__header">
            <div>
              <span className="eyebrow">STUNTS</span>
              <h2>Celebrate the hit</h2>
            </div>
            <Icon name="spark" size={18} className="panel__spark" />
          </div>

          <div className="setting-row setting-row--column">
            <div className="setting-row__line">
              <span>
                <strong>Frequency</strong>
                <small>
                  How often Tomo cuts loose after a win or a quiet stretch.
                </small>
              </span>
              <span className="setting-value setting-value--small">
                {frequencyLabel}
              </span>
            </div>
            <div
              className="segmented segmented--wide"
              role="radiogroup"
              aria-label="Stunt frequency"
            >
              {STUNT_FREQUENCY_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={settings.stuntFrequency === option.id}
                  className={
                    settings.stuntFrequency === option.id ? "is-active" : ""
                  }
                  title={option.description}
                  aria-label={`${option.label}: ${option.description}`}
                  onClick={() => onChange({ stuntFrequency: option.id })}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="setting-row setting-row--column">
            <div className="setting-row__line">
              <span>
                <strong>Proactive budget</strong>
                <small>
                  Long-idle stunts and scheduled appearances per day. Wins you
                  trigger yourself always get their moment.
                </small>
              </span>
              <span className="setting-value">{settings.stuntBudget}</span>
            </div>
            <input
              type="range"
              min="0"
              max="10"
              step="1"
              value={settings.stuntBudget}
              onChange={(event) =>
                onChange({ stuntBudget: Number(event.target.value) })
              }
              aria-label="Daily proactive stunt budget"
              style={
                {
                  "--range-fill": `${settings.stuntBudget * 10}%`,
                } as CSSProperties
              }
            />
            <div className="range-labels">
              <span>0 / day</span>
              <span>10 / day</span>
            </div>
            <p className="settings-hint">
              {settings.stuntBudget === 0
                ? "Proactive stunts are paused. Direct reactions still play."
                : budgetSpent >= settings.stuntBudget
                  ? `Daily budget reached · ${budgetSpent} used today.`
                  : `${budgetSpent} of ${settings.stuntBudget} proactive ${
                      settings.stuntBudget === 1 ? "stunt" : "stunts"
                    } used today.`}
            </p>
          </div>

          <Toggle
            checked={settings.quietHoursEnabled}
            onChange={(checked) => onChange({ quietHoursEnabled: checked })}
            label="Quiet hours"
            description="No automatic stunts while you are winding down."
          />

          {settings.quietHoursEnabled ? (
            <div className="setting-row">
              <span>
                <strong>Quiet from</strong>
                <small>Uses your local clock. Overnight is fine.</small>
              </span>
              <div className="time-range">
                <input
                  className="time-input"
                  type="time"
                  value={settings.quietHoursStart}
                  onChange={(event) =>
                    onChange({ quietHoursStart: event.target.value })
                  }
                  aria-label="Quiet hours start"
                />
                <span className="time-range__dash">to</span>
                <input
                  className="time-input"
                  type="time"
                  value={settings.quietHoursEnd}
                  onChange={(event) =>
                    onChange({ quietHoursEnd: event.target.value })
                  }
                  aria-label="Quiet hours end"
                />
              </div>
            </div>
          ) : null}

          <Toggle
            checked={settings.doNotDisturb}
            onChange={(checked) => onChange({ doNotDisturb: checked })}
            label="Do not disturb"
            description="Silence automatic stunts until you switch it off."
          />

          <div className="setting-row">
            <span>
              <strong>Fullscreen</strong>
              <small>Tomo stays still while another app covers the screen.</small>
            </span>
            <span className="setting-value setting-value--small">AUTO</span>
          </div>

          <div className="setting-row setting-row--column">
            <div className="setting-row__line">
              <span>
                <strong>Rehearse</strong>
                <small>Preview a stunt. This never spends your budget.</small>
              </span>
            </div>
            <div className="stunt-preview">
              {STUNT_PREVIEWS.map((stunt) => (
                <button
                  key={stunt}
                  type="button"
                  className="button button--ghost button--small"
                  aria-label={`Rehearse ${STUNT_DEFINITIONS[stunt].label}`}
                  onClick={() => onPreviewStunt(stunt)}
                >
                  {STUNT_DEFINITIONS[stunt].label}
                </button>
              ))}
            </div>
          </div>

          <div className="settings-note">
            <Icon name="shield" size={17} />
            <p>
              One stunt at a time, never blocking input, and never looping.
              Stunts stay quiet during focus, fullscreen, quiet hours, DND,
              compact mode, and reduced motion.
            </p>
          </div>
        </section>

        <AwarenessSettings
          settings={settings}
          snapshot={awareness}
          onChange={onChange}
        />

        <VoiceSettings
          voice={voice}
          voices={speechVoices}
          listening={voiceListening}
          historyCount={voiceHistoryCount}
          onChange={onVoiceChange}
          onPttHotkeyChange={onPttHotkeyChange}
          onTestVoice={onTestVoice}
          onClearHistory={onClearVoiceHistory}
        />

        <section className="panel settings-panel">
          <div className="panel__header">
            <div>
              <span className="eyebrow">APPEARANCE</span>
              <h2>Companion</h2>
            </div>
            <span className="theme-swatch">
              <BoarMark size={24} />
            </span>
          </div>

          <div className="setting-row">
            <span>
              <strong>Theme</strong>
              <small>Boar Mask · indigo & ember</small>
            </span>
            <span className="theme-pill">ACTIVE</span>
          </div>

          <Toggle
            checked={settings.reducedMotion}
            onChange={(checked) => onChange({ reducedMotion: checked })}
            label="Reduce motion"
            description="Stop idle motion and turn big stunts into small mood reactions."
          />

          <div className="settings-note">
            <Icon name="shield" size={17} />
            <p>
              Tomo is an original boar-masked companion. The indigo and ember
              palette draws on Taisho-era demon-hunter fantasy, not an official
              character, logo, or artwork.
            </p>
          </div>
        </section>

        <section className="panel settings-panel">
          <div className="panel__header">
            <div>
              <span className="eyebrow">DATA & PRIVACY</span>
              <h2>Local by default</h2>
            </div>
            <Icon name="shield" size={18} className="panel__spark" />
          </div>
          <p className="settings-paragraph">
            Tasks, sessions, your study path, ranks, looks, and preferences are
            stored in this app's local WebView storage. No account, no cloud
            sync, no activity tracking.
          </p>
          <div className="data-actions">
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={onExportData}
            >
              <Icon name="download" size={16} />
              Export data
            </button>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => importInput.current?.click()}
            >
              <Icon name="upload" size={16} />
              Import data
            </button>
            <input
              ref={importInput}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                // Reset so choosing the same file again still fires onChange.
                event.target.value = "";
                if (file) onImportData(file);
              }}
            />
          </div>
          <p className="settings-hint">
            Export writes one JSON file with tasks, sessions, the study path,
            ranks, schedules, Pomodoro presets, voice preferences, and saved
            transcripts (only if you opted in). Import validates the whole file
            before replacing matching records, then reloads Tomo.
          </p>
          <button type="button" className="button button--danger" onClick={onClearData}>
            <Icon name="trash" size={16} />
            Clear local data
          </button>
        </section>

        <section className="panel settings-panel about-panel">
          <span className="about-panel__mark">
            <BoarMark size={42} />
          </span>
          <div>
            <span className="eyebrow">ABOUT</span>
            <h2>Tomo v{APP_VERSION}</h2>
            <p>
              A native Windows study companion built with Tauri, React, and Rust.
              Phase 6 adds window-position memory, opt-in Windows autostart and
              start-hidden launch, crash-safe local persistence with backup
              recovery, a stricter content security policy, and installer /
              portable packaging with checksums. No account, telemetry, or
              Tomo-initiated network calls; the disclosed Windows speech
              recognizer is the only possible online path.
            </p>
            <div className="about-panel__meta">
              <span>Original character</span>
              <span>Local-first</span>
              <span>Windows x64</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
