import type { CSSProperties } from "react";
import { AnimationAdapter } from "../character/AnimationAdapter";
import { STUNT_DEFINITIONS } from "../stunts/policy";
import type { StuntPlayback } from "../stunts/types";

export function StuntOverlay({ stunt }: { stunt: StuntPlayback | null }) {
  if (!stunt) return null;

  const definition = STUNT_DEFINITIONS[stunt.id];

  return (
    <div
      key={stunt.nonce}
      id="tomo-stunt-layer"
      className={`stunt-layer stunt-layer--${stunt.id}`}
      style={
        {
          "--stunt-duration": `${stunt.durationMs}ms`,
        } as CSSProperties
      }
      aria-hidden="true"
    >
      <div className="stunt-layer__stage">
        <div className="stunt-layer__character">
          <AnimationAdapter mood={stunt.mood} />
        </div>
      </div>
      <span className="stunt-layer__caption">{definition.caption}</span>
    </div>
  );
}
