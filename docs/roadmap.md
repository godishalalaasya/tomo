# Tomo Roadmap

Tomo is a private, local-first Windows study companion: an original boar-masked
warrior who hypes up deliberate practice without guilt, streaks, surveillance,
or nagging.

Phase 0 stays frozen as the desktop-shell spike. This roadmap covers Phase 1
onward.

## Product rules

- **Original character and art.** Tomo is an original boar-masked warrior
  inspired by Taisho-era demon-hunter fantasy. No official third-party artwork,
  logos, sprites, voice lines, or voice clones are used or downloaded.
- **Explicit progress only.** Ranks, looks, and topic progress change only when
  the user explicitly records an update. Passive activity awareness never awards
  progress.
- **No shame, no nagging.** Tomo is loud, boastful, competitive, and warm. He
  mocks the size of the mountain, never the user. Missed goals are not mentioned
  unless the user asks.
- **Local-first by default.** The app has no account and makes no network calls
  unless the user explicitly opts into a cloud voice provider. The GitHub
  repository is public, so it must contain no secrets, personal data, or
  third-party assets.
- **Quiet hours and notification budget are product requirements**, not polish.
- **The user owns the study path.** Subjects, topics, milestones, statuses, and
  order change only through explicit user actions. AI may propose path changes,
  but every change needs per-item approval and AI can never overwrite the path.
- **Sessions start only by user action.** Auto-starting the next Pomodoro phase
  is an optional setting, never a surprise. A session is logged only after the
  user confirms it.
- **The character is replaceable.** Views render through `AnimationAdapter`, so
  an original sprite sheet or Rive asset can replace the Phase 1 SVG renderer.

## Theme and character direction

### Palette

| Token | Value | Use |
|---|---|---|
| Deep indigo | `#080b12` | App background |
| Indigo panel | `#101725` | Panels and cards |
| Teal | `#4ec9b0` | Eyes, live state, success |
| Ember orange | `#f07a3e` | Primary action, energy, rank accents |
| Cream | `#f2e8d5` | Primary text |
| Muted gold | `#d8b26a` | Taisho-era ornament, secondary accent |

The look is darker and bolder than the Phase 0 sprout: deep indigo surfaces,
teal eyes, ember highlights, serif display type, a restrained woven pattern,
and one clear action per view. It should feel like a quiet training room, not
a wall of KPI cards.

### Character

- Original small boar-masked warrior: fluffy grey boar head with a thick neck
  ruff, broad pink snout, ivory tusks, large blue-green eyes, and an indigo haori.
- Six moods: `idle`, `happy`, `sleepy`, `thinking`, `encouraging`, `celebrating`.
- Growth unlocks new original looks and ranks as topics are completed.
- Moods are part of the renderer contract, not hard-coded into views.

## Phases

| Phase | Name | Status |
|---|---|---|
| 0 | Desktop shell spike | Complete, frozen |
| 1 | Character shell, app foundation, and summon control | Complete (`v0.3.0`) |
| 2 | Stunts and personality | Implemented (`v0.4.0`); target validation pending |
| 3 | Editable study path, ranks, and growth | Implemented (`v0.5.0`); target validation pending |
| 4 | Activity awareness, scheduled appearances, and custom Pomodoro | Implemented (`v0.6.0`); target validation pending |
| 5 | Voice | Implemented (`v0.7.0`); target validation pending |
| 6 | Hardening and release | Implemented (`v0.8.0`); Windows CI passes, target validation pending |

The numbering is a sequence, not a calendar. Stunts follow the character shell,
and Voice follows activity awareness, as required.

### Phase 0 — Desktop shell spike (complete, frozen)

Validated the riskiest Windows behavior: frameless transparent window,
click-through region, drag, idle animation pause, and measured RAM/CPU on the
target machine. See [phase-0-report.md](./phase-0-report.md). Do not rewrite
Phase 0 history.

### Phase 1 — Character shell, app foundation, and summon control (complete)

Deliver a proper resizable Windows app rather than a floating popup. Phase 1
shipped in two builds: the app foundation in `v0.2.0` and summon control in
`v0.3.0`.

**App foundation (in v0.2.0)**

- 1180×760 logical window (DPI-aware, clamped to the monitor work area on small
  displays) with a custom titlebar, minimum 980×640, not always-on-top, no
  transparency.
