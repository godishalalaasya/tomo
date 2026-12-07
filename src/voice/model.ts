import type { View } from "../types";

export type VoiceProviderId = "windows" | "cloud";

export type VoiceConfig = {
  enabled: boolean;
  consentAccepted: boolean;
  inputProvider: VoiceProviderId;
  speakReplies: boolean;
  muted: boolean;
  voiceName: string;
  rate: number;
  pttHotkey: string;
  retainTranscripts: boolean;
};

export type VoiceExchange = {
  id: string;
  at: string;
  transcript: string;
  reply: string;
};

export type VoiceProviderInfo = {
  id: VoiceProviderId;
  label: string;
  detail: string;
  local: boolean;
  available: boolean;
};

export const DEFAULT_PTT_HOTKEY = "Alt+Shift+Space";
export const DEFAULT_VOICE_RATE = 1;
export const MIN_VOICE_RATE = 0.6;
export const MAX_VOICE_RATE = 1.6;
export const MAX_VOICE_HISTORY = 20;

export const DEFAULT_VOICE_CONFIG: VoiceConfig = {
  enabled: false,
  consentAccepted: false,
  inputProvider: "windows",
  speakReplies: true,
  muted: false,
  voiceName: "",
  rate: DEFAULT_VOICE_RATE,
  pttHotkey: DEFAULT_PTT_HOTKEY,
  retainTranscripts: false,
};

export const VOICE_INPUT_PROVIDERS: VoiceProviderInfo[] = [
  {
    id: "windows",
    label: "Windows / WebView speech",
    detail:
      "Uses the speech recognizer built into Windows and WebView2. On some systems the recognizer may use Microsoft's online speech service. Tomo only starts it while you hold push-to-talk.",
    local: false,
    available: true,
  },
  {
    id: "cloud",
    label: "Cloud voice",
    detail:
      "Reserved provider slot. No cloud endpoint, key, or audio upload is configured in this build.",
    local: false,
    available: false,
  },
];

/**
 * Spoken replies use the voices installed in Windows through the WebView's
 * speech-synthesis engine. Nothing is uploaded for synthesis.
 */
export const VOICE_OUTPUT_PROVIDERS: VoiceProviderInfo[] = [
  {
    id: "windows",
    label: "Windows installed voices",
    detail: "Speaks with the voices already installed on this PC.",
    local: true,
    available: true,
  },
  {
    id: "cloud",
    label: "Cloud voice",
    detail:
      "Reserved provider slot. No cloud endpoint or key is configured in this build.",
    local: false,
    available: false,
  },
];

export function normalizeVoiceConfig(value: unknown): VoiceConfig {
  const raw =
    value && typeof value === "object" ? (value as Record<string, unknown>) : {};

  const consentAccepted = raw.consentAccepted === true;
  const inputProvider: VoiceProviderId =
    raw.inputProvider === "cloud" && isVoiceProviderAvailable("cloud")
      ? "cloud"
      : "windows";
  const rate =
    typeof raw.rate === "number" && Number.isFinite(raw.rate)
      ? Math.round(
          Math.min(MAX_VOICE_RATE, Math.max(MIN_VOICE_RATE, raw.rate)) * 100,
        ) / 100
      : DEFAULT_VOICE_RATE;

  return {
    // The microphone can never be armed without the explicit privacy consent.
    enabled: raw.enabled === true && consentAccepted,
    consentAccepted,
    inputProvider,
    speakReplies: raw.speakReplies !== false,
    muted: raw.muted === true,
    voiceName:
      typeof raw.voiceName === "string" ? raw.voiceName.trim().slice(0, 200) : "",
    rate,
    pttHotkey:
      typeof raw.pttHotkey === "string" && raw.pttHotkey.trim()
        ? raw.pttHotkey.trim()
        : DEFAULT_PTT_HOTKEY,
    retainTranscripts: raw.retainTranscripts === true,
  };
}

export function isVoiceProviderAvailable(id: VoiceProviderId) {
  const provider =
    VOICE_INPUT_PROVIDERS.find((item) => item.id === id) ??
    VOICE_OUTPUT_PROVIDERS.find((item) => item.id === id);
  return provider?.available === true;
}

export function voiceProviderInfo(id: VoiceProviderId) {
  return VOICE_INPUT_PROVIDERS.find((item) => item.id === id) ?? null;
}

export function describeVoiceRate(rate: number) {
  if (rate < 0.9) return "Slower";
  if (rate > 1.1) return "Faster";
  return "Normal";
}

export function normalizeVoiceHistory(value: unknown): VoiceExchange[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const history: VoiceExchange[] = [];

  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const raw = item as Record<string, unknown>;
    const transcript =
      typeof raw.transcript === "string" ? raw.transcript.trim().slice(0, 500) : "";
    const reply = typeof raw.reply === "string" ? raw.reply.trim().slice(0, 1000) : "";
    if (!transcript || !reply) continue;
    const at =
      typeof raw.at === "string" && !Number.isNaN(Date.parse(raw.at))
        ? raw.at
        : new Date().toISOString();
    const id =
      typeof raw.id === "string" && raw.id.trim()
        ? raw.id.trim()
        : `voice-${history.length}-${Date.parse(at)}`;
    if (seen.has(id)) continue;
    seen.add(id);
    history.push({ id, at, transcript, reply });
    if (history.length >= MAX_VOICE_HISTORY) break;
  }

  return history;
}

export type VoiceIntentKind =
  | "start"
  | "pause"
  | "resume"
  | "skip"
  | "end"
  | "status"
  | "navigate"
  | "add-task"
  | "help"
  | "unknown";

