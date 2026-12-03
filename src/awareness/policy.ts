/**
 * Opt-in activity awareness.
 *
 * Awareness only tells Tomo when to stay quiet. It never awards progress,
 * records content, or runs while the user has not opted in. The native shell
 * returns just two values: seconds since the last keyboard/mouse input and
 * whether Windows is in a quiet notification state.
 */

export const AWARENESS_POLL_MS = 8_000;
export const AWARENESS_IDLE_THRESHOLD_SECONDS = 180;

export type ActivitySnapshot = {
  idleSeconds: number;
  doNotDisturb: boolean;
};

export const EMPTY_ACTIVITY_SNAPSHOT: ActivitySnapshot = {
  idleSeconds: 0,
  doNotDisturb: false,
};

function clampIdle(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.min(86_400, Math.max(0, Math.round(value)));
}

/**
 * Normalizes the native `[idleSeconds, doNotDisturb]` tuple or an object with
 * the same values. Bad data becomes the safe "active, not disturbed" state.
 */
export function normalizeActivitySnapshot(value: unknown): ActivitySnapshot {
  if (Array.isArray(value)) {
    return {
      idleSeconds: clampIdle(value[0]),
      doNotDisturb: value[1] === true,
    };
  }
  if (value && typeof value === "object") {
    const raw = value as Record<string, unknown>;
    return {
      idleSeconds: clampIdle(raw.idleSeconds),
      doNotDisturb: raw.doNotDisturb === true,
    };
  }
  return { ...EMPTY_ACTIVITY_SNAPSHOT };
}

export function isSystemIdle(
  snapshot: ActivitySnapshot,
  thresholdSeconds = AWARENESS_IDLE_THRESHOLD_SECONDS,
): boolean {
  return snapshot.idleSeconds >= thresholdSeconds;
}

/** Idle suppression is inert until the user opts in. */
export function isAwarenessIdle(
  enabled: boolean,
  snapshot: ActivitySnapshot,
  thresholdSeconds = AWARENESS_IDLE_THRESHOLD_SECONDS,
): boolean {
  return enabled && isSystemIdle(snapshot, thresholdSeconds);
}

/**
 * Manual DND always wins. OS-level DND only applies while awareness is on, so
 * switching awareness off removes every awareness effect immediately.
 */
export function effectiveDoNotDisturb(
  manual: boolean,
  awarenessEnabled: boolean,
  snapshot: ActivitySnapshot,
): boolean {
  return manual || (awarenessEnabled && snapshot.doNotDisturb);
}
