# Tomo v0.3.0 — Summon Control

**Release date:** 2 December 2026

Phase 1 is complete. Tomo now has a full summon system: a configurable global
hotkey, a tray icon and menu, close-to-tray, compact click-to-wake, and three
visibility modes that are persisted natively so hidden modes never flash on
launch.

## Highlights

- **Configurable summon hotkey.** Default `Alt+Shift+T`. Record a new
  combination in Settings; conflicts fall back to the default.
- **Tray control.** Left-click the tray icon to show the full window, or use the
  tray menu for **Show Tomo**, **Compact mode**, and **Quit Tomo**.
- **Close-to-tray.** The titlebar close button hides Tomo; quitting is explicit.
- **Compact mode.** A 320×400 logical character window with **Wake Tomo**.
  Clicking the character restores the full window.
- **Three visibility modes.**
  - **Always visible** — normal app behavior.
  - **Only when I call him** — starts hidden and never self-appears.
  - **Hidden until a timer/reminder** — stays hidden until a focus session
    finishes, or until you call.
- **One-shot entrance animation** when summoned, suppressed under reduced
  motion.
- **Original fluffy boar head.** Tomo has a wild grey neck ruff, large blue-green
  eyes, a broad pink snout, upward ivory tusks, an open battle-face, and a woven
  indigo haori. The design remains original; no official character art is copied.

## Validation

`scripts/validate-summon.ps1` ran 33 end-to-end checks against the release
binary and passed all of them:

- Default Always-visible launch, correct 1180 logical width, and work-area
  height clamp at 150% DPI.
- Compact shrink and click-to-wake restore.
- All three visibility modes selectable and persisted.
- Call mode never self-appears after a restart.
- Tray click in the Windows hidden-icons overflow shows Tomo.
- Hotkey summons from tray and timer modes, brings Tomo to the foreground, and
  reuses the same WebView2 process.
- Hiding to tray keeps the process alive and does not recreate WebView2.
- **Quit Tomo** exits cleanly; relaunch works.
- Always-visible preference survives a restart.

## Performance

Release build on the target i3-1005G1 / 8 GB / 150% scaling machine, measured
across the `tomo.exe` + six WebView2 process tree:

| State | Private working set | Idle CPU, all cores |
|---|---:|---:|
| Visible | 166.4 MB | 0.249% |
| Hidden to tray | 147.1 MB | 0.226% |

Budgets pass: ≤200 MB private working set and ≤0.5% all-core CPU while hidden.
Hiding and showing reuse the same WebView2 browser process.

## Upgrade notes

- Existing local tasks, sessions, and settings are preserved. Visibility mode
  defaults to **Always visible** on first run if no stored mode exists.
- The app identifier remains `com.tomo.study`; WebView data stays under
  `%LOCALAPPDATA%\com.tomo.study\EBWebView`.
- The release is a portable, **unsigned** executable. Installer packaging and
  signing remain Phase 6 work.

## Known limitations

- Scheduled appearances (creation, quiet hours, DND/fullscreen suppression,
  notification budget) are Phase 4. Phase 1 only makes the window respect the
  selected visibility mode.
- Stunts, custom Pomodoro, the editable study path, and voice are later phases.
- Crash-safe storage and verified clear-data recovery are Phase 6 work.
- On a 1280×720 work area at 150% scaling, the window opens at 1180×672 CSS due
  to the work-area clamp; taller displays get the full 1180×760.

## Artifact

- `tomo.exe` (Windows x64, portable, 5,010,432 bytes)
- SHA-256: `101AD5D946F7790282898BA70753FA3752F0B465A395FA6DF4A6D4849A382822`

See the [Phase 1 report](phase-1-report.md) for full validation details and the
[roadmap](roadmap.md) for what comes next.
