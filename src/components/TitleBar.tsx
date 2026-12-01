import { getCurrentWindow } from "@tauri-apps/api/window";
import { inTauri } from "../lib/tauri";
import { BoarMark } from "./BoarMark";
import { Icon } from "./Icon";

export function TitleBar() {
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

  async function close() {
    if (!inTauri()) return;
    try {
      await getCurrentWindow().close();
    } catch (error) {
      console.error(error);
    }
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
        <span className="titlebar__version">v0.2.0</span>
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
          className="titlebar__close"
          onClick={close}
          aria-label="Close Tomo"
        >
          <Icon name="x" size={16} />
        </button>
      </div>
    </header>
  );
}
