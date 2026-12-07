import type { Settings } from "../types";
import { Icon } from "./Icon";
import { Toggle } from "./Toggle";

export function LaunchSettings({
  settings,
  onAutostartChange,
  onStartHiddenChange,
}: {
  settings: Settings;
  onAutostartChange: (enabled: boolean) => void;
  onStartHiddenChange: (enabled: boolean) => void;
}) {
  return (
    <section className="panel settings-panel">
      <div className="panel__header">
        <div>
          <span className="eyebrow">WINDOWS STARTUP</span>
          <h2>Come back on your terms</h2>
        </div>
        <Icon name="settings" size={18} className="panel__spark" />
      </div>

      <Toggle
        checked={settings.autostart}
        onChange={onAutostartChange}
        label="Start with Windows"
        description="Adds one entry to your Windows startup list. Off by default."
      />

      <Toggle
        checked={settings.startHidden}
        onChange={onStartHiddenChange}
        label="Start hidden in the tray"
        description="Launch quietly and wait for the hotkey or tray click. This only affects the next launch."
      />

      <p className="settings-hint">
        Autostart points at the current Tomo executable. If you move the portable
        app, Tomo repairs the startup path the next time you launch the moved
        copy. Both settings stay local and can be reset with Clear local data.
      </p>

      <div className="settings-note">
        <Icon name="shield" size={17} />
        <p>
          Tomo never creates a scheduled task, service, or background watcher.
          Autostart is a single Windows Run entry, and start-hidden is one local
          flag read before the window appears.
        </p>
      </div>
    </section>
  );
}
