# Tomo v0.2.0 — App Foundation

Tomo is now a real Windows app. The floating Phase 0 popup is gone, replaced by
a resizable study window with the original boar-masked warrior, local tasks, a
focus timer, a study log, progress, and settings.

This is the **app foundation** release. Phase 1 stays in progress because summon
control is not implemented yet.

## Highlights

- Resizable 1180×760 logical window with a custom dark titlebar, drag,
  double-click maximize, minimize, maximize/restore, close, and edge/corner
  resize.
- DPI-aware sizing that clamps to the monitor work area on small displays.
- Five views: **Today**, **Focus room**, **Study log**, **Progress**, and
  **Settings**.
- 25/45/60 focus timer with start, pause, resume, reset, and automatic session
  logging.
- Local study tasks with subjects, daily goal, weekly rhythm, and session
  history.
- Local persistence plus a confirmed **Clear local data** action.
- Reduced-motion support; idle breathing and blinking are periodic, not a
  continuous loop.
- Original boar-masked character with six moods and an `AnimationAdapter`
  boundary for future sprite/Rive art.
- New original boar-mask app and window icon.
- Dark indigo / teal / ember theme and loud, boastful, warm copy.

## Performance on the target machine

Measured with the release build on the i3-1005G1 / 8 GB target at 150% scaling,
across the seven-process tree (`tomo.exe` plus WebView2 children):

- **Private working set:** 166.8 MB over 60 s (169.8 MB over 30 s).
- **Idle CPU, visible:** 0.81% of all cores over 60 s (0.56–1.85% across
  samples; every sample under the 2% gate).
- **Reduced motion:** 0.18% of all cores.
- **Budgets:** ≤200 MB private working set, ≤2% visible idle. Both pass.
  WebView2 accounts for about 162 MB of the private working set.

## Validation

- Window: 1195×681 reported frame, 1180×672 CSS at 150% DPI; not topmost,
  layered, or transparent; thick frame and taskbar flags set.
- Minimize, maximize/restore, close (exit 0), titlebar drag, and east-edge
  resize passed.
- Tasks, sessions, and settings survived a full process restart.
- Window icon and the `%LOCALAPPDATA%\com.tomo.study` profile are present.
- Work-area height clamp is intentional on a 1280×720 work area.

Full details: [Phase 1 report](https://github.com/godishalalaasya/tomo/blob/main/docs/phase-1-report.md).

## Known limitations

- **Summon control is not in this build:** hotkey, tray click, compact
  click-to-wake, entrance animation, and the three visibility modes are pending.
- Portable, unsigned executable only; installer packaging is Phase 6.
- WebView local-storage persistence; crash-safe storage is Phase 6.
- Scheduled appearances, custom Pomodoro, editable study path, stunts, and voice
  are later phases.

## Artifact

`tomo.exe` (Windows x64, unsigned)

SHA-256:

```text
A1E6461A6A530BD46481B578D7E6536E03E696EB16CE13F8128A33A6F266F06C
```
