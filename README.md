# Tomo

Tomo is a private, local-first Windows study companion: an original boar-masked
warrior who hypes up deliberate practice without guilt, streaks, surveillance,
or nagging.

**Status: Phase 6 implemented (`v0.8.0`); Windows CI passes; target-machine
validation pending.**
Tomo is a resizable desktop app with local tasks, custom Pomodoro sessions, a
study log, an editable study path, ranks and unlockable looks, scheduled
appearances, opt-in activity awareness, push-to-talk voice, progress, settings,
full summon control, and five short event-driven stunts. He can be called by a
global hotkey, a tray click, or a click on his compact form, and he never
self-appears in "Only when I call him" mode. Voice input is off by default, opens
only while push-to-talk is held, and never listens in the background. Phase 6
adds window position/size memory, opt-in Windows autostart and start-hidden
launch, crash-safe local storage with backups, verified clear-data, a strict
content security policy, and installer/portable packaging with checksums.

> Phase 0 is complete and unchanged. Its spike report and measurements remain in
> [docs/phase-0-report.md](docs/phase-0-report.md).

## What is in the current build

- Resizable 1180×760 logical Windows app (DPI-aware, clamped to the monitor work
  area on small displays), not transparent and not always-on-top.
- Custom frameless titlebar with drag, double-click maximize, minimize,
  maximize/restore, close, and edge/corner resizing.
- Six views: **Today**, **Focus room**, **Study path**, **Study log**,
  **Progress**, and **Settings**.
- Custom Pomodoro timer: classic 25/5 plus up to 11 editable presets (12 saved in
  total), focus and
  break phases, wall-clock accuracy, pause, +5 minutes, skip, end early, and
  optional auto-start. Sessions are never logged without confirmation.
- Optional session links to a current study path topic; the link appears in the
  study log.
- Scheduled appearances with time, weekdays, and a show/prompt/preset action.
  One wake timer, a two-minute grace window, no replay pile-up.
- Opt-in activity awareness: foreground fullscreen, Windows DND/Focus Assist,
  and system idle are read every 20 seconds only while enabled and visible. No
  keys, screen capture, window titles, or content.
- Optional break bubble and a locally generated two-note chime, both suppressed
  by quiet hours, DND, and reduced motion.
- Push-to-talk voice, off by default: hold the on-screen control or
  `Alt+Shift+Space`, see the listening indicator, and release to send. The
  global shortcut restores the full window first so the indicator is visible.
  The microphone closes on release, hide, compact mode, backgrounding, disable,
  or clear-data.
- Explicit first-use microphone consent that explains the Windows/WebView
  recognizer and its possible online speech path. No audio is recorded or
  stored, and no cloud voice endpoint is bundled.
- Voice commands for start, pause, resume, skip, end, status, navigation, and
  adding tasks. Spoken replies use installed Windows voices with mute, voice,
  and speed controls.
- Optional transcript retention, off by default and capped at 20 local
  transcript-and-reply pairs.
- Local study tasks with subjects, completion, and deletion.
- Editable study path: create, rename, reorder, split, and delete subjects,
  topics, and milestones; per-topic notes and due dates; status only changes
  from explicit user actions.
- Six original ranks and five original looks earned from completed topics and
  milestones. No streak debt, no passive awards, and no decay from a missed day.
- Inert suggestion inbox: local proposal drafts need per-change **Approve** or
  **Reject**, never rewrite the path automatically, and every applied change is
  undoable.
- Bounded undo history (30 path snapshots) for edits, status changes, splits,
  approvals, and deletes.
- Five short stunts: front flip, boar charge, victory pose, stretch/yawn, and a
  drag tumble. One at a time, CSS/SVG only, never blocking input.
- Off / Rare / Normal / Extra frequency control, **Rare** by default.
- Quiet hours (22:00–07:00 by default), manual **Do not disturb**, automatic
  fullscreen suppression, and a three-per-day proactive budget shared by
  long-idle stunts and scheduled appearances.
