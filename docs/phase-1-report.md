# Phase 1 Report — App Foundation and Summon Control (v0.2.0 → v0.3.0)

**Date:** 2 December 2026

**Status:** Phase 1 is **complete** in `v0.3.0`. The app foundation shipped in
`v0.2.0`; summon control, the final Phase 1 gate, shipped in `v0.3.0` and passed
the end-to-end validation below.

## Summary

Tomo is no longer a floating 360×360 popup. It is a normal, resizable Windows
app with a custom dark titlebar, local study state, an original boar-masked
character, and a complete summon system. This report records what shipped, how
it was validated, and the measured cost on the target machine.

Phase 0 stays complete and frozen in
[phase-0-report.md](./phase-0-report.md).

## What shipped

### App foundation (`v0.2.0`)

- Resizable **1180×760 logical** window with a minimum of **980×640**, a custom
  frameless titlebar, drag, double-click maximize, minimize, maximize/restore,
  close, and eight edge/corner resize handles.
- DPI-aware runtime sizing: the window uses logical pixels, unmaximizes, centers,
  clamps to the monitor work area, and shows only after sizing.
- Not transparent, not layered, and not always-on-top.
- **Today**, **Focus room**, **Study log**, **Progress**, and **Settings** views.
- Focus timer with 25/45/60 minute presets, start/pause/resume/reset, and
  automatic session logging.
- Local tasks with subjects, completion, and deletion.
- Daily focus goal, weekly rhythm, session history, and streak-free progress
  copy.
- Local persistence for tasks, sessions, and settings, plus a confirmed
  **Clear local data** action.
- Reduced-motion setting and periodic idle animation instead of a continuous
  compositor loop.
- Original boar-masked character with six moods and the `AnimationAdapter`
  renderer boundary.
- Deep indigo / teal / ember theme, custom window icon, and the
  `com.tomo.study` app identifier.

### Summon control (`v0.3.0`)

- **Configurable global hotkey** owned by Rust through
  `tauri-plugin-global-shortcut`. The default is `Alt+Shift+T`. Settings records a
  new combination, re-registers it, and persists it; a conflicting combination
  falls back to the default.
- **Tray icon and menu** with **Show Tomo**, **Compact mode**, and **Quit
  Tomo**. Left-clicking the tray icon shows the full window.
- **Close-to-tray** on the titlebar close button. Quit is explicit.
- **Compact mode**: a 320×400 logical character window with a click-to-wake
  button; waking restores the full window and its previous size.
- **Three visibility modes** in Settings:
  - **Always visible** — normal window behavior.
  - **Only when I call him** — starts hidden and never self-appears.
  - **Hidden until a timer/reminder** — starts hidden and can be woken by a
    finished focus session or by the user.
- **One-shot entrance animation** when summoned, suppressed under reduced
  motion.
- **Launch-mode persistence outside the webview.** The selected mode is written
  to `%APPDATA%\com.tomo.study\visibility.txt`, so the native shell knows whether
  to show the window before React or WebView2 finish booting. This prevents a
  hidden-mode flash at launch.
- **No WebView2 churn.** Showing, hiding, compacting, and summoning reuse the
  same WebView2 process tree.
- **Original character art retained.** Tomo has a fluffy grey boar head, a wild
  neck ruff, large blue-green eyes, a broad pink snout, upward ivory tusks, an
  open battle-face, and a woven haori. The design remains original and does not
  copy any official character art.

## Measured performance

Environment: Windows 11, Intel Core i3-1005G1 (2C/4T), 8 GB RAM, 150% display
scaling, release build, seven-process tree (`tomo.exe` plus six WebView2
processes).

### `v0.2.0` foundation baseline

| Sample | Private working set | Total working set | Private commit | Idle CPU, all cores | Idle CPU, one core |
|---|---:|---:|---:|---:|---:|
| 30 s | 169.8 MB | 426.4 MB | 189.6 MB | 0.56% | 2.24% |
| 60 s | 166.8 MB | 455.2 MB | 214.0 MB | 0.81% | 3.25% |

### `v0.3.0` final summon build

The functional UI Automation run uses `--force-renderer-accessibility`, which
adds measurable CPU. Budgets are therefore taken from the clean run that follows
it, with no accessibility flag and the window focused.

