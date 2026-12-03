# Tomo Roadmap

Tomo is a private, local-first Windows study companion: an original boar-masked
warrior who hypes up deliberate practice without guilt, streaks, surveillance,
or nagging.

Phase 0 stays frozen as the desktop-shell spike. This roadmap covers Phase 1
onward.

## Product rules

- **Original character and art.** Tomo is an original boar-masked warrior
  inspired by Taisho-era demon-hunter fantasy. No official Demon Slayer artwork,
  logos, sprites, voice lines, or voice clones are used or downloaded.
- **Explicit progress only.** Ranks, looks, and topic progress change only when
  the user explicitly records an update. Passive activity awareness never awards
  progress.
- **No shame, no nagging.** Tomo is loud, boastful, competitive, and warm. He
  mocks the size of the mountain, never the user. Missed goals are not mentioned
  unless the user asks.
- **Private by default.** The GitHub repository stays private. The app is local
  first, has no account, and makes no network calls unless the user explicitly
  opts into a cloud voice provider.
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
| 4 | Activity awareness, scheduled appearances, and custom Pomodoro | Implemented (`v0.6.0`); native Windows core flow passes, target validation pending |
| 5 | Voice | Planned |
| 6 | Hardening and release | Planned |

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

The focus timer becomes a rhythm the user owns, and Tomo learns when to stay
quiet without turning presence into surveillance.

**Shipped in `v0.6.0`**

#### Activity awareness (opt-in)

- Off by default behind the Settings **Awareness** panel, which explains exactly
  what is read before the switch is enabled.
- The native `system_awareness` command exposes only seconds since the last
  keyboard/mouse input and whether Windows is in a quiet notification state
  (busy, presentation, fullscreen D3D, or quiet time). Non-Windows builds return
  the safe active state.
- No keystroke logging, screen capture, content reading, window titles, browsing
  history, or network use.
- No progress awards from awareness signals. It can only suppress automatic
  appearances and stunts.
- The poll interval is **8 seconds** and runs only while awareness is enabled.
  Disabling awareness stops the poll and removes OS quiet-mode and idle
  suppression immediately.
- System idle is **180 seconds**. Manual DND always wins over the OS signal.

#### Scheduled appearances

- The **Schedule** view creates, edits, enables, disables, and deletes
  appearances with a title, optional message, local time, day selection, and one
  action: show Tomo, show a prompt, or offer a Pomodoro preset.
- A schedule never starts a session, changes the path, or awards progress.
- Schedule behavior respects the Phase 1 visibility mode. In "Only when I call
  him" mode, scheduled appearances become one quiet queued note, not a
  self-appearing character.
- Suppression order: disabled and budget-exhausted schedules skip; call mode,
  compact mode, focus, fullscreen, quiet hours, DND, and system idle queue one
  quiet note; otherwise the action is delivered. A hidden window may be shown
  only outside call mode.
- One wake timer is set for the next occurrence, with no per-second schedule
  polling. A 15-minute catch-up window handles a recent missed appearance; older
  ones are dropped and marked fired, never replayed as a pile.
- The proactive budget is shared with long-idle stunts. Skipped appearances do
  not spend it.

#### Custom Pomodoro

- Editable focus length, short break, long break, and rounds before a long break.
  **Classic 25/5** ships as the default preset.
- Save, rename, edit, and delete presets. Deleting every preset restores the
  classic default.
- Pause, extend by five minutes, skip break, end early, and reset have no penalty
  and no guilt copy.
- Auto-start of the next phase is a setting and is **off by default**, so every
  phase otherwise begins with a click.
- A focus session can link to a current path topic. The session is logged only
  after the user confirms it; canceling the confirmation logs nothing. The log
  keeps a topic/subject snapshot.
- An optional gentle chime and break bubble are opt-in. Both respect quiet hours
  and DND; the bubble does not animate under reduced motion.
- The timer catches up from wall-clock time after hidden-window throttling, so a
  session keeps honest time in the tray and records its real finish time.
- In "Hidden until a timer" mode, a finished focus phase may surface the window
  for confirmation. Call mode never self-appears.

**Exit criteria:** awareness is off by default and disabling removes all effects;
scheduled appearances can be created/edited/deleted and obey visibility mode,
quiet hours, DND, focus, fullscreen, and notification budget; custom presets
persist; pause/extend/skip/end-early have no penalty; auto-start is opt-in;
sessions link to path topics and are logged only after confirmation; break
sound/bubble is optional; no session ever starts without a user action; no
network calls unless a cloud provider is explicitly enabled.

Status: all policy suites, the production build, the Windows-target Rust compile
check, and both cross-compiled and native Windows x64 builds pass. A native
Windows runner completed the core Phase 4 flow: window/tray controls, awareness
opt-in, preset save/select, schedule create/restart-persistence/edit/toggle/
delete, no-penalty focus controls, hidden-to-tray completion confirmation, and
explicit log/cancel, plus visible and hidden footprint sampling. The i3-1005G1 /
8 GB target-machine migration, OS quiet-mode, schedule-in-every-visibility-mode,
break-cue, and performance checks remain pending in the
[Phase 4 report](./phase-4-report.md). No Phase 4 target performance numbers are
claimed yet.

