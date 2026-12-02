import type {
  StuntContext,
  StuntDecision,
  StuntDefinition,
  StuntFrequency,
  StuntId,
  StuntTrigger,
  SuppressionReason,
} from "./types";

export const DEFAULT_STUNT_FREQUENCY: StuntFrequency = "rare";
export const DEFAULT_STUNT_BUDGET = 3;
export const DEFAULT_QUIET_HOURS_START = "22:00";
export const DEFAULT_QUIET_HOURS_END = "07:00";

export const STUNT_DEFINITIONS: Record<StuntId, StuntDefinition> = {
  flip: {
    id: "flip",
    label: "Front flip",
    caption: "WATCH THIS!",
    mood: "celebrating",
    durationMs: 1000,
    large: true,
    description: "A full somersault after a focus session.",
  },
  charge: {
    id: "charge",
    label: "Boar charge",
    caption: "OUT OF MY WAY!",
    mood: "happy",
    durationMs: 1800,
    large: true,
    description: "A cross-window charge after a task falls.",
  },
  victory: {
    id: "victory",
    label: "Victory pose",
    caption: "THAT'S MY HUMAN!",
    mood: "celebrating",
    durationMs: 1600,
    large: true,
    description: "A golden pose for a finished session or task.",
  },
  stretch: {
    id: "stretch",
    label: "Stretch and yawn",
    caption: "HHHAAAWN...",
    mood: "sleepy",
    durationMs: 1900,
    large: true,
    description: "A long-idle stretch, never a guilt trip.",
  },
  tumble: {
    id: "tumble",
    label: "Drag tumble",
    caption: "I MEANT TO DO THAT.",
    mood: "happy",
    durationMs: 1000,
    large: true,
    description: "A wobble after the window is dragged.",
  },
};

export const STUNT_PREVIEWS: StuntId[] = [
  "flip",
  "charge",
  "victory",
  "stretch",
  "tumble",
];

export const STUNT_FREQUENCY_OPTIONS: {
  id: StuntFrequency;
  label: string;
  description: string;
}[] = [
  {
    id: "off",
    label: "Off",
    description: "No automatic stunts. Rehearse still works.",
  },
  {
    id: "rare",
    label: "Rare",
    description: "Milestones and the occasional quiet stretch.",
  },
  {
    id: "normal",
    label: "Normal",
    description: "Most wins get a reaction.",
  },
  {
    id: "extra",
    label: "Extra",
    description: "Every win, and a livelier idle.",
  },
];

const TRIGGER_STUNTS: Record<StuntTrigger, StuntId[]> = {
  session: ["victory", "flip"],
  rank: ["victory"],
  task: ["charge", "victory"],
  idle: ["stretch"],
  drag: ["tumble"],
};

const TRIGGER_CHANCE: Record<
  Exclude<StuntFrequency, "off">,
  Record<StuntTrigger, number>
> = {
  rare: { task: 0.35, session: 1, rank: 1, idle: 0.45, drag: 0.5 },
  normal: { task: 0.7, session: 1, rank: 1, idle: 0.75, drag: 0.8 },
  extra: { task: 1, session: 1, rank: 1, idle: 1, drag: 1 },
};

const COOLDOWN_MS: Record<Exclude<StuntFrequency, "off">, number> = {
  rare: 90_000,
  normal: 30_000,
  extra: 8_000,
};

const IDLE_DELAY_MS: Record<StuntFrequency, number> = {
  off: 30 * 60_000,
  rare: 30 * 60_000,
  normal: 20 * 60_000,
  extra: 10 * 60_000,
};

export function idleDelayMs(frequency: StuntFrequency) {
  return IDLE_DELAY_MS[frequency];
}

export function parseTimeToMinutes(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function isWithinQuietHours(
  now: Date,
  enabled: boolean,
  start: string,
  end: string,
) {
  if (!enabled) return false;

  const startMinutes = parseTimeToMinutes(start);
  const endMinutes = parseTimeToMinutes(end);
  if (startMinutes === null || endMinutes === null) return false;
  if (startMinutes === endMinutes) return false;

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  if (startMinutes < endMinutes) {
    return nowMinutes >= startMinutes && nowMinutes < endMinutes;
  }
  return nowMinutes >= startMinutes || nowMinutes < endMinutes;
}

function suppress(reason: SuppressionReason): StuntDecision {
  return { type: "suppress", reason };
}

/**
 * Pure decision logic so the suppression matrix can be tested without a
 * browser. The director adds "one stunt at a time" on top of this.
 */
export function chooseStunt(
  trigger: StuntTrigger,
  context: StuntContext,
): StuntDecision {
  if (context.frequency === "off") return suppress("frequency-off");
  if (!context.windowVisible) return suppress("hidden");
  if (context.compact) return suppress("compact");
  if (context.focusActive) return suppress("focus");
  if (context.fullscreen) return suppress("fullscreen");
  if (
    isWithinQuietHours(
      context.now,
      context.quietHoursEnabled,
      context.quietHoursStart,
      context.quietHoursEnd,
    )
  ) {
    return suppress("quiet-hours");
  }
  if (context.doNotDisturb) return suppress("dnd");

  const proactive = trigger === "idle";
  if (proactive && context.notificationSpent >= context.notificationBudget) {
    return suppress("budget");
  }

  // A finished session or rank-up is a milestone. It can follow another stunt
  // immediately; the director still guarantees one at a time.
  if (
    trigger !== "session" &&
    trigger !== "rank" &&
    context.lastStuntAt !== null &&
    context.now.getTime() - context.lastStuntAt <
      COOLDOWN_MS[context.frequency]
  ) {
    return suppress("cooldown");
  }

  const chance = TRIGGER_CHANCE[context.frequency][trigger];
  if (context.random() >= chance) return suppress("chance");

  const allowed = TRIGGER_STUNTS[trigger];
  const index = Math.min(
    allowed.length - 1,
    Math.floor(context.random() * allowed.length),
  );
  const stunt = STUNT_DEFINITIONS[allowed[index]];

  if (context.reducedMotion) {
    // Small mood reactions remain, but jumps, flips, and charges do not.
    return { type: "mood", mood: stunt.mood, proactive };
  }

  return {
    type: "play",
    stunt: stunt.id,
    mood: stunt.mood,
    durationMs: stunt.durationMs,
    proactive,
  };
}
