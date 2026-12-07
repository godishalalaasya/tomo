# Phase 4 Report — Activity Awareness, Scheduled Appearances, and Custom Pomodoro (`v0.6.0`)

**Status:** Phase 4 is **implemented** in `v0.6.0`. The schedule and Pomodoro
models, production TypeScript build, and Windows Rust compile pass. The Windows
restart/persistence walkthrough, live DND/fullscreen suppression check, and
memory/CPU measurement still need to run on the target i3-1005G1 / 8 GB machine.
No Phase 4 performance numbers are claimed yet.

## What shipped

### Activity awareness (opt-in)

- The setting is **off by default**. No activity command runs while it is off.
- The native `activity_snapshot` command reads exactly three signals:
  - whether the foreground window is fullscreen;
  - the Windows notification state (`SHQueryUserNotificationState`);
  - seconds since the last keyboard or mouse input (`GetLastInputInfo`).
- It does not read keys, screen pixels, window titles, browsing history, files,
  or document content.
- While the opt-in is on and the window is visible, the WebView takes a snapshot
  every 20 seconds. Polling stops when the window is hidden or the setting is
  turned off.
- Scheduled appearances take one fresh snapshot at fire time instead of starting
  a second polling loop.
- OS DND / Focus Assist and system idle add suppression on top of the manual DND
  and quiet-hours rules. Turning awareness off clears the snapshot immediately.
- No awareness signal awards progress, completes a topic, or starts a session.

### Scheduled appearances

- Settings can create, edit, enable, disable, and delete appearances. Each entry
  has a time, weekday set, label, and one action:
  - **Show Tomo** — a presence check-in;
  - **Show a prompt** — a short user-authored line;
  - **Offer a preset** — offers a saved Pomodoro preset. Choosing it from the
    note selects the preset without starting it.
- A single wake timer is armed for the next occurrence across all schedules.
  There is no per-second scan.
- Occurrences older than the two-minute grace window are dropped. The handled
  occurrence key is stored with the schedule, so reloading inside the window
  cannot fire the same appearance twice.
- Suppression order: focus session, compact mode, manual DND, quiet hours,
  shared proactive budget, foreground fullscreen, fresh awareness snapshot.
  Suppressed appearances are marked handled, not replayed later.
- "Only when I call him" mode turns an appearance into a quiet in-app note. It
  never self-shows the character. The other visibility modes may summon a hidden
  window only after every check passes.
- Scheduled appearances and long-idle stunts share the same daily proactive
  budget.

### Custom Pomodoro

- The classic 25/5 preset is a fixed fallback. Users can save up to 12 presets in
  total (classic included), edit their own copies, rename them, delete them, and
  switch the active preset from Settings or the Focus room.
- Focus, short break, long break, and rounds before a long break are editable on
  custom presets.
- Phases use an epoch deadline rather than a decrementing counter, so a throttled
  background tick cannot make a phase finish early or drift. The 1 Hz UI ticker
  runs only while a phase is active.
- Pause, +5 minutes, skip focus/break, and end early are available without a
  penalty. Ending an untouched idle timer says there is nothing to end instead of
  claiming a session was stopped.
- Auto-start of the next phase is an explicit setting and defaults to off.
- Break bubbles and a quiet two-note chime are separate opt-ins. Both respect
  manual DND, quiet hours, OS DND, and reduced motion. The chime is generated
  locally with the Web Audio API; no audio file is shipped or stored.

### Session confirmation and topic links

- Completing a focus phase opens a confirmation dialog instead of logging
  automatically.
- The dialog shows the minutes and intention, and offers an optional link to a
  current, not-done path topic.
- **Log session** stores the session with optional `topicId` and `topicTitle`.
  **Discard** stores nothing. Escape and backdrop clicks discard.
- Canceling leaves the chosen intention and topic in place for the next round.
- The study log displays the linked topic under the session label.

### Integration and reset

- Focus room displays the active preset, round number, phase, and controls for
  +5 minutes, skip, and end early.
- Today, Sidebar, and compact mode distinguish focus from break phases.
- Settings groups Summon, Daily target, Pomodoro, Schedules, Stunts, Awareness,
  and Companion panels.
- **Clear local data** also clears presets, schedules, the pending confirmation,
  the quiet schedule note, and the break bubble. Reset returns to the classic
  preset and an empty schedule list.
- Upgrade migration: a previous non-25-minute `focusMinutes` setting becomes a
  `-minute focus` custom preset on first Phase 4 load. Classic 25/5 is still
  installed as the fallback.

## Automated checks

`npm run check` runs all pure suites and the production build:

- `npm run test:stunts` — 28/28 stunt-policy checks.
- `npm run test:path` — 17/17 study-path checks.
- `npm run test:schedule` — 14/14 schedule checks:
  - weekday schedules skip the weekend;
  - disabled schedules never produce an occurrence;
  - `nextSchedule` picks the earliest enabled occurrence;
  - an occurrence less than a second away is still armed today;
  - an occurrence is due only inside the grace window;
  - a missed occurrence is dropped, not replayed;
  - `lastFiredKey` prevents a duplicate alert;
  - days outside the schedule never fire;
  - day descriptions and action labels stay clear.
