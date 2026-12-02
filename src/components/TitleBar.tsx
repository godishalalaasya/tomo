import { getCurrentWindow } from "@tauri-apps/api/window";
import { setCompactWindow } from "../lib/desktop";
import { inTauri } from "../lib/tauri";
import { BoarMark } from "./BoarMark";
import { Icon } from "./Icon";

export function TitleBar({
  compact = false,
  onExpand,
}: {
  compact?: boolean;
  onExpand?: () => void;
}) {
  async function minimize() {
    if (!inTauri()) return;
    try {
      await getCurrentWindow().minimize();
    } catch (error) {
      console.error(error);
    }
  }

  async function toggleMaximize() {
    if (!inTauri()) return;
    try {
      await getCurrentWindow().toggleMaximize();
    } catch (error) {
      console.error(error);
    }
  }

  async function enterCompact() {
    if (!inTauri()) return;
    try {
      await setCompactWindow(true);
    } catch (error) {
      console.error(error);
    }
  }

  async function close() {
    if (!inTauri()) return;
    try {
      await getCurrentWindow().close();
    } catch (error) {
      console.error(error);
    }
  }

  if (compact) {
    return (
      <header className="titlebar titlebar--compact" data-tauri-drag-region>
        <div className="titlebar__brand" data-tauri-drag-region>
          <span className="titlebar__mark">
            <BoarMark size={22} />
          </span>
          <span className="titlebar__name">Tomo</span>
        </div>
        <div className="titlebar__controls">
          <button
            type="button"
            onClick={() => onExpand?.()}
            aria-label="Wake Tomo to full window"
            title="Wake Tomo"
          >
            <Icon name="expand" size={14} />
          </button>
          <button
            type="button"
            className="titlebar__close"
            onClick={close}
            aria-label="Hide Tomo to tray"
            title="Hide to tray"
          >
            <Icon name="x" size={16} />
          </button>
        </div>
      </header>
    );
  }

  return (
    <header
      className="titlebar"
      data-tauri-drag-region
      onDoubleClick={(event) => {
        if ((event.target as HTMLElement).closest(".titlebar__controls")) return;
        void toggleMaximize();
      }}
    >
      <div className="titlebar__brand" data-tauri-drag-region>
        <span className="titlebar__mark">
          <BoarMark size={28} />
        </span>
        <span className="titlebar__name">Tomo</span>
        <span className="titlebar__tag">STUDY COMPANION</span>
      </div>

      <div className="titlebar__meta" data-tauri-drag-region>
        <span className="titlebar__status">
          <span className="status-dot" />
          Local-first
        </span>
        <span className="titlebar__version">v0.4.0</span>
      </div>

      <div className="titlebar__controls">
        <button type="button" onClick={minimize} aria-label="Minimize window">
          <Icon name="minus" size={16} />
        </button>
        <button type="button" onClick={toggleMaximize} aria-label="Maximize window">
          <Icon name="square" size={14} />
        </button>
        <button
          type="button"
          onClick={enterCompact}
          aria-label="Compact mode"
          title="Compact mode"
        >
          <Icon name="compact" size={14} />
        </button>
        <button
          type="button"
          className="titlebar__close"
          onClick={close}
          aria-label="Hide Tomo to tray"
          title="Hide to tray"
        >
          <Icon name="x" size={16} />
        </button>
      </div>
    </header>
  );
}
