# Tomo v0.6.0 — Activity Awareness, Scheduled Appearances, and Custom Pomodoro

**Status:** Release candidate. Phase 4 is implemented and the code checks pass;
the Windows target-machine walkthrough, measurement, and final artifact hash are
recorded when the release is cut.

Tomo now knows when to stay quiet, can keep a gentle schedule, and runs the
Pomodoro rhythm you actually use. Every session is still logged only after you
confirm it.

## Highlights

- **Opt-in activity awareness:** off by default. While enabled, Tomo reads only
  the foreground fullscreen state, Windows DND/Focus Assist state, and system
  idle seconds, once every 20 seconds while visible. No keys, screen pixels,
  window titles, browsing history, or content.
- **Scheduled appearances:** create, edit, enable, disable, and delete a check-in
  with a time and weekday set. An appearance can show Tomo, show a prompt, or
  offer a saved preset. It never starts a session.
- **One wake timer, no replay pile-up:** the next occurrence is armed once.
  Appearances older than two minutes are dropped, and a handled occurrence key
  prevents duplicate alerts.
- **Visibility-aware schedules:** "Only when I call him" turns an appearance into
  a quiet in-app note instead of self-showing Tomo. Other modes may summon a
  hidden window only after focus, compact, DND, quiet-hours, budget, fullscreen,
  and awareness checks pass.
- **Custom Pomodoro presets:** edit focus, short break, long break, and rounds;
  save, rename, and delete presets, up to 12 total including the fixed classic
  fallback. The active preset can be switched from Settings or the Focus room.
- **No-penalty controls:** pause, +5 minutes, skip focus/break, and end early.
  Wall-clock deadlines keep phases accurate even when the window is throttled.
- **Auto-start is opt-in and off by default.** No next phase begins without that
  setting, and a schedule only selects a preset when the user starts the clock.
- **Session confirmation and topic links:** a completed focus phase opens a
  confirmation dialog. Link a current path topic, then log it; discard and
  nothing is written. The study log shows the linked topic.
- **Break care:** optional quiet two-note chime and optional break bubble. Both
  are local, off by default, and suppressed by quiet hours, DND, and reduced
  motion.
- **Break-aware surfaces:** Today, Sidebar, compact mode, and the Focus room show
  focus versus break state clearly.

## Validation

- 28/28 stunt-policy checks pass (`npm run test:stunts`).
- 17/17 study-path checks pass (`npm run test:path`).
- 14/14 schedule checks pass (`npm run test:schedule`).
- 9/9 Pomodoro checks pass (`npm run test:pomodoro`).
- TypeScript and production frontend build pass (`npm run check`).
- Windows `cargo check` passes, including the new `activity_snapshot` command.
- Local release build produced `tomo.exe` (5,036,544 bytes, SHA-256
  `F0B7C0B482BDC316459EFA440765496C47A3BDFD59F5C0F6D60CA391D06DEF16`). The
  artifact is not published or target-validated yet.
- Browser smoke checks covered custom preset creation/persistence, schedule
  firing, awareness fallback, focus completion, confirmation, and topic linking.
- The Windows restart/persistence walkthrough, live DND/fullscreen suppression,
  interactive control review, and memory/CPU measurement still need to run. See
  the [Phase 4 report](phase-4-report.md); no performance numbers are claimed
  yet.

## Upgrade notes

- Existing tasks, sessions, settings, stunts, paths, ranks, and looks are
  preserved.
- Presets are stored under `tomo.pomodoro.v1`; schedules under
  `tomo.schedules.v1`. Existing settings load with awareness, auto-start, break
  bubble, and break sound all off.
- If the old single focus length was not 25 minutes, it becomes a `-minute
  focus` custom preset instead of snapping back to classic. Classic 25/5 is
  always added as the fixed fallback.
- Existing sessions remain valid. The optional `topicId` and `topicTitle` fields
  are only added to newly confirmed sessions that select a topic.
- Classic 25/5 is fixed. Use **Save as new** to make an editable copy.
- **Clear local data** now clears presets and schedules along with tasks,
  sessions, path data, ranks, looks, and preferences.
- The app identifier remains `com.tomo.study`.

## Known limitations

- Suppressed or missed scheduled appearances are dropped, not deferred into a
  catch-up queue.
- Only completed focus phases propose a session; partial focus time is not
  logged.
- OS DND detection is Windows-specific. Development builds on other platforms
  report `unsupported` rather than guessing.
- The release is an unsigned portable executable; installer packaging and signing
  are Phase 6 work.
- Windows target validation for Phases 2, 3, and 4 is still pending.

## Build

```powershell
npm install
npm run check
npm run tauri build -- --no-bundle
```

See the [Phase 4 report](phase-4-report.md) and the
[roadmap](roadmap.md) for details.
