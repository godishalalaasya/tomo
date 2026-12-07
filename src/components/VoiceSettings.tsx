import { useEffect, useState, type CSSProperties } from "react";
import {
  MAX_VOICE_HISTORY,
  MAX_VOICE_RATE,
  MIN_VOICE_RATE,
  VOICE_INPUT_PROVIDERS,
  describeVoiceRate,
  type VoiceConfig,
} from "../voice/model";
import { speechInputSupported, type VoiceOption } from "../voice/providers";
import { formatHotkey, hotkeyFromKeyboardEvent, isModifierKey } from "../lib/hotkey";
import { Icon } from "./Icon";
import { Toggle } from "./Toggle";

export function VoiceSettings({
  voice,
  voices,
  listening,
  historyCount,
  onChange,
  onPttHotkeyChange,
  onTestVoice,
  onClearHistory,
}: {
  voice: VoiceConfig;
  voices: VoiceOption[];
  listening: boolean;
  historyCount: number;
  onChange: (patch: Partial<VoiceConfig>) => void;
  onPttHotkeyChange: (hotkey: string) => Promise<string | null>;
  onTestVoice: () => void;
  onClearHistory: () => void;
}) {
  const [recording, setRecording] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hotkeyError, setHotkeyError] = useState<string | null>(null);
  const inputProvider =
    VOICE_INPUT_PROVIDERS.find((provider) => provider.id === voice.inputProvider) ??
    VOICE_INPUT_PROVIDERS[0];

  useEffect(() => {
    if (!recording) return;

    const onKeyDown = (event: KeyboardEvent) => {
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
      void onPttHotkeyChange(hotkey).then((error) => {
        setSaving(false);
        if (error) {
          setHotkeyError(error);
        } else {
          setHotkeyError(null);
          setRecording(false);
        }
      });
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [recording, onPttHotkeyChange]);

  return (
    <section className="panel settings-panel">
      <div className="panel__header">
        <div>
          <span className="eyebrow">VOICE</span>
          <h2>Push to talk</h2>
        </div>
        <Icon name={voice.muted ? "volume-x" : "mic"} size={18} className="panel__spark" />
      </div>

      <Toggle
        checked={voice.enabled}
        onChange={(checked) => onChange({ enabled: checked })}
        label="Voice input"
        description="Off by default. The microphone opens only while you hold push-to-talk, and the listening pill is always visible."
      />

      {voice.enabled ? (
        <>
          {!speechInputSupported() ? (
            <p className="setting-error" role="alert">
              This WebView does not expose speech recognition. Voice input will
              report unavailable; no microphone is opened.
            </p>
          ) : null}

          <div className="setting-row">
            <span>
              <strong>Push-to-talk key</strong>
              <small>Hold it, speak, release. Works while Tomo is visible.</small>
            </span>
            <div className="hotkey-control">
              <kbd>{formatHotkey(voice.pttHotkey)}</kbd>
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
          {hotkeyError ? (
            <p className="setting-error" role="alert">
              {hotkeyError}
            </p>
          ) : null}

          <div className="setting-row setting-row--column">
            <div className="setting-row__line">
              <span>
                <strong>Speech input</strong>
                <small>{inputProvider.detail}</small>
              </span>
              <span className="setting-value setting-value--small">
                {listening ? "LISTENING" : "READY"}
              </span>
            </div>
            <select
              className="voice-select"
              value={voice.inputProvider}
              onChange={(event) =>
                onChange({
                  inputProvider: event.target.value === "cloud" ? "cloud" : "windows",
                })
              }
              aria-label="Speech input provider"
            >
              {VOICE_INPUT_PROVIDERS.map((provider) => (
                <option
                  key={provider.id}
                  value={provider.id}
                  disabled={!provider.available}
                >
                  {provider.label}
                  {provider.available ? "" : " — not configured"}
                </option>
              ))}
            </select>
          </div>
        </>
      ) : (
        <p className="settings-hint">
          Voice input is off. No microphone permission is requested, no hotkey is
          registered, and no speech recognition runs until you opt in.
        </p>
      )}

      <Toggle
        checked={voice.speakReplies}
        onChange={(checked) => onChange({ speakReplies: checked })}
        label="Spoken replies"
        description="Use the Windows voices already installed on this PC. Synthesis stays local."
      />

      <Toggle
        checked={voice.muted}
        onChange={(checked) => onChange({ muted: checked })}
        label="Mute Tomo"
        description="Keep transcript replies and actions, but stop spoken audio."
      />

      <div className="setting-row setting-row--column">
        <div className="setting-row__line">
          <span>
            <strong>Voice</strong>
            <small>System default or any installed Windows voice.</small>
          </span>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={onTestVoice}
            disabled={!voice.speakReplies}
          >
            <Icon name="volume" size={14} />
            Test
          </button>
        </div>
        <select
          className="voice-select"
          value={voice.voiceName}
          onChange={(event) => onChange({ voiceName: event.target.value })}
          aria-label="Spoken reply voice"
        >
          <option value="">System default voice</option>
          {voices.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
              {option.local ? "" : " · online"}
            </option>
          ))}
        </select>
      </div>

      <div className="setting-row setting-row--column">
        <div className="setting-row__line">
          <span>
            <strong>Speed</strong>
            <small>Applies to spoken replies only.</small>
          </span>
          <span className="setting-value setting-value--small">
            {describeVoiceRate(voice.rate)} · {voice.rate.toFixed(2)}×
          </span>
        </div>
        <input
          type="range"
          min={MIN_VOICE_RATE}
          max={MAX_VOICE_RATE}
          step="0.05"
          value={voice.rate}
          onChange={(event) => onChange({ rate: Number(event.target.value) })}
          aria-label="Spoken reply speed"
          style={
            {
              "--range-fill": `${
                ((voice.rate - MIN_VOICE_RATE) /
                  (MAX_VOICE_RATE - MIN_VOICE_RATE)) *
                100
              }%`,
            } as CSSProperties
          }
        />
        <div className="range-labels">
          <span>Slower</span>
          <span>Faster</span>
        </div>
      </div>

      <Toggle
        checked={voice.retainTranscripts}
        onChange={(checked) => onChange({ retainTranscripts: checked })}
        label="Keep transcripts"
        description={`Off by default. When on, the last ${MAX_VOICE_HISTORY} transcript-and-reply pairs stay in local storage. Audio is never saved.`}
      />

      {voice.retainTranscripts && historyCount > 0 ? (
        <button type="button" className="button button--ghost button--small" onClick={onClearHistory}>
          <Icon name="trash" size={14} />
          Clear saved transcripts ({historyCount})
        </button>
      ) : null}

      <div className="settings-note">
        <Icon name="shield" size={17} />
        <p>
          There is no always-listening mode. Push-to-talk is the only capture
          path; releasing the key or hiding the window stops it. No audio file is
          written, and no real voice is cloned.
        </p>
      </div>
    </section>
  );
}
