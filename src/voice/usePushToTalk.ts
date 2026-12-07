import { useCallback, useEffect, useRef, useState } from "react";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import {
  PTT_START_EVENT,
  PTT_STOP_EVENT,
} from "../lib/desktop";
import { eventMatchesHotkey } from "../lib/hotkey";
import { inTauri } from "../lib/tauri";
import type { VoiceConfig } from "./model";
import {
  getSttProvider,
  speechInputSupported,
  type RecognitionSession,
} from "./providers";

/**
 * Push-to-talk only. The microphone is opened inside start() and released on
 * stop/abort, page hide, or unmount. No audio is recorded or persisted.
 */
export function usePushToTalk({
  config,
  windowVisible,
  compact,
  onCommand,
  onNotice,
}: {
  config: VoiceConfig;
  windowVisible: boolean;
  compact: boolean;
  onCommand: (transcript: string) => void;
  onNotice: (message: string) => void;
}) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);

  const sessionRef = useRef<RecognitionSession | null>(null);
  const listeningRef = useRef(false);
  const mountedRef = useRef(true);
  const configRef = useRef(config);
  const compactRef = useRef(compact);
  const commandRef = useRef(onCommand);
  const noticeRef = useRef(onNotice);
  configRef.current = config;
  compactRef.current = compact;
  commandRef.current = onCommand;
  noticeRef.current = onNotice;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      sessionRef.current?.abort();
      sessionRef.current = null;
      listeningRef.current = false;
    };
  }, []);

  const stop = useCallback(() => {
    sessionRef.current?.stop();
  }, []);

  const abort = useCallback(() => {
    sessionRef.current?.abort();
    sessionRef.current = null;
    listeningRef.current = false;
    if (mountedRef.current) {
      setListening(false);
      setInterim("");
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const start = useCallback(() => {
    const current = configRef.current;
    if (!current.enabled || !current.consentAccepted) return;
    if (compactRef.current) {
      noticeRef.current(
        "Restore the full Tomo window before using push-to-talk. The listening indicator must be visible.",
      );
      return;
    }
    if (document.hidden) {
      noticeRef.current("Bring Tomo into view before using push-to-talk.");
      return;
    }
    if (listeningRef.current) return;

    const provider = getSttProvider(current.inputProvider);
    if (!provider.isSupported()) {
      setError(
        current.inputProvider === "cloud"
          ? "Cloud voice is not configured. No audio was sent."
          : "Speech input is not available in this WebView.",
      );
      return;
    }

    setError(null);
    setInterim("");

    const session = provider.start({
      onInterim: (text) => {
        if (mountedRef.current) setInterim(text);
      },
      onFinal: (text) => {
        if (mountedRef.current) setInterim("");
        commandRef.current(text);
      },
      onError: (message) => {
        if (mountedRef.current) setError(message);
        noticeRef.current(message);
      },
      onEnd: () => {
        sessionRef.current = null;
        listeningRef.current = false;
        if (mountedRef.current) {
          setListening(false);
          setInterim("");
        }
      },
    });

    if (!session) {
      if (mountedRef.current) {
        setError("Speech input could not start.");
      }
      return;
    }

    sessionRef.current = session;
    listeningRef.current = true;
    setListening(true);
  }, []);

  // Global hotkey from the native shell. The native side only forwards press
  // and release; the WebView still owns microphone permission and capture.
  useEffect(() => {
    if (!inTauri() || !config.enabled) return;

    let disposed = false;
    const unlisteners: UnlistenFn[] = [];

    void (async () => {
      const startUnlisten = await listen(PTT_START_EVENT, () => {
        if (!disposed) start();
      });
      if (disposed) {
        startUnlisten();
        return;
      }
      unlisteners.push(startUnlisten);

      const stopUnlisten = await listen(PTT_STOP_EVENT, () => {
        if (!disposed) stop();
      });
      if (disposed) {
        stopUnlisten();
        return;
      }
      unlisteners.push(stopUnlisten);
    })();

    return () => {
      disposed = true;
      unlisteners.forEach((unlisten) => unlisten());
    };
  }, [config.enabled, start, stop]);

  // Focused-window fallback, used by the browser smoke build when the native
  // accelerator is unavailable.
  useEffect(() => {
    if (!config.enabled) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || !eventMatchesHotkey(event, config.pttHotkey)) return;
      event.preventDefault();
      start();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (!eventMatchesHotkey(event, config.pttHotkey)) return;
      event.preventDefault();
      stop();
    };

    // Bubble phase, so the settings hotkey recorder can consume a keystroke in
    // its capture listener and prevent push-to-talk from arming at the same
    // time.
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [config.enabled, config.pttHotkey, start, stop]);

  // Never leave the microphone open when the window disappears or the tab is
  // backgrounded.
  useEffect(() => {
    if (!windowVisible) abort();
  }, [abort, windowVisible]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) abort();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [abort]);

  return {
    listening,
    interim,
    error,
    supported: speechInputSupported(),
    start,
    stop,
    abort,
    clearError,
  };
}
