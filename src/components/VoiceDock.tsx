import { useEffect, useState, type KeyboardEvent, type PointerEvent } from "react";
import { formatHotkey } from "../lib/hotkey";
import { Icon } from "./Icon";

/**
 * Visible push-to-talk control and microphone indicator. It is rendered only
 * when voice input is opted in, and it is the single place the in-app button
 * requests capture.
 */
export function VoiceDock({
  enabled,
  listening,
  interim,
  error,
  hotkey,
  onStart,
  onStop,
  onDismissError,
}: {
  enabled: boolean;
  listening: boolean;
  interim: string;
  error: string | null;
  hotkey: string;
  onStart: () => void;
  onStop: () => void;
  onDismissError: () => void;
}) {
  const [pressed, setPressed] = useState(false);

  useEffect(() => {
    if (!listening) setPressed(false);
  }, [listening]);

  useEffect(() => {
    if (!error) return;
    const timer = window.setTimeout(onDismissError, 8000);
    return () => window.clearTimeout(timer);
  }, [error, onDismissError]);

  if (!enabled) return null;

  const begin = () => {
    setPressed(true);
    onStart();
  };
  const end = () => {
    setPressed(false);
    onStop();
  };

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    begin();
  };
  const onPointerUp = (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    end();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    if (!event.repeat) begin();
  };
  const onKeyUp = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    end();
  };

  return (
    <div className={`voice-dock ${listening ? "is-listening" : ""}`}>
      {error ? (
        <div className="voice-dock__error" role="alert">
          <Icon name="info" size={14} />
          <span>{error}</span>
          <button
            type="button"
            className="button button--ghost button--icon"
            aria-label="Dismiss voice message"
            onClick={onDismissError}
          >
            <Icon name="x" size={12} />
          </button>
        </div>
      ) : null}

      <button
        type="button"
        className={`voice-dock__button ${listening ? "is-listening" : ""} ${
          pressed ? "is-pressed" : ""
        }`}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        onBlur={() => {
          if (pressed || listening) end();
        }}
        aria-pressed={listening}
        aria-label={listening ? "Listening. Release to send." : "Hold to talk to Tomo"}
      >
        <span className="voice-dock__icon">
          <Icon name="mic" size={17} />
        </span>
        <span className="voice-dock__copy">
          <strong>{listening ? "Listening…" : "Hold to talk"}</strong>
          <small>
            {listening
              ? interim || "Release to send. Nothing is saved."
              : formatHotkey(hotkey)}
          </small>
        </span>
        <span className="voice-dock__bars" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </button>

      {listening ? (
        <span className="voice-dock__privacy">
          <Icon name="shield" size={12} />
          Microphone open only while held
        </span>
      ) : null}
    </div>
  );
}