- Rank-ups reuse the same stunt director, quiet hours, DND, and suppression
  rules as every other celebration.
- Daily focus goal, weekly rhythm chart, session history, and streak-free
  progress language.
- Local persistence for tasks, sessions, the study path, ranks/looks, voice
  preferences, opt-in transcripts, and settings, with a previous-good backup
  slot per value and a confirmed **Clear local data** action that re-counts what
  remains.
- Window position and size memory, clamped to the visible monitor work area and
  restored across restart, maximize, compact mode, and 150% DPI.
- Optional **Start with Windows** (one `HKCU` Run entry, off by default, path
  repaired if a portable copy moves) and optional **Start hidden in the tray**
  (off by default, also available as `--hidden`).
- Strict production content security policy with no remote origins. No
  telemetry, account, or background network calls.
- Reduced-motion support: idle animation stops and large stunts become small
  mood reactions; periodic idle animation avoids continuous compositor work.
- Original boar-masked character with six moods and an `AnimationAdapter`
  boundary for future sprite-sheet or Rive art.
- Custom app icon and a dark indigo / teal / ember Taisho-inspired theme.

## Summon control

- **Configurable hotkey:** press the recorder in Settings and type a new
  combination. The default is `Alt+Shift+T`; conflicts fall back to the default.
- **Tray icon:** left-click the tray icon, or use **Show Tomo** / **Compact mode**
  from its menu. Closing the window hides it to the tray instead of quitting.
- **Compact mode:** a small always-accessible character. Click or press
  **Wake Tomo** to return to the full window.
- **Three visibility modes:**
  - **Always visible** — normal app window behavior.
  - **Only when I call him** — stays in the tray until the hotkey, tray click, or
    an explicit in-app action. He never self-appears.
  - **Hidden until a timer/reminder** — stays out of the way until a focus
    session finishes, or until you call him.
- **Close to tray, quit explicitly:** the titlebar close button hides Tomo; the
  tray menu and Settings expose **Quit Tomo**.
- **Remembers its place:** window position and size return after restart and are
  clamped back onto a visible monitor if the display layout changed.
- **Starts only when you ask:** **Start with Windows** is off by default and adds
  one Run entry. **Start hidden in the tray** is separate and affects the next
  launch. `--hidden` forces a tray-only launch for shortcuts or tests.
- **No WebView2 churn:** showing, hiding, and compacting reuse the same WebView2
  process tree. Idle animation suspends while hidden.

## Planned next

- **Target-machine validation (Phases 2, 3, 4, 5, and 6):** run the Windows
  restart, suppression, persistence, and peak-animation checks listed in the
  [Phase 2 report](docs/phase-2-report.md), the path/rank checks in the
  [Phase 3 report](docs/phase-3-report.md), the schedule/Pomodoro/awareness
  checks in the [Phase 4 report](docs/phase-4-report.md), the microphone,
  WebView2 speech, TTS, and transcript checks in the
  [Phase 5 report](docs/phase-5-report.md), and the window-state, autostart,
  hidden-launch, installer/portable install-and-run, CSP, accessibility, and
  performance checks in the [Phase 6 report](docs/phase-6-report.md). The code,
  model tests, Windows build, packaging, checksum verification, and basic runtime
  checks are done; the target walkthrough and target performance gates are not
  claimed yet.

## The character

Tomo is an **original** small boar-masked warrior: a fluffy grey boar head with a
thick neck ruff, large blue-green eyes, a broad pink snout, upward ivory tusks,
an open battle-face, and a woven indigo haori. He is inspired by the energy of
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
debt, and never nags. His hype is on a notification budget (three proactive
long-idle stunts per day by default) and respects quiet hours, DND, focus
sessions, fullscreen apps, and reduced motion.

## Growth, Pomodoro, stunts, and voice

- **Study path:** subjects, topics, and milestones stay user-owned and editable.
  Create, rename, reorder, split, and delete any level; add per-topic notes and
  due dates. Splits keep the original note, due date, status, and milestone
  history. Status changes only from explicit user actions, and every edit is
  undoable.