- `npm run test:pomodoro` — 9/9 Pomodoro checks:
  - classic 25/5 is the default;
  - invalid values clamp rather than crash;
  - duplicate ids are removed and an empty list falls back to classic;
  - phase durations come from the active preset;
  - the fourth completed round earns a long break;
  - skipping focus goes to a short break;
  - round numbers stay one-based;
  - preset summaries remain readable.
- `tsc && vite build` — production TypeScript and Vite build.
- `cargo check --manifest-path src-tauri/Cargo.toml` — Windows Rust compile,
  including the new `activity_snapshot` command.
- `npm run tauri build -- --no-bundle` — release build produced
  `src-tauri/target/release/tomo.exe` (5,036,544 bytes, SHA-256
  `F0B7C0B482BDC316459EFA440765496C47A3BDFD59F5C0F6D60CA391D06DEF16`).
  This is a local build artifact, not a published or target-validated release.

## Browser smoke checks

These ran against the Vite dev server in Chromium, not on the target Windows
release:

- created a custom preset, saved it, and confirmed it persisted in local storage;
- created a schedule at the current minute and saw the in-app notice fire once;
- toggled awareness on and confirmed the panel stayed stable when the Tauri
  command was unavailable;
- completed a 40-minute focus phase through a simulated clock advance, confirmed
  the modal appeared, selected a path topic, logged it, and verified the stored
  `topicId` and `topicTitle`;
- confirmed the break phase, intent field state, and controls rendered correctly.

## Exit criteria status

| Criterion | Status |
|---|---|
| Awareness off by default; disabling removes effects | Pass by design; native check pending |
| Only suppression/presence signals | Pass; native command reads three signals only |
| Schedules create/edit/enable/delete | Pass; browser smoke plus model tests |
| Schedules obey visibility, quiet hours, DND, focus, fullscreen, budget | Pass by code path; live Windows check pending |
| Missed appearances do not replay | Pass in model tests and wake-timer design |
| Custom presets persist; classic 25/5 ships | Pass; model tests and browser smoke |
| Pause/extend/skip/end early have no penalty | Pass by design; interactive review pending |
| Auto-start opt-in and off by default | Pass |
| Sessions link to topics and log only after confirmation | Pass in browser smoke; restart check pending |
| Break sound/bubble optional and suppressed | Pass by code path; live check pending |
| No session starts without user action | Pass; schedules only prompt or select a preset |
| No network calls in this phase | Pass; all new work is native/local |

## Pending target-machine checklist

Run these on the target Windows machine before marking Phase 4 complete:

1. Build `v0.6.0`, launch with previous local data present, and confirm existing
   tasks, sessions, path, ranks, and settings still load.
2. Create two presets, edit one, delete one, switch presets, restart, and confirm
   the active preset, lengths, and custom names persist. Confirm classic 25/5
   remains fixed.
3. Start a custom short focus phase. Pause, resume, +5, skip, and end early.
   Confirm no session is logged without confirmation and no penalty copy appears.
4. Complete a focus phase, confirm the modal, link a topic, and verify the study
   log shows the topic. Repeat and discard; confirm no new session exists.
5. Create a schedule one minute ahead in each visibility mode. Confirm:
   - "Always" shows the notice;
   - "Only when I call him" shows a quiet note and does not summon the window;
   - "Hidden until a timer" summons after the checks pass.
6. Suppress a due appearance with focus, compact mode, DND, quiet hours, a spent
   budget, a fullscreen app, and OS Focus Assist. Confirm it is marked handled
   and does not reappear after restart.
7. Enable awareness and confirm the panel shows fullscreen, OS DND, and idle
   values. Disable it and confirm no further native queries occur.
8. Measure visible and hidden private working set and idle CPU with presets and
   schedules populated. Expected overhead is under 2 MB; record the real numbers
   in this file.

## Performance expectations

Phase 4 adds:

- one 1 Hz interval only while a Pomodoro phase runs;
- one wake timer for the next scheduled occurrence;
- one native snapshot every 20 seconds only while awareness is enabled and the
  window is visible;
- a few small JSON arrays in local storage;
- no network calls, no always-listening audio, and no continuous animation loop.

The expected incremental cost is under 2 MB private working set and no
measurable increase in hidden idle CPU. These remain expectations, not
measurements, until the target checklist above runs.

## Known limitations

- Scheduled appearances are dropped when suppressed or missed by more than two
  minutes; they are not deferred into a catch-up queue. This is deliberate.
- OS DND detection uses the Windows notification state; non-Windows development
  builds report `unsupported` and never treat it as DND.
- The activity panel is inline in Settings rather than a separate first-run
  wizard. The opt-in is still explicit and off by default.
- Partially completed focus phases cannot be logged from the confirmation flow;
  only a completed focus phase proposes a session.
- The release remains an unsigned portable executable. Installer packaging,
  signing, window position memory, and autostart are Phase 6 work.
- Windows target validation for Phases 2, 3, and 4 is still pending.