export type VoiceIntent = {
  kind: VoiceIntentKind;
  raw: string;
  view?: View;
  taskTitle?: string;
};

const navigationTargets: { pattern: RegExp; view: View; label: string }[] = [
  { pattern: /\btoday\b/, view: "today", label: "Today" },
  { pattern: /\bfocus( room)?\b/, view: "focus", label: "Focus room" },
  { pattern: /\b(study )?path\b/, view: "path", label: "Study path" },
  { pattern: /\b(study )?log\b/, view: "log", label: "Study log" },
  { pattern: /\bprogress\b/, view: "progress", label: "Progress" },
  { pattern: /\bsettings?\b/, view: "settings", label: "Settings" },
];

export function navigationLabel(view: View) {
  return (
    navigationTargets.find((target) => target.view === view)?.label ?? "Tomo"
  );
}

function normalizeTranscript(transcript: string) {
  return transcript
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[^a-z0-9:'\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractTaskTitle(transcript: string) {
  const match = transcript.match(
    /^(?:add|new|create)\s+(?:a\s+)?task\s+(?:to\s+|called\s+|for\s+)?(.+)$/i,
  );
  if (match) return match[1].trim();
  const reminder = transcript.match(/^(?:remind me to|add to my list|note down)\s+(.+)$/i);
  return reminder?.[1]?.trim() ?? "";
}

/** Maps a recognition transcript to one explicit, local action. */
export function parseVoiceCommand(transcript: string): VoiceIntent {
  const raw = transcript.trim();
  const text = normalizeTranscript(raw);
  if (!text) return { kind: "unknown", raw };

  if (/^(help|what can you do|what can i say|commands)\b/.test(text)) {
    return { kind: "help", raw };
  }

  const taskTitle = extractTaskTitle(raw);
  if (taskTitle) return { kind: "add-task", raw, taskTitle };

  if (/^(open|go to|show|switch to)\b/.test(text)) {
    const target = navigationTargets.find((item) => item.pattern.test(text));
    if (target) return { kind: "navigate", raw, view: target.view };
  }

  if (
    /\b(status|time left|how much time|how long left|how am i doing|what's left|whats left)\b/.test(
      text,
    )
  ) {
    return { kind: "status", raw };
  }

  if (/^(pause|hold|hold on|wait|take a breath|stop the clock)\b/.test(text)) {
    return { kind: "pause", raw };
  }

  if (/\b(resume|continue|unpause|carry on|back to it)\b/.test(text)) {
    return { kind: "resume", raw };
  }

  if (/\b(skip|next phase|next round)\b/.test(text)) {
    return { kind: "skip", raw };
  }

  if (
    /^(?:end|stop|finish|quit)(?: it| this| that|(?: the)? (?:session|round|timer|clock))?$/.test(
      text,
    )
  ) {
    return { kind: "end", raw };
  }

  if (
    /\b(start|begin|let's go|lets go|hit it|focus up|start the clock|start focus|start a session)\b/.test(
      text,
    )
  ) {
    return { kind: "start", raw };
  }

  return { kind: "unknown", raw };
}

export type VoiceReplyContext = {
  phase: "focus" | "short-break" | "long-break";
  running: boolean;
  paused: boolean;
  remainingSeconds: number;
  todayFocus: number;
  dailyGoal: number;
};

function clockLabel(seconds: number) {
  const safe = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

function phaseLabel(phase: VoiceReplyContext["phase"]) {
  if (phase === "short-break") return "short break";
  if (phase === "long-break") return "long break";
  return "focus";
}

/** Short, loud replies. No guilt, no streak debt, no nagging. */
export function voiceReply(intent: VoiceIntent, context: VoiceReplyContext) {
  const phase = phaseLabel(context.phase);
  const today = `${context.todayFocus} of ${context.dailyGoal} minutes`;

  switch (intent.kind) {
    case "start":
      return context.running
        ? "Clock's already moving. Point me at the hard part."
        : "Clock's live. Point me at the hard part and swing.";
    case "pause":
      return context.running
        ? "Clock's holding. Breathe. It is not going anywhere."
        : "Clock's already still. Say start focus when you're ready.";
    case "resume":
      return context.running
        ? "Already moving. Keep swinging."
        : context.paused && context.remainingSeconds > 0
          ? "Back on the clock. Let's go."
          : context.remainingSeconds > 0
            ? "Nothing paused. Say start focus and I'll start the round."
            : "Nothing to resume. Say start focus and I'll start the round.";
    case "skip":
      return context.phase === "focus"
        ? "Focus skipped. No penalty. Take the break or start fresh."
        : "Break skipped. Back to it when you're ready.";
    case "end":
      return context.running
        ? "Session ended early. Nothing lost. No guilt."
        : "No session running. Nothing to end.";
    case "status":
      return context.running
        ? `${clockLabel(context.remainingSeconds)} left in this ${phase}. ${today} done today.`
        : context.paused && context.remainingSeconds > 0
          ? `${clockLabel(context.remainingSeconds)} left in this ${phase}. Clock's holding. ${today} done today.`
          : `The ${phase} clock is ready. ${today} done today. No debt.`;
    case "navigate":
      return `Opening ${navigationLabel(intent.view ?? "today")}.`;
    case "add-task":
      return `Target added: ${intent.taskTitle ?? "untitled"}. It's already on my list.`;
    case "help":
      return "Try: start focus, pause, resume, status, skip, end session, open progress, or add task plus a name.";
    case "unknown":
      return intent.raw
        ? `I caught "${intent.raw}" but I'm not sure. Try start focus, status, open progress, or add task plus a name.`
        : "I didn't catch that. Hold push-to-talk and try again.";
  }
}
