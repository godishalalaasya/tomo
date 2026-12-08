# Definition of Done

These are release gates for Phase 1 onward. Phase 0 is complete and stays as
recorded in [phase-0-report.md](./phase-0-report.md).

## Every release

### Runs on the target machine

- Launches as a normal resizable Windows app on the i3-1005G1 / 8 GB target.
- No console window, no transparent popup, no click-through region.
- Titlebar drag, double-click maximize, minimize, maximize/restore, close, and
  edge/corner resize work.
- Release build is produced with `npm run tauri build -- --no-bundle`.
- Phase 6+ also produces an NSIS installer and portable zip with
  `npm run package:release`, and every artifact passes `npm run verify:release`.

### Performance is measured, not guessed

- Private working set and idle CPU are measured for the release process tree,
  including WebView2 children.
- Idle CPU is ≤2% of all cores while visible with periodic animation and ≤0.5%
  when hidden or paused.
- Private working set target is ≤200 MB (stretch: ≤160 MB).
- Stunts, if present, are short bursts with no idle CPU cost and no continuous
  particle loops.
- Summon hotkey, tray icon, and hidden/compact mode add no polling loop and do
  not recreate WebView2; hidden idle CPU stays under the 0.5% gate.
- Scheduled appearances use wake timers, not per-second polling; custom Pomodoro
  work only ticks while a phase is active.
- Voice/activity phases record their incremental RAM/CPU in the release notes.

### User control and data ownership

- The study path is edited only by the user. AI suggestions are inert proposals
  requiring per-change approval and can never overwrite, delete, reorder, or
  re-status path items on their own.
- Topic status changes only through explicit user action; no timer, activity
  signal, or AI action changes it silently.
- Every path edit (create, rename, reorder, split, delete) is reversible with
  undo, including accepted AI suggestions.
- Every persisted app value lives in an atomic JSON file under the app data
  directory, each with a previous-good backup slot. Legacy WebView values migrate
  once on first launch.
- All local data can be exported to one JSON file and imported back. Import
  validates the whole file, rejects unknown keys and newer schemas, rolls back
  on write failure, and reloads the app.
- Every stored app value carries a schema version and migrates forward on read; an
  older build never overwrites a value written by a newer schema.
- A summon-hotkey conflict falls back to the default with a visible notice, not
  a silent failure.
- Daily plans, challenges, rank-ups, summaries, and session topic links read
  from the current path rather than a stale copy.
- Sessions start only by user action. Auto-start of the next Pomodoro phase is
  an explicit setting and is off by default.
- A focus session is logged only after the user confirms it; canceling the
  confirmation leaves no session record.
- In "Only when I call him" visibility mode, Tomo never appears on his own for
  stunts, idle prompts, or scheduled appearances.

### Privacy and trust

- No account, no telemetry, no network calls unless the user explicitly enables
  a cloud provider.
- No always-listening microphone. Push-to-talk is the only capture path.
- Audio is not stored by default; any transcript retention is explicit.
- Activity awareness is opt-in and never awards progress.
- AI path suggestions require an explicit request, a clear data-sent notice
  before any cloud call, and per-change approval. A local model is never the
  default on the 8 GB target.
- Local data can be cleared from Settings, and clearing it is verified.
- The public GitHub repository contains no secrets, credentials, personal data,
  or third-party assets. The app itself stays local-first with no account.
- No official third-party artwork, sprites, logos, voice lines, or cloned real
  voices are included or downloaded.

### Personality and tone

- Copy is loud, boastful, competitive, and warm.
- No guilt, shame, streak debt, loss mechanics, or "you failed" language.
- No nagging about missed goals or incomplete tasks.
- Notification budget and quiet hours are respected by every proactive message
  or animation.
- Reduced motion, mute, and frequency controls are available and persist.

### Character and animation

- Every renderer implements all six moods: `idle`, `happy`, `sleepy`,
  `thinking`, `encouraging`, `celebrating`.
- Views render through `AnimationAdapter`; no view imports a concrete renderer.
- Swapping in an original sprite sheet or Rive asset requires no view changes.
- Reduced motion disables large movements and looping idle motion.
- Character art and looks are original.

### UX and accessibility

- Keyboard navigation reaches every control; focus states are visible.
- Text contrast and hit targets are usable at 150% Windows scaling.
- Empty states explain the next action without pressure.
- The layout holds at the 980×640 minimum window size.
- Timer, task, session, and settings changes persist across restart.

### Documentation and release

- README reflects the current phase and the public-repo status.
- Roadmap and Definition of Done are current.
- Phase report or release notes include what changed, known limitations, and
  measured performance.
- Release includes the Windows x64 executable, a short changelog, and checksums.
- Window position/size memory works across restart, monitor changes, compact
  mode, and maximized state.
