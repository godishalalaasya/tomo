import type { CSSProperties } from "react";
import type { Settings } from "../types";
import { formatMinutes } from "../lib/format";
import { BoarMark } from "../components/BoarMark";
import { Icon } from "../components/Icon";

const durations = [25, 45, 60];

function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description: string;
}) {
  return (
    <label className="setting-row setting-row--toggle">
      <span>
        <strong>{label}</strong>
        <small>{description}</small>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        className={`toggle ${checked ? "is-on" : ""}`}
        onClick={() => onChange(!checked)}
      >
        <span />
      </button>
    </label>
  );
}

export function SettingsView({
  settings,
  onChange,
  onClearData,
  onFocusMinutesChange,
}: {
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
  onClearData: () => void;
  onFocusMinutesChange: (minutes: number) => void;
}) {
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
              <span className="eyebrow">FOCUS</span>
              <h2>Session defaults</h2>
            </div>
            <Icon name="target" size={18} className="panel__spark" />
          </div>

          <div className="setting-row">
            <span>
              <strong>Focus length</strong>
              <small>How long a single session should run.</small>
            </span>
            <div className="segmented">
              {durations.map((minutes) => (
                <button
                  key={minutes}
                  type="button"
                  className={settings.focusMinutes === minutes ? "is-active" : ""}
                  onClick={() => onFocusMinutesChange(minutes)}
                >
                  {minutes}m
                </button>
              ))}
            </div>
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
            description="Stop breathing and blinking loops."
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
            Tasks, sessions, and preferences are stored in this app's local
            WebView storage. No account, no cloud sync, no activity tracking.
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
            <h2>Tomo v0.2.0</h2>
            <p>
              A native Windows study companion built with Tauri, React, and Rust.
              Phase 1 turns the spike into a proper app shell.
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
