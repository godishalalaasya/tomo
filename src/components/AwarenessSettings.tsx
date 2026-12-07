import type { Settings } from "../types";
import type { ActivitySnapshot } from "../lib/desktop";
import { ACTIVITY_POLL_MS } from "../lib/useActivityAwareness";
import { Icon } from "./Icon";
import { Toggle } from "./Toggle";

function idleLabel(seconds: number): string {
  if (seconds < 60) return "Just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}

export function AwarenessSettings({
  settings,
  snapshot,
  onChange,
}: {
  settings: Settings;
  snapshot: ActivitySnapshot | null;
  onChange: (patch: Partial<Settings>) => void;
}) {
  return (
    <section className="panel settings-panel">
      <div className="panel__header">
        <div>
          <span className="eyebrow">AWARENESS</span>
          <h2>Know when to stay quiet</h2>
        </div>
        <Icon name="shield" size={18} className="panel__spark" />
      </div>

      <Toggle
        checked={settings.activityAwareness}
        onChange={(checked) => onChange({ activityAwareness: checked })}
        label="Activity awareness"
        description="Off by default. Adds Windows Focus Assist / DND and system-idle suppression to stunts and scheduled appearances."
      />

      {settings.activityAwareness ? (
        <>
          <div className="awareness-grid">
            <div className="awareness-stat">
              <span>Fullscreen app</span>
              <strong>
                {snapshot ? (snapshot.fullscreen ? "Quiet" : "Clear") : "—"}
              </strong>
            </div>
            <div className="awareness-stat">
              <span>Windows DND</span>
              <strong>
                {snapshot ? (snapshot.osDnd ? "On" : "Off") : "—"}
              </strong>
            </div>
            <div className="awareness-stat">
              <span>System idle</span>
              <strong>
                {snapshot ? idleLabel(snapshot.idleSeconds) : "—"}
              </strong>
            </div>
          </div>
          <p className="settings-hint">
            While Tomo is visible, it reads these three signals every{" "}
            {ACTIVITY_POLL_MS / 1000} seconds. Scheduled appearances take one
            fresh reading when they fire. No keystrokes, screen pixels, window
            titles, browsing history, or content are read, and awareness never
            awards progress.
          </p>
        </>
      ) : (
        <p className="settings-hint">
          Awareness is off. Tomo uses only the manual DND toggle and quiet hours
          above. No activity queries run while this is off.
        </p>
      )}

      <div className="settings-note">
        <Icon name="shield" size={17} />
        <p>
          Fullscreen suppression for stunts still uses the Phase 2 foreground
          window check. Turning awareness off removes the extra OS DND and
          system-idle effects immediately.
        </p>
      </div>
    </section>
  );
}
