# Phase 1 Report — App Foundation (v0.2.0)

**Date:** 1 December 2026

**Status:** The app foundation shipped in `v0.2.0`. Phase 1 remains **in
progress** because summon control is not implemented yet.

## Summary

Tomo is no longer a floating 360×360 popup. It is a normal, resizable Windows
app with a custom dark titlebar, local study state, and the original boar-masked
character. This report records what shipped, how it was validated, and the
measured cost on the target machine.

Phase 0 stays complete and frozen in
[phase-0-report.md](./phase-0-report.md).

## What shipped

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

## Measured performance

Environment: Windows 11, Intel Core i3-1005G1 (2C/4T), 8 GB RAM, 150% display
scaling, release build, seven-process tree (`tomo.exe` plus six WebView2
processes). The window was visible and focused.

| Sample | Private working set | Total working set | Private commit | Idle CPU, all cores | Idle CPU, one core |
|---|---:|---:|---:|---:|---:|
| 30 s | 169.8 MB | 426.4 MB | 189.6 MB | 0.56% | 2.24% |
| 60 s | 166.8 MB | 455.2 MB | 214.0 MB | 0.81% | 3.25% |

- **Budgets:** ≤200 MB private working set and ≤2% of all cores while visible.
  Both pass. The 60-second sample is the steady-state figure.
- **WebView2 dominates the floor:** about 162.2 MB of the 166.8 MB private
  working set. The Rust host process uses about 4.6 MB.
- **Reduced motion:** 0.18% of all cores in a 20-second release sample. A
  normal-motion 20-second sample after reload measured 1.85%, so short samples
  vary with the breathing/blink schedule; every sample stayed under the 2% gate.
- **Animation tuning:** the first Phase 1 idle loop measured 4.38% of all cores.
  Breathing now runs every 18–26 seconds with a 1.2-second transform, blinking
  every 8–13 seconds, and the scale transform that forced SVG re-rasterization
  was removed. The release build's 60-second average is 0.81%.
- **Comparison:** Phase 0 measured about 121 MB private working set and 6.97% of
  all cores during motion. Phase 1 has a larger DOM and more UI, so memory rose
  as expected, while idle CPU fell sharply. Do not add continuous animation
  loops; the WebView2 floor is the main memory constraint.

## Native validation

- Build: `npm.cmd run tauri build -- --no-bundle` (2m43s). Artifact:
  `src-tauri/target/release/tomo.exe`, 4,523,008 bytes.
- SHA-256:
  `A1E6461A6A530BD46481B578D7E6536E03E696EB16CE13F8128A33A6F266F06C`
- DPI: 144 (150%). The outer frame reported 1195×681; the WebView was
  1180×672 CSS with `devicePixelRatio` 1.5.
- Work area: 1280×672 logical, so the requested 760 height was clamped to 672.
  A guard ignores degenerate early work-area values (observed as 15×15 during
  startup) instead of shrinking the window.
- Window styles: topmost `false`, layered `false`, transparent `false`,
  `WS_THICKFRAME` `true`, `WS_EX_APPWINDOW` `true`.
- Controls: minimize, restore, maximize, restore, and close passed through UI
  Automation. Close exited with code 0.
- Drag: titlebar drag moved the window by +50/+30.
- Resize: dragging the east edge resized the window from 1195 to 1147 wide.
- Icon: the window exposes the original boar-mask icon (32×32 sample extracted
  from `WM_GETICON`); the app appears as a normal taskbar window.
- Data: `%LOCALAPPDATA%\com.tomo.study` exists.
- Persistence: a `localStorage` probe written by the release build survived a
  full process restart; the tasks, sessions, and settings keys were present
  after restart.
- Reduced motion: toggling the setting persists and reloads the UI; the measured
  reduced-motion CPU is above.

## Known limitations

- **Summon control is not in this build.** The configurable hotkey, tray click,
  compact click-to-wake, entrance animation, and the three visibility modes are
  still pending, so Phase 1 is not complete.
- The release is a portable, **unsigned** executable; installer packaging and
  signing are Phase 6 work.
- Persistence uses WebView local storage. Crash-safe storage and verified
  clear-data recovery are Phase 6 work.
- On a 1280×720 work area at 150% scaling, the app opens at 1180×672 CSS because
  of the work-area clamp. It opens at the full 1180×760 on taller displays.
- Scheduled appearances, custom Pomodoro, the editable study path, stunts, and
  voice are later phases. None of them are claimed by `v0.2.0`.
- The hidden/paused ≤0.5% CPU gate cannot be verified until hide-to-tray and
  summon visibility land. Reduced motion already measures 0.18%.

## Next

Implement Phase 1 summon control:

1. Configurable global summon hotkey with a short entrance animation.
2. Tray icon click to show the app, and click-to-wake in compact mode.
3. Visibility modes: Always visible, Only when I call him, and Hidden until a
   timer/reminder.
4. Prove "Only when I call him" never self-appears for idle prompts, stunts, or
   schedules.
5. Suspend idle animation while hidden and confirm hidden idle CPU stays under
   0.5% without recreating WebView2.