- **Ranks and looks:** six original ranks and five original looks derived only
  from completed topics and milestones. Ranks never decay from inactivity, and
  no timer or awareness signal awards progress.
- **Suggestions:** local proposal drafts are inert until approved one at a time.
  AI may feed the same inbox later, but it can never overwrite, delete, reorder,
  or re-status the path without per-change approval. No AI service is called in
  this build.
- **Summon:** configurable hotkey, tray click, compact click-to-wake, and three
  visibility modes. "Only when I call him" means he never self-appears.
- **Custom Pomodoro:** editable focus/break lengths and rounds, up to 12 saved
  presets with classic 25/5 as a fixed fallback, no-penalty pause/+5/skip/end,
  optional auto-start off by default, topic-linked sessions logged only after
  confirmation, and sessions that start only by user action.
- **Scheduled appearances:** time-and-weekday check-ins that show Tomo, surface a
  prompt, or offer a preset. They use one wake timer, drop occurrences older than
  two minutes, share the proactive budget, and become a quiet note in "Only when
  I call him" mode.
- **Activity awareness:** opt-in only. Reads foreground fullscreen state, Windows
  DND/Focus Assist, and system idle seconds every 20 seconds while visible.
  Disabling it stops the queries and removes its suppression effects.
- **Stunts:** five short animations (front flip, boar charge, victory pose,
  stretch/yawn, drag tumble) with Off/Rare/Normal/Extra frequency controls and
  suppression during focus, fullscreen, quiet hours, DND, hidden/minimized
  windows, compact mode, and reduced motion. One at a time, never blocking
  input, and no idle loop. Rank-up celebrations use the same rules.
- **Voice:** push-to-talk only with a visible microphone indicator and explicit
  first-use consent. No audio is stored, recordings never leave the app, and
  transcripts are a separate opt-in capped at 20 local pairs. Spoken replies use
  installed Windows voices with mute, voice, and speed controls. Provider
  interfaces keep the UI stable, the cloud slot ships inert, and no real voice is
  cloned.
- **Voice commands:** start, pause, resume, skip, end, status, open any main view,
  and add a task. Unknown speech never triggers an action, and voice commands
  cannot log a session or change path status on their own.

These are sequenced in the [roadmap](docs/roadmap.md) and governed by the
[Definition of Done](docs/definition-of-done.md).

## Roadmap

| Phase | Focus | Status |
|---|---|---|
| 0 | Desktop shell spike | Complete, frozen |
| 1 | Character shell, app foundation, and summon control | Complete (`v0.3.0`) |
| 2 | Stunts and personality | Implemented (`v0.4.0`); target validation pending |
| 3 | Editable study path, ranks, and growth | Implemented (`v0.5.0`); target validation pending |
| 4 | Activity awareness, scheduled appearances, and custom Pomodoro | Implemented (`v0.6.0`); target validation pending |
| 5 | Voice | Implemented (`v0.7.0`); target validation pending |
| 6 | Hardening and release | Implemented (`v0.8.0`); Windows CI passes, target validation pending |

## Stack

- **Shell:** Tauri v2 (Rust backend, system WebView2)
- **UI:** React 19 + TypeScript + Vite
- **Art:** original inline SVG with CSS mood styling
- **Storage:** local WebView storage with a previous-good backup slot per value;
  no account or cloud sync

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

Run the local checks:

```powershell
npm run check
```

## Build a release binary

```powershell
npm run tauri build -- --no-bundle
```

The executable is written to `src-tauri/target/release/tomo.exe`.

Build the installer, portable zip, notes, and checksums:

```powershell
npm run package:release
npm run verify:release
```