- Today, Focus room, Study path, Study log, Progress, and Settings views.
- Local tasks, focus sessions, preferences, and daily goal with local
  persistence and a clear-data action.
- Original boar-masked warrior with the six-mood contract.
- `AnimationAdapter` boundary and documented sprite/Rive swap path.
- Deep indigo / teal / ember palette, Taisho-era serif display type, restrained
  ornament.
- Loud, boastful, warm copy; no guilt or streak language.
- Reduced-motion support and periodic idle animation instead of continuous
  compositor work.
- Released as `v0.2.0`; the release build measured 166.8 MB private working set
  and 0.81% of all cores visible idle. See
  [phase-1-report.md](./phase-1-report.md).

**Summon control (in v0.3.0)**

- Configurable summon hotkey with a short entrance animation.
- Tray icon click shows the app; compact mode wakes on click.
- Three visibility modes in Settings:
  - **Always visible** — normal app window behavior.
  - **Only when I call him** — Tomo never appears on his own; only the hotkey,
    tray click, or an explicit in-app action can show him.
  - **Hidden until a timer/reminder** — stays out of the way until a timer or a
    scheduled appearance fires.
- In "Only when I call him" mode, Tomo never self-appears for stunts, idle
  prompts, or scheduled appearances.
- Scheduled appearances themselves are created and edited in Phase 4, and must
  respect the visibility mode, quiet hours, notification budget, focus sessions,
  fullscreen apps, and DND.
- Hiding to tray does not recreate the WebView2 process, and idle animation
  suspends while hidden.
- Launch-mode persistence lives in the native shell
  (`%APPDATA%\com.tomo.study\visibility.txt`), so hidden modes do not flash a
  window while the webview boots.
- The original fluffy grey boar head, thick neck ruff, broad pink snout, upward
  ivory tusks, blue-green eyes, and woven haori remain the Phase 1 character
  direction. The design is original and does not copy any official character art.

**Exit criteria:** window controls and edge resizing work; tasks and sessions
persist across restarts; reduced motion disables idle movement; summon hotkey,
tray click, compact wake, and all three visibility modes work; "Only when I call
him" is proven never to self-show; release build runs on the target i3/8GB
machine; RAM/CPU measured and recorded. All criteria passed in the
[Phase 1 report](./phase-1-report.md): 33/33 end-to-end checks, 166.4 MB visible
private working set at 0.249% all cores, and 147.1 MB hidden at 0.226%.

### Phase 2 — Stunts and personality (implemented in `v0.4.0`, target validation pending)

Short, event-driven animations that make the companion feel alive without
turning the desktop into a circus.

**Shipped in `v0.4.0`**

- Five stunts from the approved set: **front flip**, **boar charge**,
  **victory pose**, **stretch/yawn**, and **drag tumble**. Shadow-boxing was
  left out to keep the set at five.
- Explicit triggers:
  - focus session completed → victory pose or front flip;
  - task completed → boar charge or victory pose;
  - long idle → stretch/yawn;
  - window drag released → tumble.
  - Rank-up reuses the same director and shipped with Phase 3.
- Frequency setting: **Off**, **Rare** (default), **Normal**, **Extra**, with
  per-trigger chances, cooldowns, and idle delays. A completed focus session
  always gets its moment; the one-at-a-time guard still applies.
- Automatic suppression during focus sessions, fullscreen apps, quiet hours,
  do-not-disturb, hidden/minimized windows, compact mode, reduced motion, a
  spent proactive budget, an active stunt, and the short cooldown.
- Quiet hours are persisted and default to **22:00–07:00**, including overnight
  ranges. DND is a manual settings toggle in this phase; OS-level DND detection
  belongs to the Phase 4 activity-awareness opt-in.
- Reduced motion disables flips, charges, and other large movements; small
  mood reactions remain and still respect the proactive budget.
- One stunt at a time, CSS/SVG only, one-shot animations, no looping particles,
  no input blocking (`pointer-events: none`), and no background polling.
- Proactive notification budget defaults to **three long-idle stunts per day**
  and is stored per local calendar day. Direct reactions to a finished task or
  session do not spend it. Missing goals are never mentioned.
- Settings includes frequency, budget, quiet hours, DND, and **Rehearse**
  buttons for deterministic previews. Previews ignore frequency, quiet hours,
  and DND, but still respect hidden/compact state and reduced motion.