| State | Private working set | Private commit | Idle CPU, all cores | Budget | Result |
|---|---:|---:|---:|---:|---|
| Visible, clean run | 166.4 MB | 223.0 MB | 0.249% | ≤200 MB, ≤2% | Pass |
| Hidden to tray, clean run | 147.1 MB | 176.4 MB | 0.226% | ≤200 MB, ≤0.5% | Pass |

- **WebView2 dominates the floor:** roughly 160 MB of the private working set.
- **Hiding suspends work:** hidden CPU stayed around 0.15–0.28% in repeated
  samples, and the WebView2 browser PID was identical before and after hiding.
- **Animation tuning:** breathing runs every 18–26 seconds with a 1.2-second
  transform; blinking runs every 8–13 seconds; no continuous keyframe loop and
  no scale transform that forces SVG re-rasterization.
- **Accessibility harness impact:** visible CPU during the UI Automation run
  varied from about 0.4% to 2.4% depending on sample timing. Those numbers are
  useful for functional testing but are not release budget measurements.

## Native validation

Build: `npm.cmd run tauri build -- --no-bundle`. Artifact:
`src-tauri/target/release/tomo.exe`.

End-to-end script: `scripts/validate-summon.ps1`. It backs up the app's local
storage and visibility file, runs from a deterministic baseline, and restores
the profile at the end. Result: **33 checks, 0 failed.**

| Area | Check | Result |
|---|---|---|
| Launch | Native window created; default Always-visible mode shows Tomo | Pass |
| Sizing | Outer frame 1792×1021 px at 150% (~1195×681); width 1180 logical; height clamps to the 672 px work area | Pass |
| WebView2 | Process tree running at launch | Pass |
| Visible idle | 166.4 MB private working set; 0.249% all cores | Pass |
| Compact | Shrinks to 502×613 px outer (~335×409 logical); exposes **Wake Tomo**; clicking restores the 1792 px full window | Pass |
| Call mode | Selectable and persisted; hides to tray; process stays alive | Pass |
| Hidden idle | 147.1 MB private working set; 0.226% all cores | Pass |
| Hide/show | Same WebView2 browser PID before and after hiding | Pass |
| Hotkey | Summons from tray and from timer mode; brings the window to the foreground; reuses WebView2 | Pass |
| Timer mode | Selectable; starts hidden without a flash; hotkey still summons | Pass |
| Call-mode restart | Never self-appears after a restart; stays alive in the tray | Pass |
| Tray | Left-click in the hidden-icons overflow shows Tomo | Pass |
| Persistence | Always-visible preference survives a restart | Pass |
| Quit | **Quit Tomo** exits the process and removes the tray icon | Pass |
| Relaunch | App launches normally after quit | Pass |

Additional foundation checks from `v0.2.0` remain valid: titlebar drag,
double-click maximize, minimize/restore, edge resize, window styles (`topmost`
false, layered false, transparent false, `WS_THICKFRAME` true), window icon,
local data directory, and local-storage persistence across a full restart.

### Reproducing the validation

```powershell
powershell -ExecutionPolicy Bypass -File scripts\validate-summon.ps1
```

The script is ASCII-only for Windows PowerShell 5.1. It sets
`WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--force-renderer-accessibility` for the
functional phases only.

## Known limitations

- The release is a portable, **unsigned** executable; installer packaging and
  signing are Phase 6 work.
- Persistence uses WebView local storage. Crash-safe storage and verified
  clear-data recovery are Phase 6 work.
- On a 1280×720 work area at 150% scaling, the app opens at 1180×672 CSS because
  of the work-area clamp. It opens at the full 1180×760 on taller displays.
- Scheduled appearances themselves (create/edit/delete, quiet hours, DND,
  fullscreen suppression, notification budget) are Phase 4. Phase 1 only
  provides the visibility-mode behavior they must respect.
- Stunts, custom Pomodoro, the editable study path, and voice are later phases.
  None of them are claimed by `v0.3.0`.
- The compact window uses the same webview and renderer as the full window; it
  is a layout mode, not a second native window.

## Next

Phase 2: stunts and personality.

1. Ship 3–5 short event-driven stunts from the approved list.
2. Add the off / rare / normal / extra frequency setting, default **rare**.
3. Suppress during focus sessions, fullscreen apps, quiet hours, DND,
   hidden/minimized windows, and reduced motion.
4. Enforce one stunt at a time, no input blocking, no looping particles, and the
   notification budget.
5. Measure peak animation cost and confirm stunts add no idle CPU.
