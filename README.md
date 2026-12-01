# Tomo

Tomo is a private, local-first Windows study companion: an original little
boar-masked warrior who hypes up deliberate practice without guilt, streaks,
surveillance, or nagging.

**Status: Phase 1 in progress — app foundation (`v0.2.0`).** The floating Phase 0
popup is gone. Tomo is now a resizable desktop app with local tasks, a focus
timer, a study log, progress, and settings. Summon control (hotkey, tray,
visibility modes, compact wake) is the remaining Phase 1 work.

> Phase 0 is complete and unchanged. Its spike report and measurements remain in
> [docs/phase-0-report.md](docs/phase-0-report.md).

## What is in the current build

- Resizable 1180×760 logical Windows app (DPI-aware, clamped to the monitor work
  area on small displays), not transparent and not always-on-top.
- Custom frameless titlebar with drag, double-click maximize, minimize,
  maximize/restore, close, and edge/corner resizing.
- Five views: **Today**, **Focus room**, **Study log**, **Progress**, and
  **Settings**.
- Focus timer with 25/45/60 minute presets, start/pause/resume/reset, and
  automatic session logging.
- Local study tasks with subjects, completion, and deletion.
- Daily focus goal, weekly rhythm chart, session history, and streak-free
  progress language.
- Local persistence for tasks, sessions, and preferences, plus a confirmed
  **Clear local data** action.
- Reduced-motion support and periodic idle animation instead of continuous
  compositor work.
- Original boar-masked character with six moods and an `AnimationAdapter`
  boundary for future sprite-sheet or Rive art.
- Custom app icon and a dark indigo / teal / ember Taisho-inspired theme.

## Planned next

- **Summon control (Phase 1):** configurable summon hotkey with entrance
  animation, tray click to show, click-to-wake compact mode, and three visibility
  modes: Always visible, Only when I call him, and Hidden until a
  timer/reminder. In "Only when I call him" mode Tomo never appears on his own.
- **Editable study path (Phase 3):** create, rename, reorder, split, and delete
  subjects, topics, and milestones at any time. Status changes only from
  explicit user actions. AI may suggest changes, but each one needs approval and
  AI can never overwrite the path.
- **Custom Pomodoro (Phase 4):** editable focus, short break, long break, and
  rounds; save/rename/delete presets with classic 25/5 as the default; pause,
  extend, skip break, or end early with no penalty; optional auto-start; link
  sessions to path topics and log only after confirmation.
- **Scheduled appearances (Phase 4):** create and edit times when Tomo may
  appear, respecting visibility mode, quiet hours, DND, focus, fullscreen, and
  the notification budget.

## The character

Tomo is an **original** small boar-masked warrior: cream boar mask, indigo
haori, teal eyes, and ember facial marks. He is inspired by the energy of
Taisho-era demon-hunter fantasy, but no official Demon Slayer artwork, logo,
sprite, voice line, or voice clone is used or downloaded.

The six moods are `idle`, `happy`, `sleepy`, `thinking`, `encouraging`, and
`celebrating`. Views render him through
[`AnimationAdapter`](src/character/AnimationAdapter.tsx), so an original sprite
sheet or Rive asset can be swapped in without touching layout or behavior. See
[the adapter notes](src/character/README.md).

### Theme

Deep indigo surfaces, teal eyes and live states, ember orange for energy and
primary actions, cream text, and restrained gold Taisho-era ornament. Serif
display type, a quiet woven pattern, and one clear action per view. It is meant
to feel like a training room, not a KPI dashboard.

## Personality

Tomo is loud, boastful, competitive, and warm. He mocks the size of the mountain,
never the user. He does not mention missed goals unless asked, never uses streak
debt, and never nags. His hype is on a notification budget and respects quiet
hours.

## Growth, summon, Pomodoro, stunts, and voice

- **Study path:** subjects, topics, and milestones stay user-owned and editable;
  AI suggestions are never applied without per-change approval. Ranks and
  original looks come only from explicit user updates, never from inactivity or
  passive awareness.
- **Summon:** configurable hotkey, tray click, compact click-to-wake, and three
  visibility modes. "Only when I call him" means he never self-appears.
- **Custom Pomodoro:** editable focus/break lengths and rounds, saved presets,
  no-penalty pause/extend/skip/end, optional auto-start, topic-linked sessions
  logged only after confirmation, and sessions that start only by user action.
- **Stunts:** 3–5 short animations (flip, boar charge, shadow-boxing, victory
  pose, stretch/yawn, drag tumble) with frequency controls and suppression
  during focus, fullscreen, quiet hours, DND, and reduced motion.
- **Voice:** push-to-talk only, visible microphone indicator, no audio stored by
  default, TTS mute toggle, Windows speech by default, cloud voice only as
  explicit opt-in, and no real-voice cloning.