- Autostart and start-hidden are opt-in, local, and removable by clearing data.
- Git working tree is clean and the commit is pushed to the repository.

## Phase-specific gates

### Phase 1 — Character shell, app foundation, and summon control (complete in `v0.3.0`)

- App shell with Today, Focus room, Study path, Study log, Progress, Settings.
- Local tasks, sessions, daily goal, focus duration, and reduced motion.
- Original boar-masked character and the six-mood adapter boundary.
- Deep indigo / teal / ember theme and hype-style copy.
- Custom titlebar and edge resizing with correct logical-pixel sizing at 150%
  DPI and on smaller work areas.
- Configurable summon hotkey with entrance animation; tray click shows the app;
  compact mode wakes on click.
- Visibility modes Always visible / Only when I call him / Hidden until a
  timer/reminder.
- "Only when I call him" never self-shows; hiding to tray does not recreate
  WebView2.
- Release notes and performance measurements recorded in
  [phase-1-report.md](./phase-1-report.md).
- Final `v0.3.0` validation: 33/33 checks passed; visible 166.4 MB / 0.249% all
  cores; hidden 147.1 MB / 0.226% all cores; same WebView2 PID across hide/show.

### Phase 2 — Stunts (implemented in `v0.4.0`; target validation pending)

- Five stunts with explicit triggers: front flip, boar charge, victory pose,
  stretch/yawn, and drag tumble. Rank-up reuses the director in Phase 3.
- Frequency setting (off / rare / normal / extra), default rare, with the
  per-trigger chances, cooldowns, and idle delays documented in the
  [Phase 2 report](./phase-2-report.md).
- Suppression during focus, fullscreen, quiet hours, DND, hidden/minimized,
  compact mode, reduced motion, an exhausted proactive budget, an active stunt,
  and the short cooldown.
- No stunt blocks input, lasts more than two seconds, loops particles, or runs
  more than once at a time.
- Proactive budget defaults to three long-idle stunts per calendar day and
  persists; direct task/session reactions do not spend it.
- Frequency, proactive budget, quiet hours, DND, and reduced motion persist.
- Reduced motion replaces large movements with small mood reactions and still
  respects the proactive budget.
- Policy matrix: 28/28 checks pass (`npm run test:stunts`), including the
  Phase 3 rank trigger.
- **Pending target-machine gates:** restart persistence walkthrough,
  interactive suppression walkthrough, and measured peak CPU/memory impact.
  These are listed in the [Phase 2 report](./phase-2-report.md); no performance
  numbers are claimed until they run.

### Phase 3 — Editable study path and growth (implemented in `v0.5.0`; target validation pending)

- Create, rename, reorder, split, and delete subjects, topics, and milestones;
  every action persists and is undoable.
- Splits preserve topic notes, due dates, status, and milestone history; topic
  splits place all new pieces in the original position, and subject splits
  divide topics across the new subjects without duplicating them.
- Optional notes and due dates per topic persist; impossible dates are dropped.
- Status changes only from explicit user actions; no passive or AI-driven status
  changes.
- Suggestion drafts are proposals only, require per-change approval, never
  overwrite the path, are undoable, and use no network call in this build.
- Today's domain list, task subject choices, and Progress rank/path summaries
  read from the current path.
- Six ranks and five original looks derive only from completed topics and
  milestones; no decay from missed days or inactivity.
- Undo is capped at 30 snapshots and clear-data resets path, ranks, and looks.
- Pure model tests: 17/17 (`npm run test:path`); production build passes.
- **Pending target-machine gates:** Windows restart/persistence walkthrough,
  interactive create/rename/reorder/split/delete/undo review, and measured
  memory impact. See the [Phase 3 report](./phase-3-report.md); no performance
  numbers are claimed until they run.

### Phase 4 — Activity awareness, scheduled appearances, and custom Pomodoro (implemented in `v0.6.0`; target validation pending)

- Activity awareness off by default and behind a clear opt-in; only
  suppression/presence signals (foreground fullscreen, Windows DND state, system
  idle seconds); disabling it removes all effects; no progress awards.
- Awareness polling is bounded to 20 seconds, runs only while the setting is on
  and the window is visible, and scheduled appearances take one fresh snapshot
  instead of starting another loop.
- Scheduled appearances can be created, edited, enabled, disabled, and deleted;
  they obey visibility mode, quiet hours, DND, focus, compact mode, fullscreen,
  and notification budget; occurrences older than two minutes are dropped and
  never replayed as a pile-up.
- "Only when I call him" mode queues a quiet in-app note and never self-shows.
- Custom Pomodoro: editable focus, short break, long break, and rounds; save,
  rename, and delete up to 12 presets with classic 25/5 shipped as a fixed
  fallback; pause, extend, skip, and end early have no penalty.
