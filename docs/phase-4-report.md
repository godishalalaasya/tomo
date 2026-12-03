# Phase 4 Report — Activity Awareness, Scheduled Appearances, and Custom Pomodoro (`v0.6.0`)

**Date:** 3 December 2026

**Status:** Phase 4 is **implemented** in `v0.6.0`. The policy suites, production
TypeScript build, Windows-target Rust compile check, native Windows release
build, and the core Phase 4 runtime flow all pass. A native Windows runner also
measured the visible and hidden process tree. The remaining target-machine
checklist items — migration from `v0.5.0` data, OS quiet-mode suppression,
schedule delivery in every visibility mode, catch-up boundaries, break cues,
topic-linked logging, and the i3-1005G1 / 8 GB measurement — still need the
target machine. No claim is made for the i3 hardware yet.

## Summary

Phase 4 adds three connected pieces:

- **Opt-in activity awareness** that only tells Tomo whether the user is present
  and whether Windows is quiet. It is off by default, never awards progress, and
  reads no content.
- **Scheduled appearances** that can show Tomo, display a prompt, or offer a
  Pomodoro preset at a chosen time, while obeying visibility mode, focus,
  fullscreen, quiet hours, DND, system idle, and the proactive budget.
- **A custom Pomodoro** with editable presets, no-penalty pause/extend/skip/end,
  an explicit confirmation before logging, optional auto-start, topic-linked
  sessions, and opt-in break cues.

Sessions still start only from a user action. A schedule can offer a preset but
never presses Start.

## What shipped

### Activity awareness (opt-in)

- The Settings **Awareness** panel is the opt-in surface. It explains exactly
  what is read next to the switch, and the switch is off by default.
- The native `system_awareness` command returns only two values:
  - seconds since the last keyboard or mouse input via `GetLastInputInfo`;
  - whether Windows reports a quiet notification state via
    `SHQueryUserNotificationState` (busy, presentation, fullscreen D3D, or quiet
    time).
- No keystrokes, window titles, screen pixels, browsing history, or content are
  read. Nothing is written to disk and nothing is sent anywhere.
- The WebView polls once every **8 seconds**, and only while awareness is
  enabled. Switching it off clears every awareness effect immediately and stops
  the interval.
- System idle is **180 seconds** and suppresses automatic appearances and
  stunts while the user is away. It never changes tasks, sessions, path status,
  ranks, or looks.
- OS-level DND is combined with the manual **Do not disturb** switch. Manual DND
  always wins. Turning awareness off restores the manual-only behavior.
- Non-Windows builds return the safe active/not-disturbed state.

### Scheduled appearances

- The new **Schedule** view creates, edits, enables, disables, and deletes
  appearances.
- Each appearance has a title, optional message, local time, day selection, and
  one action:
  - **Show Tomo** — a quiet hello;
  - **Show a prompt** — the message appears with an optional focus-room shortcut;
  - **Offer a Pomodoro** — a preset is selected for the focus room, but the
    session does not start.
- A schedule can never award progress, change the path, or start a timer.
- **Visibility mode wins.** In "Only when I call him" mode every scheduled
  appearance becomes one queued quiet note; it never shows the window. In
  "Hidden until a timer" mode an allowed appearance may surface the window.
- Suppression order:
  1. disabled schedule: skip;
  2. exhausted proactive budget: skip and mark fired;
  3. call mode, compact mode, an active focus loop, fullscreen, quiet hours,
     DND, or system idle: queue one quiet note;
  4. otherwise deliver the action.
- Queueing collapses multiple held appearances into a single note with a count,
  never a pile of alerts.
- Catch-up is bounded to **15 minutes** after the scheduled time. Older missed
  appearances are dropped and marked fired instead of replayed.
- One wake timer is scheduled for the next occurrence. There is no per-second
  schedule polling. `lastFiredKey` prevents duplicate delivery across renders,
  restarts, and repeated checks.
- The proactive budget is shared with long-idle stunts. A skipped appearance
  never spends budget; a delivered or quietly queued appearance counts once.

