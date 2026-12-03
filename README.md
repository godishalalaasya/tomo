# Tomo

Tomo is a private, local-first Windows study companion: an original boar-masked
warrior who hypes up deliberate practice without guilt, streaks, surveillance,
or nagging.

**Status: Phase 4 implemented (`v0.6.0`); core flow validated on native Windows, target-machine checks pending.**
Tomo is a resizable desktop app with local tasks, a custom Pomodoro, scheduled
appearances, opt-in activity awareness, a study log, an editable study path,
ranks and unlockable looks, progress, settings, full summon control, and five
short event-driven stunts. He can be called by a global hotkey, a tray click, or
a click on his compact form, and he never self-appears in "Only when I call him"
mode.

> Phase 0 is complete and unchanged. Its spike report and measurements remain in
> [docs/phase-0-report.md](docs/phase-0-report.md).

## What is in the current build

- Resizable 1180×760 logical Windows app (DPI-aware, clamped to the monitor work
  area on small displays), not transparent and not always-on-top.
- Custom frameless titlebar with drag, double-click maximize, minimize,
  maximize/restore, close, and edge/corner resizing.
- Seven views: **Today**, **Focus room**, **Schedule**, **Study path**,
  **Study log**, **Progress**, and **Settings**.
- Custom Pomodoro with editable focus, short break, long break, and rounds;
  save/rename/delete presets; classic 25/5 as the default.
- Pause, resume, +5 minutes, skip break, end early, or reset with no penalty.
  Auto-start is opt-in and off by default.
- A finished focus phase is logged only after **Log session**; canceling the
  confirmation logs nothing. Focus sessions can link to a current path topic.
- Optional break chime and break bubble, both off by default and quiet during
  quiet hours/DND.
- Scheduled appearances that can show Tomo, show a prompt, or offer a Pomodoro
  preset. They obey visibility mode, focus, fullscreen, quiet hours, DND, system
  idle, and the proactive budget, and they never start a session.
- Opt-in activity awareness that reads only system idle time and the Windows
  quiet state. Off by default; disabling it removes every effect.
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
- Local persistence for tasks, sessions, the study path, ranks/looks, presets,
  schedules, and preferences, plus a confirmed **Clear local data** action.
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
    an explicit in-app action. He never self-appears; scheduled appearances
    become a quiet queued note.
  - **Hidden until a timer/reminder** — stays out of the way until a focus
    session finishes or an allowed scheduled appearance fires, or until you call
    him. Scheduled appearances still obey quiet hours, DND, fullscreen, focus,
    and the notification budget; held appearances become one quiet note.
- **Close to tray, quit explicitly:** the titlebar close button hides Tomo; the
  tray menu and Settings expose **Quit Tomo**.
- **No WebView2 churn:** showing, hiding, and compacting reuse the same WebView2
  process tree. Idle animation suspends while hidden.

## Planned next

- **Target-machine validation (Phases 2–4):** the Phase 4 core flow now passes
  end to end on a native Windows runner, including window/tray controls,
  awareness opt-in, presets, schedules, hidden-to-tray timer confirmation, and
  visible/hidden footprints. Still run the restart, suppression, persistence,
  and peak-animation checks listed in the [Phase 2 report](docs/phase-2-report.md),
  the path/rank checks in the [Phase 3 report](docs/phase-3-report.md), and the
  remaining migration, OS quiet-mode, schedule-visibility, break-cue, and i3
  checks in the [Phase 4 report](docs/phase-4-report.md). Target performance
  gates are not claimed yet.
- **Voice (Phase 5):** push-to-talk only with a visible microphone indicator, a
  TTS mute toggle, Windows speech by default, and cloud voice only as an
  explicit opt-in with a clear data-sent notice.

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
- **Custom Pomodoro:** editable focus/break lengths and rounds, saved presets,
  no-penalty pause/extend/skip/end, optional auto-start, topic-linked sessions
  logged only after confirmation, and sessions that start only by user action.
- **Scheduled appearances:** local times that can show Tomo, show a prompt, or
  offer a preset. They respect every quiet rule, collapse held appearances into
  one note, and never start a session.
- **Activity awareness:** opt-in, off by default, and limited to presence and the
  Windows quiet state. It never awards progress or records content.
- **Stunts:** five short animations (front flip, boar charge, victory pose,
  stretch/yawn, drag tumble) with Off/Rare/Normal/Extra frequency controls and
  suppression during focus, fullscreen, quiet hours, DND, hidden/minimized
  windows, compact mode, and reduced motion. One at a time, never blocking
  input, and no idle loop. Rank-up celebrations use the same rules.