- Wall-clock deadlines prevent drift; the 1 Hz ticker runs only during an active
  phase.
- Auto-start of the next phase is an explicit setting, off by default; no
  session starts without user action.
- Sessions link to a current path topic and are logged only after user
  confirmation; canceling leaves no session record.
- Break suggestions from Tomo, optional gentle sound or bubble, both opt-in and
  suppressed by quiet hours/DND/reduced motion.
- Schedule model: 14/14 checks (`npm run test:schedule`); Pomodoro model: 9/9
  checks (`npm run test:pomodoro`); production build and Windows `cargo check`
  pass.
- **Pending target-machine gates:** Windows restart/persistence walkthrough, live
  schedule firing across a hidden/visible restart, interactive DND/fullscreen/
  quiet-hours suppression check, and measured incremental RAM/CPU. See the
  [Phase 4 report](./phase-4-report.md); no performance numbers are claimed
  until they run.

### Phase 5 — Voice (implemented in `v0.7.0`; target validation pending)

- Voice input is off by default and requires an explicit first-use microphone
  consent; stored enabled data without consent normalizes back to off.
- Push-to-talk only, through the visible button and a native global shortcut,
  with the listening indicator visible for the whole capture window.
- Releasing the key, hiding the window, compact mode, backgrounding, disabling
  voice, or clearing data closes the microphone path.
- No audio is recorded, buffered to disk, or stored. Transcript retention is a
  separate opt-in, off by default and capped at 20 local pairs.
- TTS mute toggle, voice picker, speed control, test line, and provider
  abstraction. Windows installed voices are the only available provider.
- The Windows/WebView recognizer's possible online speech path is disclosed
  before first use; no cloud endpoint or key ships in the build.
- Local command parsing never logs sessions, changes path status, or spends the
  proactive budget on its own; unknown speech triggers nothing.
- No real-voice cloning; only installed synthetic Windows voices are used.
- Voice model tests: 13/13 (`npm run test:voice`); production build passes.
- **Pending target-machine gates:** Windows restart/persistence walkthrough,
  WebView2 speech-recognition availability check, interactive microphone/TTS
  review, and measured incremental RAM/CPU. See the
  [Phase 5 report](./phase-5-report.md); no performance numbers are claimed until
  they run.
- Local model options, if ever shipped, are clearly labelled as heavy for 8 GB
  and are never enabled by default.

### Phase 6 — Hardening and release (implemented in `v0.8.0`; Windows CI passes, target validation pending)

- Tray menu, window position/size memory, optional autostart, and optional
  start-hidden launch.
- Crash-safe local persistence with a previous-good backup slot and verified
  clear-data reporting.
- Packaging scripts for an NSIS installer, portable zip, release notes, and
  SHA-256 checksums, plus a verification script.
- Code-side privacy, originality, and accessibility review; the final
  target-machine review and performance measurement remain pending.
- Hardening model suite: 13/13 checks (`npm run test:hardening`); existing
  Phase 2–5 suites and the production build pass.
- Windows CI passes (`2026-12-08`): model tests, frontend build, `cargo check`,
  release build, NSIS installer/portable zip generation, and checksum
  verification of all four artifacts.
- Windows installer smoke test passes on `windows-latest`: silent NSIS install,
  launch, window controls, silent uninstall, and portable zip launch.
- Windows runtime CI passes on `windows-latest`: launch, minimize/restore,
  maximize/restore, hide-to-tray, window-state save/restore across restart,
  maximized restore, hidden launch, Run-entry/start-hidden toggles, and
  visible/hidden idle samples (75.6/75.8 MB private working set at
  0.10%/0.07% of all cores; CI numbers, not target measurements).
- `v0.8.0` is tagged and published as a pre-release with the CI-built
  executable, NSIS installer, portable zip, release notes, and `checksums.txt`.
  The tag and assets are promoted to a final release only after the target
  gates pass.
- Post-`v0.8.0` data-safety hardening on `main` (unreleased): schema envelopes
  with legacy migration, one-file JSON export/import with full-file validation
  and rollback, and a visible hotkey-fallback notice. 30/30 backup checks and
  20/20 hardening checks pass; production build passes.
- **Pending target-machine gates:** window-state restart at 150% DPI and across
  multi-monitor changes, autostart sign-out/sign-in check, hidden-launch flash
  check on the target hardware, interactive installer/SmartScreen check,
  clear-data verification, CSP DevTools check, keyboard/accessibility review,
  and measured RAM/CPU. See the [Phase 6 report](./phase-6-report.md); no
  performance numbers or target-build artifact hashes are claimed until they
  run.