Artifacts are written to `dist\release\v0.8.0\`. The installer is an NSIS
package; the raw executable and portable zip are also included. `verify:release`
re-hashes every artifact and fails on a missing file or mismatch. The release is
unsigned, so SmartScreen may warn on first run.

## Windows CI

The [Windows release validation](.github/workflows/windows-release.yml) workflow
runs on `windows-latest` for every code change to `main` and on demand. It runs
the model tests and frontend build, `cargo check`, the release build, the
installer/portable packaging step, and `verify:release`, then uploads the
artifacts and prints the SHA-256 checksums in the job summary. It also silently
installs the NSIS package, launches the installed app, uninstalls it, and
extracts and launches the portable zip.

The `v0.8.0` run on 2026-12-08
([47975832320](https://github.com/godishalalaasya/tomo/actions/runs/47975832320))
passed every step and verified all four artifacts: the raw executable, NSIS
installer, portable zip, and release notes. Both the installed and portable
builds passed the titlebar minimize/restore, maximize/restore, and hide-to-tray
checks, and the silent uninstall removed the installed executable. CI checksums
are per-build and are not published as final release hashes.

A second [Windows runtime validation](.github/workflows/windows-validation.yml)
workflow builds the executable, launches it on `windows-latest`, and checks
minimize/restore, maximize/restore, the hide-to-tray control, and idle
footprints. Its `v0.8.0` run
([47975832368](https://github.com/godishalalaasya/tomo/actions/runs/47975832368))
also passed: the window appeared at 1040×729 (clamped to the runner's small work
area), hide-to-tray kept the process alive, and the visible/hidden samples read
72.5 MB / 76.2 MB private working set at 0.08% / 0.09% of all cores. These are
CI numbers, not target-machine measurements.

CI verifies the build, packaging, silent install/uninstall, portable launch, and
basic runtime path on Windows. It does not replace the target-machine
walkthrough, 150% DPI/multi-monitor check, interactive installer/SmartScreen
review, interactive accessibility review, or target RAM/CPU measurement listed
in the [Phase 6 report](docs/phase-6-report.md).

## Performance on the target machine

Target: Intel Core i3-1005G1 (2C/4T), 8 GB RAM, 150% display scaling.

Phase 1 `v0.2.0` measured **166.8 MB private working set** and **0.81% of all
cores** visible idle over 60 seconds. The final `v0.3.0` summon build measured
**166.4 MB private working set** and **0.249% of all cores** visible idle, then
**147.1 MB** and **0.226%** with the window hidden to the tray. Both hidden
budgets pass: ≤0.5% CPU and ≤200 MB private working set, with no WebView2
process recreation across hide/show. WebView2 remains the memory floor. See the
[Phase 1 report](docs/phase-1-report.md).

Phase 2 `v0.4.0` adds only short CSS/SVG bursts and a single event-driven idle
timeout. Its peak CPU/memory measurement is still pending on the target machine;
the [Phase 2 report](docs/phase-2-report.md) records the exact procedure and
does not claim numbers before they run.

Phase 3 `v0.5.0` adds local JSON for the study path and a bounded undo journal.
No timers, polling, background jobs, or network calls were added; the expected
memory cost is under 2 MB. The [Phase 3 report](docs/phase-3-report.md) lists the
persistence and target checks that still need to run on Windows.

Phase 4 `v0.6.0` adds a 1 Hz timer only during an active Pomodoro phase, one wake
timer for schedules, a 20-second native snapshot only while awareness is enabled
and visible, and a few small local JSON arrays. The expected cost is under 2 MB
private working set with no hidden idle CPU increase. The
[Phase 4 report](docs/phase-4-report.md) lists the Windows checks and records no
performance numbers until they run.

Phase 5 `v0.7.0` adds one extra global shortcut while voice input is enabled,
push-to-talk capture only while held, and speech synthesis only for direct
replies. Voice is off by default, so idle cost is expected to be effectively
zero; the Windows speech stack owns active recognition/TTS cost. The
[Phase 5 report](docs/phase-5-report.md) lists the target checks and records no
performance numbers until they run.

Phase 6 `v0.8.0` adds no polling loop or background job. It reads one registry
value and three small local files at startup, saves window bounds on move/resize/
hide/quit with a 500 ms throttle, and keeps one previous-good backup slot per
local JSON value. The expected idle cost is effectively zero. The
[Phase 6 report](docs/phase-6-report.md) lists the target checks and records no
performance numbers until they run.

Performance rules for later phases:

- No continuous animation loops; idle animation is periodic and suspends while
  hidden.
- Summon hotkey and tray are event-driven; hiding to tray must not recreate
  WebView2, and hidden idle CPU stays under 0.5% of all cores.
- Study path edits are local JSON with a 30-snapshot undo journal; no background
  jobs, polling, or network calls.
- Scheduled appearances use one wake timer for the next occurrence, not
  per-second polling, and drop missed occurrences older than two minutes.
- Custom Pomodoro timers tick only while a phase is active; presets are static
  data and classic 25/5 is the fixed fallback.
- Stunts are short, one at a time, and disabled when hidden, fullscreen, in a
  focus session, during quiet hours/DND, or under reduced motion.
- Activity awareness is off by default and polls only every 20 seconds while
  visible, reading fullscreen, OS DND, and idle time — never input content.
- Voice is push-to-talk only: no wake word, no background capture, no audio
  files. The microphone indicator is visible whenever capture is active, and
  transcripts are retained only by a separate opt-in.
- AI path suggestions are cloud-only on explicit request by default; a local
  model is not recommended on 8 GB and is never enabled by default.
- Windows speech is the default voice path; local speech models are a stretch
  goal and are not recommended for everyday use on 8 GB.
- Rive is optional and only after measuring its 10–25 MB runtime/texture cost.

## Privacy

- The repository is **private**.
- Tasks, sessions, path data, presets, schedules, and preferences stay on this
  machine. Each value keeps a local previous-good backup; **Clear local data**
  removes both slots and re-counts what remains.
- The production content security policy allows only local assets and Tauri IPC.
  No remote origin is permitted.
- No account, telemetry, screen capture, or keystroke capture.
- Activity awareness is opt-in and limited to foreground fullscreen state,
  Windows notification state, and system idle seconds. It never reads keys,
  screen pixels, window titles, browsing history, or content.
- Voice is push-to-talk only, off by default, with a visible microphone
  indicator and first-use consent. No audio is recorded or stored. The
  Windows/WebView recognizer may use Microsoft's online speech service on some
  systems; the consent notice says so. Spoken replies use installed Windows
  voices locally.
- Transcript retention is a separate opt-in, off by default and capped at 20
  local pairs. No audio files are left behind.
- No network calls unless a cloud voice provider or AI path suggestion is
  explicitly requested, with a clear data-sent notice. No cloud voice endpoint
  is configured in this build.
- AI path suggestions are never applied without per-change approval and can
  never overwrite the user's path. This build's suggestion drafts are generated
  locally; no AI provider is called.
- No official Demon Slayer assets or real-voice cloning.

## Releases

- **[v0.1.0-phase0](https://github.com/godishalalaasya/tomo/releases/tag/v0.1.0-phase0)** — Phase 0 desktop shell spike.
- **[v0.2.0](https://github.com/godishalalaasya/tomo/releases/tag/v0.2.0)** — Phase 1 app foundation: native app shell, original character,
  focus timer, tasks, study log, progress, settings, and custom titlebar. See the
  [release notes](docs/release-notes-v0.2.0.md).
- **[v0.3.0](https://github.com/godishalalaasya/tomo/releases/tag/v0.3.0)** — Phase 1 summon control: configurable hotkey, tray icon and menu,
  close-to-tray, compact click-to-wake, three visibility modes, entrance
  animation, and the original boar-mask character. See the
  [release notes](docs/release-notes-v0.3.0.md).
- **v0.4.0 (release candidate)** — Phase 2 stunts: five event-driven animations,
  frequency control, quiet hours, DND, proactive budget, reduced-motion
  fallback, and fullscreen suppression. The Windows artifact, target
  measurements, and Git tag are pending. See the
  [release notes](docs/release-notes-v0.4.0.md).
- **v0.5.0 (release candidate)** — Phase 3 study path: editable subjects,
  topics, and milestones; notes and due dates; explicit status changes; bounded
  undo; six ranks; five looks; inert per-change suggestions; and rank-up
  celebrations. The Windows walkthrough, target measurements, and Git tag are
  pending. See the [release notes](docs/release-notes-v0.5.0.md).
- **v0.6.0 (release candidate)** — Phase 4: opt-in activity awareness,
  scheduled appearances, custom Pomodoro presets, session confirmation, path
  topic links, and optional break bubble/sound. The Windows walkthrough, target
  measurements, and Git tag are pending. See the
  [release notes](docs/release-notes-v0.6.0.md).
- **v0.7.0 (release candidate)** — Phase 5: push-to-talk voice with a visible
  listening indicator and first-use consent, voice commands, local Windows TTS
  with mute/voice/speed controls, provider boundaries, and opt-in transcript
  retention. No audio is recorded, the cloud slot is inert, and no voice is
  cloned. The Windows walkthrough, target measurements, and Git tag are pending.
  See the [release notes](docs/release-notes-v0.7.0.md).
- **v0.8.0 (release candidate)** — Phase 6: window position/size memory,
  opt-in Windows autostart and start-hidden launch, crash-safe local storage
  with previous-good backups, verified clear-data, strict CSP, accessibility
  focus rings, and NSIS installer/portable packaging with SHA-256 checksums. The
  Windows CI build, packaging, checksum verification, silent install/uninstall,
  portable launch, window-control checks, and idle footprint samples pass; the
  target walkthrough, target-build artifact hashes, and target performance
  measurements are pending. See the
  [release notes](docs/release-notes-v0.8.0.md).

## Project layout

```text
src/
  character/          AnimationAdapter contract and docs
  components/         Character, titlebar, navigation, timer, tasks, stunts, icons
  lib/                Formatting, persistence, activity, schedules, idle, hotkey
  path/               Study-path model, ranks, looks, and suggestion rules
  pomodoro/           Preset model and wall-clock Pomodoro hook
  schedule/           Schedule model and next-occurrence rules
  stunts/             Stunt catalogue, suppression policy, director
  voice/              Voice model, push-to-talk hook, TTS/STT providers
  views/              Today, Focus, Study path, Study log, Progress, Settings