- **Voice (planned):** push-to-talk only, visible microphone indicator, no audio
  stored by default, TTS mute toggle, Windows speech by default, cloud voice only
  as explicit opt-in, and no real-voice cloning.

These are sequenced in the [roadmap](docs/roadmap.md) and governed by the
[Definition of Done](docs/definition-of-done.md).

## Roadmap

| Phase | Focus | Status |
|---|---|---|
| 0 | Desktop shell spike | Complete, frozen |
| 1 | Character shell, app foundation, and summon control | Complete (`v0.3.0`) |
| 2 | Stunts and personality | Implemented (`v0.4.0`); target validation pending |
| 3 | Editable study path, ranks, and growth | Implemented (`v0.5.0`); target validation pending |
| 4 | Activity awareness, scheduled appearances, and custom Pomodoro | Implemented (`v0.6.0`); native Windows core flow passes, target validation pending |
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

Run the local checks:

```powershell
npm run check
```

## Build a release binary

```powershell
npm run tauri build -- --no-bundle
```

The executable is written to `src-tauri/target/release/tomo.exe`. Installer
packaging is planned for the hardening phase.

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

Phase 4 `v0.6.0` adds one wake timeout for the next scheduled appearance, an
8-second native presence poll only while awareness is opted in, and a 1-second
Pomodoro interval only while a phase is running. The Pomodoro catches up from
wall-clock time after a hidden window is throttled. A native Windows CI runner
measured **76.8 MB** private working set at **0.04%** of all cores visible and
**80.7 MB** at **0.12%** hidden, each from a fresh launch in
[run 47155514966](https://github.com/godishalalaasya/tomo/actions/runs/47155514966).
Those are runner results, **not** i3-1005G1 / 8 GB target measurements. Expected
target overhead remains under 2 MB with no measurable idle cost when awareness is
off; the target checks are still pending.

Performance rules for later phases:

- No continuous animation loops; idle animation is periodic and suspends while
  hidden.
- Summon hotkey and tray are event-driven; hiding to tray must not recreate
  WebView2, and hidden idle CPU stays under 0.5% of all cores.
- Study path edits are local JSON with a 30-snapshot undo journal; no background
  jobs, polling, or network calls.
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
- **v0.6.0 (release candidate)** — Phase 4 rhythm and awareness: custom Pomodoro
  presets, explicit session confirmation, topic-linked sessions, scheduled
  appearances with quiet queueing, opt-in activity awareness, and opt-in break
  cues. The `v0.6.0` tag and a native Windows x64 build (`tomo.exe`, 5,039,616
  bytes) are in place; the core Phase 4 flow and visible/hidden footprint
  sampling pass on a native Windows runner, while the i3 target walkthrough and
  measurements are pending. See the
  [release notes](docs/release-notes-v0.6.0.md) for the artifact hash.

## Project layout

```text
src/
  awareness/          Opt-in presence and quiet-state policy
  character/          AnimationAdapter contract and docs
  components/         Character, titlebar, navigation, timer, presets, notices
  lib/                Formatting, persistence, timers, awareness, hotkey, drag
  path/               Study-path model, ranks, looks, and suggestion rules
  pomodoro/           Pure Pomodoro state machine and React hook
  schedule/           Appearance model, suppression rules, and wake scheduler
  stunts/             Stunt catalogue, suppression policy, director
  views/              Today, Focus, Schedule, Study path, Log, Progress, Settings
src-tauri/            Rust/Tauri backend, tray, hotkey, awareness, icons
docs/
  phase-0-report.md   Frozen Phase 0 spike report
  phase-1-report.md   App foundation + summon validation and measurements
  phase-2-report.md   Stunts, suppression matrix, and pending target checks
  phase-3-report.md   Path edits, ranks, looks, suggestions, and pending checks
  phase-4-report.md   Awareness, schedules, Pomodoro, and pending checks
  release-notes-v0.2.0.md
  release-notes-v0.3.0.md
  release-notes-v0.4.0.md
  release-notes-v0.5.0.md
  release-notes-v0.6.0.md
  roadmap.md          Phases, theme, personality, RAM/CPU impact
  definition-of-done.md
scripts/icon.html     Source for the original app icon
scripts/measure-app.ps1
scripts/measure-stunt-peak.ps1
scripts/test-awareness-policy.mjs
scripts/test-path-model.mjs
scripts/test-pomodoro-model.mjs
scripts/test-schedule-model.mjs
scripts/test-stunt-policy.mjs
scripts/validate-window.ps1
scripts/validate-drag-resize.ps1
scripts/validate-summon.ps1
```
