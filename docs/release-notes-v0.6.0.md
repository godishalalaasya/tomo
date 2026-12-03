# Tomo v0.6.0 — Activity Awareness, Schedules, and Custom Pomodoro

**Status:** Release candidate. Phase 4 is implemented, all policy suites and the
production build pass, and a Windows x64 candidate executable is built. The core
Phase 4 flow now passes on a native Windows runner, including window/tray
controls, hidden-to-tray timer confirmation, and visible/hidden footprint
sampling. The i3-1005G1 / 8 GB target-machine checks and target performance
measurements are still pending.

Tomo now keeps a rhythm you define. Build a Pomodoro that fits your day, link a
session to a path topic, and let a scheduled appearance offer a prompt or preset
without ever starting anything on its own. If you opt in, Tomo can also tell
when you are away or Windows is quiet, so he stays quiet too.

## Highlights

- **Custom Pomodoro presets:** edit focus, short break, long break, and rounds;
  save, rename, and delete presets. Classic **25/5** ships as the default and
  comes back if every preset is deleted.
- **No-penalty controls:** pause, resume, extend by five minutes, skip a break,
  end early, or reset. None of those actions logs a session or applies a
  penalty.
- **Confirm before logging:** a finished focus phase waits for **Log session**.
  **Don't log** throws the pending record away and logs nothing.
- **Optional auto-start:** off by default. When off, every focus and break starts
  with your click.
- **Topic-linked sessions:** point a focus phase at a current path topic. The
  log stores the topic and subject snapshot, not a live path reference.
- **Scheduled appearances:** create, edit, enable, disable, and delete times that
  can show Tomo, show a prompt, or offer a Pomodoro preset. A schedule never
  presses Start.
- **Visibility and suppression:** schedules obey call mode, compact mode, focus,
  fullscreen, quiet hours, DND, system idle, and the proactive budget. Held
  appearances collapse into one quiet note.
- **Bounded catch-up:** an appearance that came due in the last 15 minutes can
  still surface once. Older missed appearances are dropped, never replayed as a
  pile.
- **Opt-in activity awareness:** off by default. Tomo reads only seconds since
  the last input and whether Windows is in a quiet state, once every eight
  seconds. No keystrokes, screen content, titles, or history. Disabling it removes
  every effect.
- **Break cues:** an optional gentle two-note chime and an optional in-app
  bubble. Both are off by default and respect quiet hours and DND; the bubble
  does not animate under reduced motion.
- **Hidden-window timer catch-up:** a throttled or hidden WebView no longer makes
  a 25-minute session take an hour. Each timer wake advances by real elapsed time
  and records the actual finish time.

## Validation

- 28/28 stunt policy checks pass (`npm run test:stunts`).
- 17/17 study-path checks pass (`npm run test:path`).
- 9/9 activity-awareness checks pass (`npm run test:awareness`).
- 27/27 Pomodoro model checks pass (`npm run test:pomodoro`).
- 27/27 scheduled-appearance checks pass (`npm run test:schedule`).
- TypeScript and production frontend build pass (`npm run check`).
- A Windows x64 release candidate was cross-compiled with `cargo-xwin`, and the
  same sources build natively on the Windows validation runner. The native
  artifact is a PE32+ GUI executable and its checksum is recorded below.
- The native Windows run passed window/tray controls, awareness opt-in, custom
  preset save/select, schedule create/restart-persistence/edit/toggle/delete,
  no-penalty focus controls, hidden-to-tray completion confirmation, and the
  explicit log/cancel paths. It also sampled both idle states from fresh
  launches: **76.8 MB / 0.04% of all cores** visible and **80.7 MB / 0.12%**
  hidden. See the [Phase 4 report](phase-4-report.md) for the check list and
  run link.
- The i3-1005G1 / 8 GB target-machine walkthrough, OS quiet-mode behavior,
  schedule delivery in every visibility mode, break cues, and target
  performance measurements still need to run on that machine.

## Upgrade notes

- Existing tasks, sessions, settings, study path, ranks, looks, and stunts are
  preserved.
- The old single focus-duration setting is replaced by presets. The first launch
  shows Classic 25/5; no session is created or modified.
- New local storage keys: `tomo.presets.v1`, `tomo.active-preset.v1`,
  `tomo.schedules.v1`, and `tomo.schedule-queue.v1`.
- **Clear local data** now also clears presets, schedules, the queued appearance,
  the active preset, and awareness settings.
- The app identifier remains `com.tomo.study`.

## Known limitations

- Windows target validation for Phases 2, 3, and 4 on the i3-1005G1 / 8 GB
  machine is still pending. Phase 4's core flow has passed on a native Windows
  CI runner, which is not the target machine.
- Scheduled appearances use one wake timer and a 15-minute catch-up window.
  The target check must confirm how Windows throttles a hidden WebView2 window;
  if a wake is late, it is still delivered once inside the window and dropped
  after it.
- Activity awareness is a Windows-only signal. Other platforms return the safe
  active/not-disturbed state and do nothing.
- Break audio uses Web Audio and is created only on the user's confirmation
  gesture. No audio file is loaded or stored.
- Voice remains Phase 5 work.
- The release is an unsigned portable executable; installer packaging and
  signing are Phase 6 work.

## Artifact

- `tomo.exe` (Windows x64, portable, unsigned, **5,039,616 bytes**)
- SHA-256: `abe01b89f7b9fc7e4752171444dfaf19ddbbd3276d32b2334635cd2cddd4dc3b`
- Built from the `v0.6.0` sources on the native Windows validation runner with
  the release profile and no bundle. See [run
  47155514966](https://github.com/godishalalaasya/tomo/actions/runs/47155514966).
- The earlier Linux `cargo-xwin` cross-compile (`5,038,592` bytes, SHA-256
  `EA56528EF8E140443B84C7B686DB9CA738F3C5AE5B00634AF43CC040BD6F57E1`) remains a
  build-reproducibility check, not the published artifact.

## Build

On Windows:

```powershell
npm install
npm run check
npm run tauri build -- --no-bundle
```

On Linux with clang, lld, and `cargo-xwin` installed:

```bash
npm run check
npm run tauri build -- --runner cargo-xwin --target x86_64-pc-windows-msvc --no-bundle
```

See the [Phase 4 report](phase-4-report.md) and the [roadmap](roadmap.md) for
details.