- Fullscreen suppression uses a native Win32 foreground-window check on
  Windows and returns false elsewhere.

**Exit criteria:** all suppression rules tested; frequency and reduced-motion
settings persist; stunts add no idle CPU; peak animation cost measured.

Status: the 27-check policy matrix, TypeScript production build, and
Windows-target Rust compile pass. The final Windows restart/persistence check,
interactive suppression walkthrough, and peak CPU/memory measurement still need
to run on the target i3-1005G1 / 8 GB machine before the phase is marked
complete. No Phase 2 performance numbers are claimed yet.

### Phase 3 — Editable study path, ranks, and growth (implemented in `v0.5.0`, target validation pending)

The study path is the user's source of truth. Progress is a record of explicit
user updates, not inferred activity.

**Shipped in `v0.5.0`**

- Subjects contain topics, and topics contain milestones. The path view supports
  create, rename, reorder, split, and delete at every level.
- Split inserts the new pieces in place. Subject splits divide existing topics
  across the new subjects in order without duplicating them. Topic splits keep
  the original note, due date, status, and milestone history; milestone splits
  keep the original note, due date, status, and completion timestamp.
- Optional notes and due dates per topic persist. Invalid or impossible due
  dates are dropped during normalization.
- Status changes only through explicit buttons. No timer, task completion, or
  awareness signal marks a topic or milestone done.
- A bounded 30-snapshot undo journal covers edits, status changes, splits,
  deletes, and accepted suggestions. Clear-data resets path, ranks, and looks.
- Six original ranks and five original looks derive only from completed topics
  (3 points) and milestones (1 point). Ranks never decay from inactivity.
- Rank-up celebrations reuse the stunt director, quiet hours, DND, focus,
  fullscreen, hidden/compact, reduced-motion, and one-at-a-time rules.
- The suggestion inbox is inert. Local proposal drafts need per-change Approve
  or Reject, never overwrite the path automatically, and every accepted change is
  undoable. No AI service or network call is used in this build; the same inbox
  is ready for a future opt-in provider.
- Today's domain list reads the current path, task subject choices come from
  path subjects, and Progress shows the current rank and path completion.
- Pure path tests: 17/17 checks (`npm run test:path`), plus 28/28 stunt-policy
  checks (`npm run test:stunts`). TypeScript production build passes.

**Exit criteria:** all path edit actions (create/rename/reorder/split/delete)
are tested and persist; status changes only from explicit user actions; AI
suggestions cannot mutate the path without per-change approval; derived plans
and summaries read the current path; notes and due dates persist; no code path
awards progress from activity awareness or passive completion; ranks and unlocks
persist; clear-data resets them; copy review passes the no-shame checklist.

Status: code, model tests, and production build pass. The Windows restart and
persistence walkthrough, the interactive edit/undo review, and the memory
measurement still need to run on the target i3-1005G1 / 8 GB machine before the
phase is marked complete. No Phase 3 performance numbers are claimed yet.

### Phase 4 — Activity awareness, scheduled appearances, and custom Pomodoro (implemented in `v0.6.0`, target validation pending)

#### Activity awareness (opt-in)

Context for when Tomo should stay quiet, not a surveillance feature.

**Shipped in `v0.6.0`**

- Off by default. The Settings opt-in explains exactly which three signals are
  read: foreground fullscreen state, Windows notification/DND state, and system
  idle seconds.
- A native Tauri command (`activity_snapshot`) queries only those signals. It
  does not read keystrokes, screen pixels, window titles, browsing history, or
  document content.
- While Tomo is visible and the opt-in is on, the WebView polls every 20 seconds.
  There is no polling while the window is hidden or the opt-in is off, and
  scheduled appearances take a one-shot reading when they fire.
- Focus sessions, quiet hours, manual DND, OS DND/Focus Assist, fullscreen apps,
  and system idle all suppress proactive behavior. Awareness never awards
  progress.
- Turning the opt-in off clears the snapshot immediately and restores the
  Phase 2 behavior.

#### Scheduled appearances

**Shipped in `v0.6.0`**

- Create, edit, enable, disable, and delete appearances with a time, weekday
  selection, a short name, and one action: show Tomo, show a prompt, or offer a
  saved Pomodoro preset.
- Schedules never start a session. Offering a preset only selects it; the user
  still starts the clock.
