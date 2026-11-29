import { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { LeafSprout } from "./components/LeafSprout";
import "./App.css";

function App() {
  const [manualPaused, setManualPaused] = useState(false);
  const [visible, setVisible] = useState(true);
  const [alwaysOnTop, setAlwaysOnTop] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [breathing, setBreathing] = useState(false);
  const [blinking, setBlinking] = useState(false);
  const [status, setStatus] = useState("settling in");

  const paused = manualPaused || !visible;

  useEffect(() => {
    // Ask Rust to install the click-through window region once WebView2 exists.
    invoke("apply_window_region").catch((error) => console.error(error));
    invoke<string>("debug_window_info")
      .then((info) => console.info(info))
      .catch((error) => console.error(error));

    const unlistenPromise = listen<boolean>("tomo://visibility", (event) => {
      setVisible(event.payload);
      setStatus(event.payload ? "back with you" : "resting");
    });

    const onVisibility = () => {
      setVisible(document.visibilityState !== "hidden");
    };
    document.addEventListener("visibilitychange", onVisibility);

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => setReducedMotion(motionQuery.matches);
    updateMotion();
    motionQuery.addEventListener("change", updateMotion);

    return () => {
      unlistenPromise.then((unlisten) => unlisten());
      document.removeEventListener("visibilitychange", onVisibility);
      motionQuery.removeEventListener("change", updateMotion);
    };
  }, []);

  useEffect(() => {
    if (paused) {
      setBreathing(false);
      setBlinking(false);
      return;
    }

    const timers = new Set<number>();
    const later = (callback: () => void, delay: number) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        callback();
      }, delay);
      timers.add(id);
    };

    const breathe = () => {
      setBreathing(true);
      later(() => setBreathing(false), 2200);
      later(breathe, 5200 + Math.random() * 1600);
    };

    const blink = () => {
      setBlinking(true);
      later(() => setBlinking(false), 160);
      later(blink, 4200 + Math.random() * 3000);
    };

    later(breathe, 700);
    later(blink, 1300);

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
      setBreathing(false);
      setBlinking(false);
    };
  }, [paused]);

  const rootClass = useMemo(() => {
    const classes = ["app"];
    if (paused) classes.push("is-paused");
    if (reducedMotion) classes.push("reduced-motion");
    if (breathing) classes.push("is-breathing");
    if (blinking) classes.push("is-blinking");
    return classes.join(" ");
  }, [paused, reducedMotion, breathing, blinking]);

  async function startDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    if ((event.target as HTMLElement).closest(".hud")) return;

    try {
      await getCurrentWindow().startDragging();
    } catch (error) {
      console.error("drag failed", error);
    }
  }

  async function toggleAlwaysOnTop() {
    const next = !alwaysOnTop;
    try {
      await getCurrentWindow().setAlwaysOnTop(next);
      setAlwaysOnTop(next);
      setStatus(next ? "staying on top" : "living in the stack");
    } catch (error) {
      console.error("always-on-top failed", error);
    }
  }

  async function hideForThreeSeconds() {
    setStatus("taking a tiny break");
    try {
      await invoke("hide_for_test", { ms: 3000 });
    } catch (error) {
      console.error("hide test failed", error);
    }
  }

  async function applyChildRegion() {
    try {
      await invoke("apply_window_region_children");
      setStatus("child region applied");
    } catch (error) {
      console.error("child region failed", error);
    }
  }

  return (
    <main className={rootClass}>
      <div
        className="sprout-stage"
        onPointerDown={startDrag}
        role="img"
        aria-label="Tomo, a small leaf-sprout companion"
      >
        <LeafSprout />
      </div>

      <div className="hud" onPointerDown={(event) => event.stopPropagation()}>
        <div className="hud__status">
          <span className={`hud__dot ${paused ? "is-paused" : ""}`} />
          <span>{paused ? "Paused" : status}</span>
        </div>
        <div className="hud__actions">
          <button type="button" onClick={() => setManualPaused((value) => !value)}>
            {manualPaused ? "Resume" : "Pause"}
          </button>
          <button type="button" onClick={hideForThreeSeconds} title="Hide for 3 seconds">
            Hide
          </button>
          <button
            type="button"
            onClick={toggleAlwaysOnTop}
            title="Toggle always-on-top"
          >
            Top
          </button>
          <button
            type="button"
            onClick={applyChildRegion}
            title="Apply region to child windows (experimental)"
          >
            CR
          </button>
        </div>
      </div>
    </main>
  );
}

export default App;
