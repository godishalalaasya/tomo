import { useEffect } from "react";
import { Icon } from "./Icon";

export function VoiceConsent({
  onAccept,
  onCancel,
}: {
  onAccept: () => void;
  onCancel: () => void;
}) {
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
        className="session-modal voice-consent"
        role="dialog"
        aria-modal="true"
        aria-labelledby="voice-consent-title"
      >
        <div className="session-modal__mark">
          <Icon name="mic" size={22} />
        </div>
        <span className="eyebrow">MICROPHONE · EXPLICIT OPT-IN</span>
        <h2 id="voice-consent-title">Before the mic opens</h2>
        <p>
          Tomo only listens while you hold push-to-talk. The listening pill is
          always visible, release stops capture, and Tomo never records or saves
          audio.
        </p>

        <ul className="voice-consent__list">
          <li>
            Speech recognition comes from the speech engine built into Windows
            and WebView2. On some systems that engine may send audio to
            Microsoft&apos;s online speech service.
          </li>
          <li>
            Spoken replies use voices already installed on this PC. No audio or
            text is sent anywhere for synthesis.
          </li>
          <li>
            Transcripts are not kept unless you turn on that separate setting.
            There is no always-listening mode.
          </li>
          <li>
            Tomo never clones a real voice. This build has no cloud endpoint or
            key configured.
          </li>
        </ul>

        <div className="session-modal__actions">
          <button
            type="button"
            className="button button--primary"
            autoFocus
            onClick={onAccept}
          >
            <Icon name="mic" size={16} />
            Enable push-to-talk
          </button>
          <button
            type="button"
            className="button button--ghost"
            onClick={onCancel}
          >
            Keep voice off
          </button>
        </div>
        <p className="settings-hint">
          You can revoke this at any time in Settings. Turning voice off closes
          the microphone path immediately.
        </p>
      </div>
    </div>
  );
}
