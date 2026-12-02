import type { CharacterMood } from "../character/types";

/** The five approved Phase 2 stunts. */
export type StuntId = "flip" | "charge" | "victory" | "stretch" | "tumble";

/** Explicit events that can ask Tomo to cut loose. */
export type StuntTrigger = "task" | "session" | "rank" | "idle" | "drag";

export type StuntFrequency = "off" | "rare" | "normal" | "extra";

export type StuntDefinition = {
  id: StuntId;
  label: string;
  caption: string;
  mood: CharacterMood;
  durationMs: number;
  large: boolean;
  description: string;
};

export type StuntPlayback = {
  id: StuntId;
  mood: CharacterMood;
  durationMs: number;
  nonce: number;
};

export type SuppressionReason =
  | "frequency-off"
  | "hidden"
  | "compact"
  | "focus"
  | "fullscreen"
  | "quiet-hours"
  | "dnd"
  | "budget"
  | "cooldown"
  | "chance";

export type StuntDecision =
  | {
      type: "play";
      stunt: StuntId;
      mood: CharacterMood;
      durationMs: number;
      proactive: boolean;
    }
  | {
      type: "mood";
      mood: CharacterMood;
      proactive: boolean;
    }
  | {
      type: "suppress";
      reason: SuppressionReason;
    };

export type StuntContext = {
  frequency: StuntFrequency;
  reducedMotion: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  doNotDisturb: boolean;
  windowVisible: boolean;
  compact: boolean;
  focusActive: boolean;
  fullscreen: boolean;
  notificationBudget: number;
  notificationSpent: number;
  now: Date;
  lastStuntAt: number | null;
  random: () => number;
};