### Custom Pomodoro

- Editable presets cover focus length, short break, long break, and rounds before
  a long break. **Classic 25/5** ships as the default preset.
- Presets can be created, renamed, edited, and deleted. Deleting every preset
  restores the classic default.
- The timer supports focus, short break, and long break phases, with a round
  counter that selects a long break every configured number of rounds.
- Controls:
  - start, pause, and resume;
  - extend the current phase by five minutes;
  - skip a break;
  - end early and reset the current phase;
  - reset the timer.
- Pause, extend, skip, end early, reset, and canceling a completion **never**
  write a session and never apply a penalty or guilt copy.
- A finished focus phase creates a pending completion. The only path that writes
  to the study log is the explicit **Log session** action.
- Auto-start of the next phase is a setting and is **off by default**. When off,
  every focus and break begins with a click.
- A focus phase can link to a current path topic. The session stores the topic
  id, topic title, and subject title at the time it completes. Editing the path
  later does not rewrite the log.
- Break cues are opt-in:
  - a gentle two-note Web Audio chime with no audio file and no stored audio;
  - a quiet in-app break bubble.
  - Both respect quiet hours and DND. The bubble and toast animation are
    disabled when reduced motion is on.
- The timer catches up with wall-clock time after the WebView is hidden,
  minimized, or throttled. Each wake advances by the real elapsed seconds and
  stamps a completed focus with the time it actually finished.
- In "Hidden until a timer" mode, a finished focus phase may surface the window
  for confirmation. In call mode Tomo never self-appears, and in always-visible
  mode a user who closed to the tray is left alone.

### Integration

- The sidebar adds **Schedule** and shows the number of quietly queued
  appearances.
- Focus room adds preset selection, the current phase and round, the pause /
  extend / skip / end controls, topic linking, and the confirmation card.
- Compact mode shows the current phase, remaining time, and a pending
  confirmation prompt.
- Study sessions gain optional topic metadata without breaking existing records.
- Settings adds Pomodoro presets, auto-start, break sound, break bubble,
  awareness, and the awareness status readout.
- **Clear local data** now also clears presets, schedules, the queued appearance,
  the active preset, and awareness settings.
- No network calls, telemetry, screen capture, keystroke logging, or background
  progress awards were added.

## Automated checks

`npm run check` runs all policy suites and the production build:

| Check | Command | Result |
|---|---|---|
| Stunt policy | `npm run test:stunts` | **28/28 passed** |
| Study path | `npm run test:path` | **17/17 passed** |
| Activity awareness | `npm run test:awareness` | **9/9 passed** |
| Pomodoro model | `npm run test:pomodoro` | **27/27 passed** |
| Scheduled appearances | `npm run test:schedule` | **27/27 passed** |
| TypeScript + production frontend | `npm run build` | **Pass** |
| Windows-target Rust compile | `cargo check --target x86_64-pc-windows-msvc` | **Pass** (compile check only, not a Windows run) |
| Cross-compiled Windows candidate | `npx tauri build --runner cargo-xwin --target x86_64-pc-windows-msvc --no-bundle` | **Pass** (PE32+ GUI x64; build check, not launched) |
| Native Windows build and runtime | Windows validation workflow | **Pass** (native x64 build, window/tray, Phase 4 flow, visible/hidden sampling) |

The Phase 4 suites cover:

- awareness normalization, idle threshold, opt-in gating, manual DND precedence,
  and full removal of OS effects when awareness is disabled;
- preset defaults, clamping, save/replace/delete, classic fallback, focus
  metadata, ticking, pending completion, explicit logging, break transitions,
  long breaks, no-penalty cancel/end/skip, auto-start, extension accounting, and
  wall-clock catch-up;
- schedule time validation, normalization, day labels, next occurrence, wake
  selection, due/catch-up rules, once-only delivery, visibility modes, focus,
  fullscreen, quiet hours, DND, system idle, budget, action payloads, queue
  persistence, and calm queue copy.

## Native Windows runtime validation

