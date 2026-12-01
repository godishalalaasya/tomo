import { TomoCharacter } from "../components/TomoCharacter";
import type {
  CharacterAnimationAdapter,
  CharacterAnimationProps,
} from "./types";

/**
 * Phase 1 renderer: inline SVG with lightweight CSS mood styling.
 *
 * Swap this out for a sprite-sheet or Rive renderer by implementing
 * `CharacterAnimationAdapter` and changing the default below. Views only use
 * `<AnimationAdapter />`, so they never need to know which renderer is active.
 */
export const SvgCharacterAdapter: CharacterAnimationAdapter = ({
  mood,
  className,
}) => <TomoCharacter mood={mood} className={className} />;

export function AnimationAdapter({
  adapter = SvgCharacterAdapter,
  ...props
}: CharacterAnimationProps & {
  adapter?: CharacterAnimationAdapter;
}) {
  return adapter(props);
}