- A single wake timer is armed for the next occurrence. Missed occurrences older
  than two minutes are dropped, and the last handled occurrence key prevents
  duplicate alerts after a reload. There is no replay pile-up.
- Suppression order: focus session, compact mode, manual DND, quiet hours, shared
  proactive budget, foreground fullscreen, fresh awareness snapshot. A suppressed
  appearance is marked handled, not deferred.
- In "Only when I call him" mode, the appearance becomes a quiet in-app note and
  never self-shows the character. In the other visibility modes, a hidden window
  is summoned only when every suppression check passes.
- Long-idle stunts and scheduled appearances share the same daily proactive
  budget.

#### Custom Pomodoro

**Shipped in `v0.6.0`**

- Editable focus length, short break, long break, and rounds before a long break.
- Classic 25/5 is a fixed fallback preset. Users can save up to 12 presets in
  total, including classic, rename and delete their own copies, and switch
  presets from Settings or the Focus room.
- Wall-clock timing uses an epoch deadline, so a throttled background tick cannot
  shorten or stretch a phase. The 1 Hz ticker runs only while a phase is active.
- Pause, +5 minutes, skip, and end early are always available and carry no
  penalty or guilt copy.
- Auto-start of the next phase is an explicit setting and defaults to off.
- A focus session is proposed for logging only after the user confirms it. The
  confirmation can link the session to a current path topic; canceling logs
  nothing.
- Break bubbles and a locally generated two-note chime are separate opt-ins.
  Both respect manual DND, quiet hours, OS DND, and reduced motion.

**Exit criteria:** awareness is off by default and disabling removes all effects;
scheduled appearances can be created/edited/deleted and obey visibility mode,
quiet hours, DND, focus, fullscreen, and notification budget; custom presets
persist; pause/extend/skip/end-early have no penalty; auto-start is opt-in;
sessions link to path topics and are logged only after confirmation; break
sound/bubble is optional; no session ever starts without a user action; no
network calls unless a cloud provider is explicitly enabled.

Status: 14/14 schedule checks and 9/9 Pomodoro checks pass alongside the existing
28/28 stunt and 17/17 path matrices. TypeScript production build and Windows
`cargo check` pass. Browser smoke checks covered preset creation, schedule
firing, awareness fallback, session completion/confirmation, and topic linking.
The Windows restart/persistence walkthrough, interactive DND/fullscreen check,
and memory/CPU measurement still need to run on the target i3-1005G1 / 8 GB
machine before the phase is marked complete. No Phase 4 performance numbers are
claimed yet. See the [Phase 4 report](./phase-4-report.md).

### Phase 5 — Voice (implemented in `v0.7.0`, target validation pending)

Push-to-talk only. Tomo never listens in the background.

**Shipped in `v0.7.0`**

- Voice input is **off by default** and cannot be enabled without accepting a
  dedicated microphone notice. Stored “enabled” data without consent normalizes
  back to off.
- Push-to-talk through the visible on-screen control, the in-app shortcut, and a
  native global shortcut (`Alt+Shift+Space` by default). The native layer only
  forwards press/release events; the WebView owns capture.
- The floating **Listening…** pill is visible for the entire capture window and
  shows live interim words. Releasing, hiding the window, entering compact mode,
  backgrounding the app, disabling voice, or clearing data aborts capture.
- No audio is recorded, buffered to disk, or stored. The app receives recognized
  text only.
- Transcript retention is a separate explicit opt-in, off by default, capped at
  20 local transcript-and-reply pairs, and cleared when turned off or when local
  data is cleared.
- Text-to-speech replies use the voices installed in Windows through the
  WebView speech-synthesis engine. Settings includes spoken-reply and mute
  toggles, a voice picker, a 0.60–1.60× speed control, and a test line. Mute stops
  current speech; manual DND suppresses replies. Only local synthesis voices are
  offered; if the engine exposes only remote voices, spoken audio is skipped
  rather than uploading reply text. Hiding the window or entering compact mode
  stops current speech.
- Local command parsing for start, pause, resume, skip, end, status, navigation,
  adding a task, and help. Unknown speech triggers nothing, and voice commands
  cannot log sessions or change path status on their own.
- `SttProvider` and `TtsProvider` interfaces. The Windows provider is the only
  available implementation; the cloud slot is inert with no endpoint or key.
- The consent notice discloses that the Windows/WebView recognizer may use
  Microsoft's online speech service on some systems. Tomo bundles no cloud voice
  provider.
