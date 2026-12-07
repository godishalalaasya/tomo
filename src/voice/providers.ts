import type { VoiceProviderId } from "./model";

export type VoiceOption = {
  id: string;
  label: string;
  lang: string;
  local: boolean;
};

export type RecognitionHandlers = {
  onInterim: (text: string) => void;
  onFinal: (text: string) => void;
  onError: (message: string) => void;
  onEnd: () => void;
};

export type RecognitionSession = {
  stop: () => void;
  abort: () => void;
};

export interface SttProvider {
  id: VoiceProviderId;
  label: string;
  local: boolean;
  isSupported: () => boolean;
  start: (handlers: RecognitionHandlers) => RecognitionSession | null;
}

export interface TtsProvider {
  id: VoiceProviderId;
  label: string;
  local: boolean;
  isSupported: () => boolean;
  voices: () => VoiceOption[];
  speak: (
    text: string,
    options: { voiceName: string; rate: number },
  ) => boolean;
  cancel: () => void;
}

type SpeechRecognitionResultLike = {
  isFinal: boolean;
  length: number;
  [index: number]: { transcript: string };
};

type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
};

type SpeechRecognitionErrorLike = {
  error: string;
};

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorLike) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type RecognitionWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

const errorMessages: Record<string, string> = {
  "not-allowed":
    "Microphone permission was denied. Allow it for Tomo in Windows privacy settings.",
  "service-not-allowed":
    "Windows speech recognition is not allowed here. Check microphone permissions.",
  "audio-capture": "No microphone was found.",
  network: "The speech service could not be reached. Check your connection.",
  "no-speech": "No words caught. Hold push-to-talk and try again.",
  "language-not-supported": "This Windows speech language is not installed.",
};

function recognitionError(error: string) {
  return errorMessages[error] ?? `Speech input stopped (${error}).`;
}

function recognitionConstructor() {
  if (typeof window === "undefined") return null;
  const browser = window as RecognitionWindow;
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition ?? null;
}

export function speechInputSupported() {
  return recognitionConstructor() !== null;
}

export function speechOutputSupported() {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    "SpeechSynthesisUtterance" in window
  );
}

/**
 * Only local voices are offered. A remote speech-synthesis voice would upload
 * reply text, which this build does not allow.
 */
export function listSpeechVoices(): VoiceOption[] {
  if (!speechOutputSupported()) return [];
  return window.speechSynthesis
    .getVoices()
    .filter((voice) => voice.localService)
    .map((voice) => ({
      id: voice.voiceURI,
      label: `${voice.name} · ${voice.lang}`,
      lang: voice.lang,
      local: true,
    }));
}

/** Windows/WebView speech input. Only starts when push-to-talk calls it. */
export const windowsSttProvider: SttProvider = {
  id: "windows",
  label: "Windows / WebView speech",
  local: false,
  isSupported: speechInputSupported,
  start(handlers) {
    const Constructor = recognitionConstructor();
    if (!Constructor) {
      handlers.onError("Speech input is not available in this WebView.");
      return null;
    }

    let recognition: SpeechRecognitionLike;
    try {
      recognition = new Constructor();
    } catch {
      handlers.onError("Speech input could not start in this WebView.");
      return null;
    }

    let ended = false;
    let settled = false;
    let lastInterim = "";

    const finish = () => {
      if (ended) return;
      ended = true;
      handlers.onEnd();
    };

    const settle = (text: string) => {
      if (settled) return;
      const clean = text.trim();
      if (!clean) return;
      settled = true;
      handlers.onFinal(clean);
    };

    recognition.lang = navigator.language || "en-US";
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => handlers.onInterim("");
    recognition.onresult = (event) => {
      let interim = "";
      let final = "";
      for (let index = 0; index < event.results.length; index += 1) {
        const result = event.results[index];
        const text = result?.[0]?.transcript ?? "";
        if (result?.isFinal) final += text;
        else interim += text;
      }
      lastInterim = (final || interim).trim();
      handlers.onInterim(interim.trim());
      if (final.trim()) {
        handlers.onInterim("");
        settle(final);
      }
    };
    recognition.onerror = (event) => {
      if (event.error === "aborted") return;
      // The final result can arrive before the browser reports a benign end.
      if (settled) return;
      handlers.onError(recognitionError(event.error));
    };
    recognition.onend = () => {
      if (!settled) settle(lastInterim);
      finish();
    };

    try {
      recognition.start();
    } catch {
      handlers.onError("Speech input is already open.");
      return null;
    }

    return {
      stop: () => {
        try {
          recognition.stop();
        } catch {
          // The recognizer may have already ended on its own.
        }
      },
      abort: () => {
        settled = true;
        try {
          recognition.abort();
        } catch {
          // Already closed.
        }
      },
    };
  },
};

/**
 * The cloud slot is deliberately inert: no endpoint or key ships in the app.
 * Selecting it is blocked in Settings until a real opt-in provider exists.
 */
export const cloudSttProvider: SttProvider = {
  id: "cloud",
  label: "Cloud voice",
  local: false,
  isSupported: () => false,
  start(handlers) {
    handlers.onError(
      "Cloud voice is not configured in this build. No audio was sent.",
    );
    return null;
  },
};

export const windowsTtsProvider: TtsProvider = {
  id: "windows",
  label: "Windows installed voices",
  local: true,
  isSupported: speechOutputSupported,
  voices: listSpeechVoices,
  speak(text, options) {
    if (!speechOutputSupported()) return false;
    const clean = text.trim();
    if (!clean) return false;

    const utterance = new SpeechSynthesisUtterance(clean);
    const voices = window.speechSynthesis.getVoices();
    const localVoices = voices.filter((item) => item.localService);
    const preferred = options.voiceName
      ? localVoices.find(
          (item) =>
            item.voiceURI === options.voiceName || item.name === options.voiceName,
        )
      : undefined;
    // If the engine only exposes remote voices, skip synthesis instead of
    // quietly uploading the reply text. An empty list means the engine has not
    // loaded voices yet; Windows supplies a local default in that case.
    if (voices.length > 0 && localVoices.length === 0) return false;
    if (preferred ?? localVoices[0]) utterance.voice = preferred ?? localVoices[0];
    utterance.rate = options.rate;
    utterance.pitch = 1.02;
    utterance.volume = 1;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    return true;
  },
  cancel() {
    if (speechOutputSupported()) window.speechSynthesis.cancel();
  },
};

export const cloudTtsProvider: TtsProvider = {
  id: "cloud",
  label: "Cloud voice",
  local: false,
  isSupported: () => false,
  voices: () => [],
  speak: () => false,
  cancel: () => undefined,
};

export function getSttProvider(id: VoiceProviderId): SttProvider {
  return id === "cloud" ? cloudSttProvider : windowsSttProvider;
}

export function getTtsProvider(id: VoiceProviderId): TtsProvider {
  return id === "cloud" ? cloudTtsProvider : windowsTtsProvider;
}