### Phase 5 — Voice

Push-to-talk only. Tomo never listens in the background.

- Push-to-talk hotkey, visible microphone indicator while capture is active.
- No audio stored by default. Transcript retention is a separate explicit
  choice.
- Text-to-speech replies with a mute toggle and voice/speed controls.
- Provider interfaces for swappable STT and TTS:
  - Windows built-in speech as the default.
  - Cloud voice only as explicit opt-in, with a clear notice that audio/text is
    sent to the provider.
  - Local models as a stretch goal, clearly marked as heavy on an 8 GB machine.
- No cloning of any real voice actor; only original or licensed synthetic
  voices.

**Exit criteria:** microphone never opens without push-to-talk; indicator and
mute work; provider swap does not change UI; privacy notice shown before the
first cloud request; no audio files left behind; RAM impact recorded.

### Phase 6 — Hardening and release

- Tray menu, window position and size memory, optional autostart, and optional
  start-hidden-to-tray behavior.
- Crash-safe local persistence and clear-data verification.
- Installer and portable release artifacts with checksums.
- Performance pass on the target machine and honest release notes.
- Final privacy, accessibility, and originality review.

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

Phase 4 `v0.6.0` adds one wake timeout for the next scheduled appearance, an
8-second native presence poll only while awareness is opted in, and a 1-second
Pomodoro interval only while a phase is running. The Pomodoro advances by real
elapsed seconds after hidden-window throttling. A native Windows CI runner
measured **76.8 MB** private working set at **0.04%** of all cores visible and
**80.7 MB** at **0.12%** hidden in
[run 47155514966](https://github.com/godishalalaasya/tomo/actions/runs/47155514966).
Those are **not** i3-1005G1 / 8 GB target measurements. Expected overhead on the
target remains under 2 MB private working set with no measurable idle CPU when
awareness is off and no timer is running. The target checks and measurement
remain pending.

| Area | Expected impact | Guardrail |
|---|---|---|
| Phase 1 app shell UI | Measured 166.4 MB private working set in `v0.3.0`; WebView2 dominates | Budget ≤200 MB private working set; measure release build |
| Summon hotkey, tray icon, show/hide | Measured 147.1 MB hidden at 0.226% all cores; global hotkey is OS-driven; no WebView2 recreation | Event-driven only; no polling; never recreate WebView2 on show/hide; measure hidden and visible states |
| Compact mode / entrance animation | +0–2 MB; short CPU burst on summon | One short animation; no loop; disabled under reduced motion |
| Scheduled appearances | <1 MB; one wake timer for the next occurrence | Timer-driven, no per-second polling; suppress in focus/fullscreen/quiet/DND; no replay pile-up |
| Custom Pomodoro presets | <1 MB; timer work only while a phase is active | 1 Hz interval only during a session; wall-clock catch-up after throttling; no idle timer; no audio loop |
| Editable study path, notes, and growth | <2 MB expected; local JSON plus a bounded undo journal | Phase 3 target measurement pending; no background jobs; undo capped at 30 snapshots |
| AI path suggestions (future, opt-in) | Negligible local memory for cloud API; a local model is 1–4 GB+ and unsuitable as a default on 8 GB | Cloud only on explicit request with a clear data-sent notice; suggestions are pending proposals, never auto-applied; no local model by default |
| Idle animation | Near-zero when paused; periodic transitions while visible | No continuous keyframe loops; ≤2% all-core CPU visible idle |
| Stunts (CSS/SVG) | +0–2 MB expected; Phase 2 target measurement pending | One at a time, ≤2 s, disabled when hidden/fullscreen/focus/quiet/DND/reduced motion; no idle loop |
| Stunts (Rive, optional) | +10–25 MB runtime/textures, GPU work | Only after measuring; keep SVG fallback |
| Growth data | <1 MB | JSON or SQLite; no background jobs |
| Activity awareness | <5 MB | Event-driven or ≥5 s polling; off by default |
| Windows built-in TTS/STT | Low app overhead; OS speech services | Push-to-talk only; no persistent audio |
| Cloud voice | Negligible local memory | Explicit opt-in; clear data-sent notice |
| Local STT/TTS models | 200 MB–2 GB+, not appropriate for everyday 8 GB use | Stretch goal only; off by default |

## Related documents

- [Definition of Done](./definition-of-done.md)
- [Phase 0 report](./phase-0-report.md)
- [Phase 1 report](./phase-1-report.md)
- [Phase 2 report](./phase-2-report.md)
- [Phase 3 report](./phase-3-report.md)
- [Phase 4 report](./phase-4-report.md)
- [Release notes v0.3.0](./release-notes-v0.3.0.md)
- [Release notes v0.4.0](./release-notes-v0.4.0.md)
- [Release notes v0.5.0](./release-notes-v0.5.0.md)
- [Release notes v0.6.0](./release-notes-v0.6.0.md)
- [Character animation adapter](../src/character/README.md)