- No real voice is cloned; only installed synthetic Windows voices are used.
- Voice model tests: 13/13 checks (`npm run test:voice`), alongside the existing
  28/28 stunt, 17/17 path, 14/14 schedule, and 9/9 Pomodoro suites. TypeScript
  production build passes.

**Exit criteria:** microphone never opens without push-to-talk; indicator and
mute work; provider swap does not change UI; privacy notice shown before the
first cloud request; no audio files left behind; RAM impact recorded.

Status: code and model tests pass. The Windows restart walkthrough, WebView2
speech-recognition check, interactive microphone/TTS review, and RAM/CPU
measurement still need to run on the target i3-1005G1 / 8 GB machine before the
phase is marked complete. No Phase 5 performance numbers are claimed yet. See
the [Phase 5 report](./phase-5-report.md).

### Phase 6 — Hardening and release (implemented in `v0.8.0`; pre-release published, target validation pending)

**Shipped in `v0.8.0`**

- Tray menu retained: **Show Tomo / Compact mode / Hide to tray / Quit Tomo**.
  Hide and quit save the current window bounds first.
- Window position and size memory in `window-state.json`: DPI-aware restore,
  work-area clamping, multi-monitor fallback, saved maximized state applied
  after show, compact-aware normal bounds, 500 ms throttled writes, and an
  atomic temp-file rename.
- Optional **Start with Windows** setting, off by default. It writes one
  `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` value and repairs the path
  on launch if the portable executable moved. No scheduled task, service, or
  background watcher.
- Optional **Start hidden in the tray** setting, off by default, stored in
  `start-hidden.txt`. A `--hidden` launch flag supports shortcuts and tests
  without changing the saved preference. No visible flash on hidden startup.
- Crash-safe local persistence: every app value keeps a previous-good `.bak`
  slot; reads fall back from a corrupt primary to the backup and then to a
  normalized default. Writes never replace a good backup with corrupt data.
- Verified **Clear local data**: removes every `tomo.` key including backups,
  re-counts what remains, and reports the removed count or a warning. It also
  resets startup preferences, the Windows Run entry, visibility, and global
  shortcuts.
- Strict production CSP with no remote origins, plus a development policy limited
  to the local Vite origin. No telemetry or network calls were added.
- Accessibility pass: visible `:focus-visible` rings on every interactive
  control, including custom switches/radios, text areas, links, and selects.
- `npm run package:release` builds the NSIS installer, raw executable, portable
  zip, release notes, and SHA-256 `checksums.txt`;
  `npm run verify:release` re-hashes every artifact and fails on a mismatch.
- `npm run test:hardening` — 13/13 checks for startup settings, backup recovery,
  verified clearing, and storage failures. Existing Phase 2–5 suites still pass.
- Code-side privacy, originality, and accessibility review recorded in the
  [Phase 6 report](./phase-6-report.md); the final target-machine review remains
  pending. No official third-party asset, voice clone, account, telemetry, or
  undeclared network path was added.

