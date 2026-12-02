import { useEffect, useRef } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { inTauri } from "./tauri";

/**
 * Detects the end of a native window drag. A real drag emits a burst of move
 * events; programmatic centering and compact-mode transitions emit only one or
 * two, so a small threshold keeps those from triggering a tumble.
 */
export function useWindowDragRelease(
  enabled: boolean,
  onRelease: () => void,
) {
  const callback = useRef(onRelease);
  callback.current = onRelease;

  useEffect(() => {
    if (!enabled || !inTauri()) return;

    let unlisten: (() => void) | null = null;
    let settle: number | null = null;
    let moves = 0;
    let lastMove = 0;
    let dragging = false;
    let active = true;

    const handleMove = () => {
      const now = Date.now();
      moves = now - lastMove < 900 ? moves + 1 : 1;
      lastMove = now;
      if (moves >= 4) dragging = true;

      if (settle !== null) window.clearTimeout(settle);
      settle = window.setTimeout(() => {
        settle = null;
        if (dragging) {
          dragging = false;
          callback.current();
        }
        moves = 0;
      }, 420);
    };

    void getCurrentWindow()
      .onMoved(handleMove)
      .then((stop) => {
        if (active) unlisten = stop;
        else stop();
      })
      .catch((error) => console.error(error));

    return () => {
      active = false;
      if (settle !== null) window.clearTimeout(settle);
      unlisten?.();
    };
  }, [enabled]);
}