src-tauri/            Rust/Tauri backend, window config, tray, hotkey, icons
docs/
  phase-0-report.md   Frozen Phase 0 spike report
  phase-1-report.md   App foundation + summon validation and measurements
  phase-2-report.md   Stunts, suppression matrix, and pending target checks
  phase-3-report.md   Path edits, ranks, looks, suggestions, and pending checks
  phase-4-report.md   Awareness, schedules, Pomodoro, and pending checks
  phase-5-report.md   Push-to-talk voice, privacy, and pending checks
  phase-6-report.md   Window state, startup, storage hardening, packaging, checks
  release-notes-v0.2.0.md
  release-notes-v0.3.0.md
  release-notes-v0.4.0.md
  release-notes-v0.5.0.md
  release-notes-v0.6.0.md
  release-notes-v0.7.0.md
  release-notes-v0.8.0.md
  roadmap.md          Phases, theme, personality, RAM/CPU impact
  definition-of-done.md
scripts/icon.html     Source for the original app icon
scripts/diagnose-windows-launch.ps1
scripts/measure-app.ps1
scripts/measure-stunt-peak.ps1
scripts/package-release.ps1
scripts/test-hardening.mjs
scripts/test-path-model.mjs
scripts/test-pomodoro.mjs
scripts/test-schedule.mjs
scripts/test-stunt-policy.mjs
scripts/test-voice.mjs
scripts/validate-window.ps1
scripts/validate-drag-resize.ps1
scripts/validate-summon.ps1
scripts/verify-release.ps1
```