These are planned after the current app foundation. See the
[roadmap](docs/roadmap.md) and [Definition of Done](docs/definition-of-done.md)
for sequencing and release gates.

## Roadmap

| Phase | Focus | Status |
|---|---|---|
| 0 | Desktop shell spike | Complete, frozen |
| 1 | Character shell, app foundation, and summon control | In progress (`v0.2.0` foundation; summon control pending) |
| 2 | Stunts and personality | Planned |
| 3 | Editable study path, ranks, and growth | Planned |
| 4 | Activity awareness, scheduled appearances, and custom Pomodoro | Planned |
| 5 | Voice | Planned |
| 6 | Hardening and release | Planned |

## Stack

- **Shell:** Tauri v2 (Rust backend, system WebView2)
- **UI:** React 19 + TypeScript + Vite
- **Art:** original inline SVG with CSS mood styling
- **Storage:** local WebView storage; no account or cloud sync

## Prerequisites (Windows)

- Windows 11 with the WebView2 runtime.
- Visual Studio 2022 Build Tools with the C++ workload.
- Rust stable (`x86_64-pc-windows-msvc`).
- Node.js LTS (includes npm).

## Run in development

```powershell
npm install
npm run tauri dev
```

## Build a release binary

```powershell
npm run tauri build -- --no-bundle
```

The executable is written to `src-tauri/target/release/tomo.exe`. Installer
packaging is planned for the hardening phase.

## Performance on the target machine

Target: Intel Core i3-1005G1 (2C/4T), 8 GB RAM, 150% display scaling.

Phase 0 measured ~121 MB private working set and ~6.97% of all cores while
visible with periodic animation, dropping to ~0.06% when paused. The Phase 1
`v0.2.0` release measured **166.8 MB private working set** over 60 seconds
(169.8 MB over 30 seconds), **0.81% of all cores** visible idle (0.56–1.85%
across samples, all under the 2% gate), and **0.18%** with reduced motion.
WebView2 accounts for about 162 MB of the private working set. These are
visible-window numbers; the hidden ≤0.5% gate will be verified when tray/summon
hiding lands. See the [Phase 1 report](docs/phase-1-report.md).

Performance rules for later phases:

- No continuous animation loops; idle animation is periodic.
- Summon hotkey and tray are event-driven; hiding to tray must not recreate
  WebView2, and hidden idle CPU stays under 0.5% of all cores.
- Scheduled appearances use wake timers, not per-second polling.
- Custom Pomodoro timers tick only while a phase is active; presets are static
  data.
- Stunts are short, one at a time, and disabled when hidden, fullscreen, in a
  focus session, during quiet hours/DND, or under reduced motion.
- Activity awareness is event-driven or low-frequency and off by default.
- AI path suggestions are cloud-only on explicit request by default; a local
  model is not recommended on 8 GB and is never enabled by default.
- Windows speech is the default voice path; local speech models are a stretch
  goal and are not recommended for everyday use on 8 GB.
- Rive is optional and only after measuring its 10–25 MB runtime/texture cost.

## Privacy

- The repository is **private**.
- Tasks, sessions, path data, presets, schedules, and preferences stay on this
  machine.
- No account, telemetry, activity tracking, screen capture, or keystroke
  capture.
- No always-listening microphone. Voice is push-to-talk only.
- No network calls unless a cloud voice provider or AI path suggestion is
  explicitly requested, with a clear data-sent notice.
- AI path suggestions are never applied without per-change approval and can
  never overwrite the user's path.
- No official Demon Slayer assets or real-voice cloning.

## Releases

- **[v0.1.0-phase0](https://github.com/godishalalaasya/tomo/releases/tag/v0.1.0-phase0)** — Phase 0 desktop shell spike.
- **[v0.2.0](https://github.com/godishalalaasya/tomo/releases/tag/v0.2.0)** — Phase 1 app foundation: native app shell, original character,
  focus timer, tasks, study log, progress, settings, and custom titlebar. Summon
  control is the remaining Phase 1 work. See the
  [release notes](docs/release-notes-v0.2.0.md).

## Project layout

```text
src/
  character/          AnimationAdapter contract and docs
  components/         Character, titlebar, navigation, timer, tasks, icons
  lib/                Formatting, persistence, timer, idle animation
  views/              Today, Focus, Study log, Progress, Settings
src-tauri/            Rust/Tauri backend, window config, icons
docs/
  phase-0-report.md   Frozen Phase 0 spike report
  phase-1-report.md   App foundation validation and measurements
  release-notes-v0.2.0.md
  roadmap.md          Phases, theme, personality, RAM/CPU impact
  definition-of-done.md
scripts/icon.html     Source for the original app icon
scripts/measure-app.ps1
scripts/validate-window.ps1
scripts/validate-drag-resize.ps1
```