The core Phase 4 flow was exercised end to end on a native Windows runner by the
[Windows validation workflow](https://github.com/godishalalaasya/tomo/actions/workflows/windows-validation.yml).
Run [#47155514966](https://github.com/godishalalaasya/tomo/actions/runs/47155514966)
used Windows Server 2025, 4 vCPUs of an AMD EPYC 7763, 16 GB RAM, and the system
WebView2 runtime. It built the application natively and reported
`PHASE4 WINDOWS VALIDATION PASSED` after 29 PASS checkpoints.

| Check | Result |
|---|---|
| Policy suites and production frontend build (`npm run check`) | Pass |
| Native Windows Rust unit tests | Pass |
| Native Windows release build | Pass |
| Window launch, minimize/restore, maximize/restore, tray hide | Pass |
| Awareness opt-in, native Windows readout, clean disable | Pass |
| Custom preset save and selection | Pass |
| Schedule create, restart persistence, edit, disable/enable, delete | Pass |
| Extend, pause, resume, and end early leave the study log empty | Pass |
| Hidden-to-tray timer completion asks for confirmation | Pass |
| Cancel completion logs nothing; explicit confirmation logs the session | Pass |
| Visible idle footprint (30 s) | **76.8 MB** private working set, **0.04%** of all cores |
| Hidden footprint (30 s) | **80.7 MB** private working set, **0.12%** of all cores |

Both samples come from the same
[run 47155514966](https://github.com/godishalalaasya/tomo/actions/runs/47155514966),
each after a fresh launch. The logs assert `State: visible` with
`visible=True` and `State: hidden` with `visible=False`. Both are within the
≤200 MB and ≤0.5% hidden-CPU guardrails.

The native Windows CI build produced `tomo.exe` (Windows x64, portable,
unsigned, **5,039,616 bytes**), SHA-256
`abe01b89f7b9fc7e4752171444dfaf19ddbbd3276d32b2334635cd2cddd4dc3b`.

This is a real Windows run, but it is not the i3-1005G1 / 8 GB target named in
the Definition of Done. The target-hardware performance pass and the remaining
checklist items below are still open.

## Exit criteria status

| Criterion | Status |
|---|---|
| Awareness off by default and behind a clear opt-in | Pass: Settings panel, off by default |
| Disabling awareness removes all effects | Pass in policy tests and state wiring |
| Awareness reads only presence/quiet signals | Pass by native command surface |
| No progress awards from awareness | Pass by design; awareness has no path writer |
| Schedules create, edit, enable, delete | Pass in model and native Windows run (create, restart persistence, edit, toggle, delete) |
| Schedules obey visibility, focus, fullscreen, quiet hours, DND, budget | Pass in 27 policy checks; schedule-delivery walkthrough in each visibility mode still pending |
| Skipped appearances do not replay as a pile | Pass: 15-minute catch-up, one queue note |
| Editable focus/break/rounds and saved presets | Pass in model; native Windows run saved and selected a preset |
| Classic 25/5 ships as default | Pass |
| Pause/extend/skip/end early have no penalty | Pass in model; native Windows run confirmed pause, resume, extend, and end early leave the log empty |
| Auto-start is explicit and off by default | Pass |
| Topic-linked sessions log only after confirmation | Pass in model; native Windows run confirmed canceling logs nothing and explicit confirmation logs; topic-link UI check still pending |
| Break sound/bubble opt-in and suppressed | Implemented; target audio/visual check pending |
| No session starts without a user action | Pass; schedules only offer presets |
| No network calls | Pass; no network code added |
| Window, tray hide, and hidden-to-tray timer confirmation | Pass on native Windows runner |
| Measured incremental RAM/CPU | Native runner: visible **76.8 MB / 0.04%**, hidden **80.7 MB / 0.12%**; i3 target measurement pending |

## Release candidate artifacts

Native Windows CI build:

- `tomo.exe` (Windows x64, portable, unsigned, **5,039,616 bytes**)
- SHA-256: `abe01b89f7b9fc7e4752171444dfaf19ddbbd3276d32b2334635cd2cddd4dc3b`
- Built natively on the Windows validation runner in run
  [#47155514966](https://github.com/godishalalaasya/tomo/actions/runs/47155514966)
  with the release profile and `--no-bundle`.

Cross-compiled Linux candidate:

- `tomo.exe` (Windows x64, portable, unsigned, **5,038,592 bytes**)
- SHA-256: `EA56528EF8E140443B84C7B686DB9CA738F3C5AE5B00634AF43CC040BD6F57E1`
- PE32+ GUI executable, x86-64, built with the release profile and
  `--no-bundle`, cross-compiled on Linux with `cargo-xwin`.
- Kept as a build reproducibility check, not as the final published artifact.

## Pending target-machine checklist

Run these on the target Windows machine before marking Phase 4 complete:

1. Launch the native Windows `tomo.exe` (5,039,616 bytes, SHA-256
   `abe01b89f7b9fc7e4752171444dfaf19ddbbd3276d32b2334635cd2cddd4dc3b`) with
   existing `v0.5.0` data. Confirm tasks, sessions, path, ranks, looks, and
   settings still load. Confirm the new defaults appear without a fake session
   or schedule. If the final release artifact changes, record its new hash here.
2. Leave awareness off and confirm no `system_awareness` calls occur. Enable it,
   confirm the presence and Windows-quiet readouts update at the documented
   interval, then disable it and confirm OS quiet-mode and idle suppression stop
   immediately.
3. With Windows quiet mode or presentation mode active, confirm a task stunt and
   a scheduled appearance are suppressed. Repeat with manual DND.
4. Create one schedule of each action type. Edit the time, message, days, and
   preset; disable and re-enable it; delete it. Restart and confirm enabled
   schedules, times, days, actions, and fired keys persist.
5. In each visibility mode, let an allowed schedule come due:
   - **Always visible:** the notice appears without stealing focus;
   - **Hidden until a timer:** the window may surface;
   - **Only when I call him:** the window never appears and one quiet queue note
     waits in Schedule.
6. Hold appearances with focus, fullscreen, quiet hours, DND, system idle,
   compact mode, and an exhausted budget. Confirm the first six queue one note
   and the budget case skips without replay.
7. Close Tomo at a scheduled time, reopen 10 minutes later, and confirm the
   appearance fires once. Reopen 30 minutes later and confirm the old appearance
   is dropped, not replayed.
8. Save, rename, edit, and delete presets. Delete every preset and confirm
   Classic 25/5 returns. Confirm a session in progress keeps its original
   lengths while a preset is edited.
9. Pause, extend, skip a break, end early, reset, and cancel a completion.
   Confirm the study log does not change. Then complete a focus phase, link a
   path topic, confirm the session, and verify the log stores the topic and
   subject snapshot.
10. Confirm auto-start is off by default, then enable it and verify the next
    phase starts only after confirmation. Repeat with a break ending.
11. Hide Tomo to the tray during a short focus phase. Confirm the countdown
    catches up on return and the pending completion is accurate. In "Hidden until
    a timer" mode, confirm the window surfaces once for confirmation, not as a
    pile.
12. Enable the break chime and bubble. Confirm both are quiet during quiet hours
    and DND and that the bubble does not animate under reduced motion.
13. Measure visible and hidden private working set and idle CPU with awareness
    off, awareness on, one active Pomodoro, and one pending schedule. Record the
    real numbers here.

## Performance expectations

Phase 4 adds:

- one **8-second** native poll only while awareness is opted in;
- one **1-second** JavaScript interval only while a Pomodoro phase is running,
  with wall-clock catch-up instead of a backlog of state updates;
- one wake timeout for the next scheduled appearance, plus a bounded catch-up
  check when schedules change;
- presets and schedules as small local JSON records;
- no network calls, no per-second schedule polling, no background jobs, and no
  continuous animation.

Expected overhead is under **2 MB** private working set and no measurable idle
CPU increase when awareness is off and no timer is running. These remain
expectations, not measurements, until the target checklist above runs.
