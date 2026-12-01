import type { ReactElement } from "react";

/** The six moods every character renderer must support. */
export type CharacterMood =
  | "idle"
  | "happy"
  | "sleepy"
  | "thinking"
  | "encouraging"
  | "celebrating";

export type CharacterAnimationProps = {
  mood: CharacterMood;
  reducedMotion?: boolean;
  className?: string;
};

/**
 * Renderer contract for the companion. The Phase 1 SVG renderer is the
 * default, but a sprite-sheet or Rive renderer can implement this type and be
 * swapped in without touching any view.
 */
export type CharacterAnimationAdapter = (
  props: CharacterAnimationProps,
) => ReactElement;