**Windows CI:** the [Windows release validation run
48009082779](https://github.com/godishalalaasya/tomo/actions/runs/48009082779) on
2026-12-08 passed the model tests and frontend build, `cargo check`, the release
build, NSIS installer/portable zip generation, and checksum verification for all
four artifacts. Its smoke test also silently installed, launched, and
uninstalled the NSIS package and launched the extracted portable build; both
passed the titlebar window checks.

A second [Windows runtime validation run
48009082696](https://github.com/godishalalaasya/tomo/actions/runs/48009082696)
passed on the same day: it launched the release executable, exercised
minimize/restore, maximize/restore, and hide-to-tray with retried state
assertions, saved and restored window bounds across restart, restored a
maximized window, kept a `--hidden` launch invisible, and added/removed the Run
entry and start-hidden flag. It sampled 75.6 MB visible / 75.8 MB hidden private
working set at 0.10% / 0.07% of all cores. These are CI numbers, not target
measurements.

The CI-built executable, installer, portable zip, notes, and checksums are
published as the [`v0.8.0` pre-release](https://github.com/godishalalaasya/tomo/releases/tag/v0.8.0).
`v0.4.0`–`v0.7.0` are also tagged and published as pre-releases, each with its
CI-built Windows executable, installer, portable zip, release notes, and
checksums. All of these assets are unsigned, and target-machine validation
remains pending. Promotion to a final `v0.8.0` release follows the target gates
below.

**Pending target-machine gates (target-only):** window-state restart at
150% DPI/multi-monitor, autostart sign-out/sign-in check, hidden-launch flash
check on the target hardware, clear-data verification on Windows, interactive
installer/SmartScreen check, CSP DevTools check, keyboard/accessibility review,
target RAM/CPU, and the final target-build artifact hashes. See the
[Phase 6 report](./phase-6-report.md); no target performance numbers or
target-build hashes are claimed until they run.

### Post-Phase 6 data-safety hardening (on `main`, unreleased)

- Every app value now lives in its own JSON file under
  `<app data>/storage/`, written from Rust through a temporary file, flush, and
  atomic rename. Each value keeps a previous-good `.json.bak` slot, and Rust
  refuses to overwrite a value from a newer schema.
- Every value uses a schema envelope (`tomoSchema: 1`). Legacy unwrapped values
  migrate on read, so upgrading never drops existing data. On the first launch
  after this change, legacy WebView local-storage values are copied into the
  file store once; a marker and a retry-safe merge prevent duplicates and
  overwrites if migration is interrupted.
- Settings can export all local data to one JSON file and import it back. Import
  validates every entry before writing, rejects unknown keys and newer schemas,
  then sends one native transaction that snapshots the affected primary/backup
  slots, restores them if any write fails, and reloads Tomo after success.
- A summon-hotkey conflict now falls back to the default and leaves a
  persistent notice in Settings instead of a transient error.
- Data-backup model suite: 30/30 checks (`npm run test:backup`), file-storage
  migration and facade checks: 13/13 (`npm run test:file-storage`), 8/8 Rust
  storage tests for atomic writes, backup rotation, schema protection, import,
  and clear, plus a Windows packaged-app check for file-store creation, the
  migration marker, restart persistence, and corrupt-primary recovery. These
  sit alongside 20/20 hardening checks (`npm run test:hardening`) and the
  existing Phase 2–5 suites. TypeScript production build passes.
- No background work, polling, or network calls were added. Export and import
  are user-initiated; backups are plain local files and no data leaves the
  machine.
- This work is on `main` but not in the published `v0.8.0` assets; it will ship
  with the next tag. Interactive download/file-picker behavior still needs the
  target-machine walkthrough.

## RAM / CPU impact on the target machine (i3-1005G1, 8 GB)

Phase 0 baseline: ~121 MB private working set and ~6.97% of all cores while
visible with periodic animation, dropping to ~0.06% when paused. WebView2
dominates the memory floor.

Phase 1 `v0.2.0` release: **166.8 MB private working set** over 60 seconds
(169.8 MB over 30 seconds), **0.81% of all cores** visible idle (0.56–1.85%
across samples), and **0.18%** with reduced motion, across the seven-process
tree. WebView2 accounts for about 162 MB.

Phase 1 `v0.3.0` release, final summon build: **166.4 MB** private working set
and **0.249%** of all cores visible idle; **147.1 MB** and **0.226%** when
hidden to the tray. The hidden ≤0.5% gate and the ≤200 MB memory budget both
pass, and the WebView2 browser PID does not change across hide/show.

Phase 2 `v0.4.0` is implemented but not yet measured on the target machine.
The expected impact below remains a budget, not a result; the Phase 2 report
lists the exact runtime and peak-animation checks still required.

Phase 3 `v0.5.0` adds only local path JSON, a bounded 30-snapshot undo journal,
and pure computation for ranks and looks. No background jobs, timers, polling,
or network calls were added. The expected impact is under 2 MB private working
set; the target measurement and persistence walkthrough remain pending in the
[Phase 3 report](./phase-3-report.md).

Phase 4 `v0.6.0` adds a 1 Hz timer only while a Pomodoro phase is active, one
wake timer for schedules, and a 20-second native snapshot only while the
activity-awareness opt-in is on and the window is visible. Presets and schedules
are small local JSON arrays. The expected impact is under 2 MB private working
set; the target measurement, restart persistence, and live Windows DND/fullscreen
walkthrough remain pending in the [Phase 4 report](./phase-4-report.md).

Phase 5 `v0.7.0` adds one extra global shortcut registration only while voice
input is enabled, push-to-talk capture only while held, and speech synthesis only
for direct replies. Voice is off by default, so idle cost should be effectively
zero. The Windows speech stack owns active recognition/TTS cost. The target
measurement, WebView2 speech check, and microphone lifecycle walkthrough remain
pending in the [Phase 5 report](./phase-5-report.md).

Phase 6 `v0.8.0` adds no polling loop or background job. It reads one registry
value and three small local files at startup, saves window bounds on move/resize/
hide/quit with a 500 ms throttle, and keeps one previous-good backup slot per
local JSON value. The post-release file store adds one startup read of a few
small JSON files and debounced atomic writes; the expected idle cost is
effectively zero. The target measurement and the autostart/hidden-launch checks
remain pending in the [Phase 6 report](./phase-6-report.md).

| Area | Expected impact | Guardrail |
|---|---|---|
| Phase 1 app shell UI | Measured 166.4 MB private working set in `v0.3.0`; WebView2 dominates | Budget ≤200 MB private working set; measure release build |
| Summon hotkey, tray icon, show/hide | Measured 147.1 MB hidden at 0.226% all cores; global hotkey is OS-driven; no WebView2 recreation | Event-driven only; no polling; never recreate WebView2 on show/hide; measure hidden and visible states |
| Compact mode / entrance animation | +0–2 MB; short CPU burst on summon | One short animation; no loop; disabled under reduced motion |
| Scheduled appearances | <1 MB expected; one wake timer for the next occurrence | Timer-driven, no per-second polling; suppress in focus/fullscreen/quiet/DND; drop occurrences older than two minutes; no replay pile-up |
| Custom Pomodoro presets | <1 MB; timer work only while a phase is active | 1 Hz interval only during a session; no idle timer; no audio loop |
| Editable study path, notes, and growth | <2 MB expected; local JSON plus a bounded undo journal | Phase 3 target measurement pending; no background jobs; undo capped at 30 snapshots |
| AI path suggestions (future, opt-in) | Negligible local memory for cloud API; a local model is 1–4 GB+ and unsuitable as a default on 8 GB | Cloud only on explicit request with a clear data-sent notice; suggestions are pending proposals, never auto-applied; no local model by default |
| Idle animation | Near-zero when paused; periodic transitions while visible | No continuous keyframe loops; ≤2% all-core CPU visible idle |
| Stunts (CSS/SVG) | +0–2 MB expected; Phase 2 target measurement pending | One at a time, ≤2 s, disabled when hidden/fullscreen/focus/quiet/DND/reduced motion; no idle loop |
| Stunts (Rive, optional) | +10–25 MB runtime/textures, GPU work | Only after measuring; keep SVG fallback |
| Growth data | <1 MB | JSON or SQLite; no background jobs |
| Activity awareness | <5 MB expected | Off by default; 20 s polling only while visible and enabled; native snapshot reads only fullscreen, OS DND, and idle time |
| Windows built-in TTS/STT | Low app overhead; OS speech services own active work; no idle recognition | Push-to-talk only; no persistent audio; visible indicator; target measurement pending |
| Window state and startup settings | <1 MB expected; one file read at launch and throttled writes on move/resize | Event-driven only; 500 ms write throttle; no polling; measure startup and resize bursts |
| Cloud voice | Negligible local memory | Slot is inert in this build; explicit opt-in and data-sent notice required before any future provider |
| Local STT/TTS models | 200 MB–2 GB+, not appropriate for everyday 8 GB use | Stretch goal only; off by default; not shipped |

## Related documents

- [Definition of Done](./definition-of-done.md)
- [Phase 0 report](./phase-0-report.md)
- [Phase 1 report](./phase-1-report.md)
- [Phase 2 report](./phase-2-report.md)
- [Phase 3 report](./phase-3-report.md)
- [Phase 4 report](./phase-4-report.md)
- [Phase 5 report](./phase-5-report.md)
- [Phase 6 report](./phase-6-report.md)
- [Release notes v0.3.0](./release-notes-v0.3.0.md)
- [Release notes v0.4.0](./release-notes-v0.4.0.md)
- [Release notes v0.5.0](./release-notes-v0.5.0.md)
- [Release notes v0.6.0](./release-notes-v0.6.0.md)
- [Release notes v0.7.0](./release-notes-v0.7.0.md)
- [Release notes v0.8.0](./release-notes-v0.8.0.md)
- [Character animation adapter](../src/character/README.md)
