# Tomo

A private, local-first Windows study companion: an original boar-masked warrior who hypes up deliberate practice without guilt, streaks, surveillance, or nagging.

![status](https://img.shields.io/badge/version-v0.8.0-teal) ![platform](https://img.shields.io/badge/platform-Windows%2011-blue) ![stack](https://img.shields.io/badge/Tauri%20v2-React%2019-orange) ![privacy](https://img.shields.io/badge/telemetry-none-green)

> **Status:** All six build phases are implemented (`v0.8.0`), Windows CI passes, and [`v0.8.0` is published as a pre-release](https://github.com/godishalalaasya/tomo/releases/tag/v0.8.0) with the CI-built executable, NSIS installer, portable zip, and SHA-256 checksums.
> `main` also carries post-`v0.8.0` data-safety hardening: schema-versioned
> values stored in atomic local JSON files under the app data directory,
> one-file JSON export/import with validation and rollback, and a visible
> summon-hotkey fallback notice.
> **Not yet done:** the hands-on walkthrough on the target machine (Phases 2–6), target-built checksums, code signing, and promotion of the pre-release to a final release. See [Remaining tasks](#remaining-tasks).

---

## Download

The current build is **v0.8.0** (pre-release). Target-machine validation is still
pending, so no build is claimed as fully validated. Every asset below is built by
Windows CI, unsigned, and downloadable from the GitHub release.

| Asset | Download |
|---|---|
| Windows installer (NSIS) | [Tomo_0.8.0_x64-setup.exe](https://github.com/godishalalaasya/tomo/releases/download/v0.8.0/Tomo_0.8.0_x64-setup.exe) |
| Portable zip | [tomo-0.8.0-portable.zip](https://github.com/godishalalaasya/tomo/releases/download/v0.8.0/tomo-0.8.0-portable.zip) |
| Raw executable | [tomo.exe](https://github.com/godishalalaasya/tomo/releases/download/v0.8.0/tomo.exe) |
| SHA-256 checksums | [checksums.txt](https://github.com/godishalalaasya/tomo/releases/download/v0.8.0/checksums.txt) |
| Release notes | [release-notes-v0.8.0.md](https://github.com/godishalalaasya/tomo/releases/download/v0.8.0/release-notes-v0.8.0.md) |

Historical pre-releases also have CI-built Windows assets:
[v0.4.0](https://github.com/godishalalaasya/tomo/releases/tag/v0.4.0),
[v0.5.0](https://github.com/godishalalaasya/tomo/releases/tag/v0.5.0),
[v0.6.0](https://github.com/godishalalaasya/tomo/releases/tag/v0.6.0), and
[v0.7.0](https://github.com/godishalalaasya/tomo/releases/tag/v0.7.0). They are
unsigned, and target-machine validation remains pending for every phase.

---

## Table of contents

1. [Download](#download)
2. [Remaining tasks](#remaining-tasks)
3. [Features](#features)
4. [Summon control](#summon-control)
5. [Personality and design principles](#personality-and-design-principles)
6. [Getting started](#getting-started)
7. [Build and release](#build-and-release)
8. [Continuous integration](#continuous-integration)
9. [Performance](#performance)
10. [Privacy](#privacy)
11. [Roadmap and releases](#roadmap-and-releases)
12. [Project layout](#project-layout)

---

## Remaining tasks

Legend: ✅ done · ⬜ not started · 🟡 blocked on target machine · 🔧 planned improvement

### 1. Release blockers

- [ ] 🟡 Run the **target-machine walkthrough** on the i3-1005G1 / 8 GB / 150% DPI laptop for each phase report:
  - [ ] 🟡 Phase 2: restart, suppression matrix, persistence ([report](docs/phase-2-report.md))
  - [ ] 🟡 Phase 3: path edits, undo, ranks, looks ([report](docs/phase-3-report.md))
  - [ ] 🟡 Phase 4: schedules, Pomodoro, awareness ([report](docs/phase-4-report.md))
  - [ ] 🟡 Phase 5: microphone, WebView2 speech, TTS, transcripts ([report](docs/phase-5-report.md))
  - [ ] 🟡 Phase 6: window state, autostart, hidden launch, installer/portable, CSP ([report](docs/phase-6-report.md))
- [ ] 🟡 Measure **peak CPU/RAM during stunts** with `scripts/measure-stunt-peak.ps1` and record the numbers.
- [ ] 🟡 Measure **idle RAM/CPU of v0.8.0** on the target machine (only CI numbers exist so far).
- [ ] 🟡 Check **150% DPI and multi-monitor** behavior (window-state clamping, compact mode).
- [ ] 🟡 Interactive **installer and SmartScreen review**.
- [ ] 🟡 Interactive **accessibility pass** (keyboard-only, screen reader, contrast, focus order).
- [x] ✅ Create **Git tags** for `v0.4.0` through `v0.8.0` and publish the GitHub Releases. `v0.4.0`–`v0.8.0` are pre-releases because target-machine validation is still pending.
- [ ] 🟡 Publish **final target-built checksums** and promote `v0.8.0` to a final release after the target walkthrough. The pre-release currently ships CI-built hashes.

### 2. Distribution

- [ ] 🔧 **Code-sign** the installer and exe (the build is unsigned, so SmartScreen warns).
- [ ] 🔧 Add an **auto-update** path (`tauri-plugin-updater` with signed update manifests), or document manual updates.
- [ ] 🔧 State the **minimum supported Windows version** (Windows 10 with WebView2 likely works; verify or say Windows 11 only).

### 3. Data safety (local-first means you own backups)

- [x] ✅ **Export / Import** all local data as a single JSON file. Import
  validates the whole file before writing, rejects newer schemas and unknown
  keys, restores every touched slot if a write fails, and reloads Tomo. Live on
  `main`; the next tagged release will include it.
- [x] ✅ Add a **schema version** to every stored value and a migration step, so
  later releases cannot corrupt older data. Legacy unwrapped values migrate on
  read; this build refuses to overwrite values from a newer schema. Live on
  `main`; the next tagged release will include it.
- [x] ✅ Move storage from WebView local storage to **atomic JSON files in the
  app data directory**, written from Rust through a temporary file and rename.
  Each value keeps a previous-good `.bak` slot; legacy WebView values migrate
  once on first launch and the migration retries safely if it is interrupted.
  Live on `main`; the next tagged release will include it.
- [x] ✅ Show a visible message when the **hotkey conflict falls back to the default**, instead of failing silently. Settings keeps the notice visible until a working hotkey is chosen.

### 4. Quality and testing

- [ ] 🔧 Move the `scripts/test-*.mjs` files onto a test runner (**Vitest**) with coverage reporting.
- [ ] 🔧 Add **component tests** (React Testing Library) for the Timer, Study path editor, and Settings.
- [ ] 🔧 Add an **end-to-end smoke test** (`tauri-driver` / WebDriver) for launch, timer start, task add, and clear-data.
- [ ] 🔧 Add **ESLint + Prettier + `cargo clippy` + `cargo fmt --check`** to `npm run check` and CI.
- [ ] 🔧 Add **`npm audit` and `cargo audit`** plus Dependabot to CI.
- [ ] 🔧 Run CI on **pull requests** and add **npm/cargo caching** (currently only on pushes to `main` and manual runs).
- [ ] 🔧 Drive the **version number from one source** (`package.json` / `tauri.conf.json`) so the README, release folder, and notes do not drift.

### 5. Product and feature backlog

- [ ] ⬜ **AI path suggestions**: the inbox exists but no provider is called. Needs an explicit data-sent notice and per-change approval (already designed).
- [ ] ⬜ **Cloud voice provider**: the slot ships inert; decide whether to build it or remove it.
- [ ] ⬜ **Original sprite sheet or Rive art** through `AnimationAdapter` (measure Rive's 10–25 MB cost first).
- [ ] ⬜ **Local speech model** (stretch goal, not recommended on 8 GB).
- [ ] 🔧 Evaluate how reliable **WebView2 speech recognition** is across machines, and offer a typed-command fallback if it is flaky.
- [ ] 🔧 Optional **session/task export** (CSV) for the study log.
- [ ] 🔧 **Localization** groundwork (strings are currently inline).

### 6. Repository hygiene

- [ ] 🔧 Add a **`LICENSE`** file (or state "all rights reserved" explicitly).
- [ ] 🔧 Add a **`CHANGELOG.md`** and fold the seven `release-notes-*.md` files into it.
- [ ] 🔧 Trim this README: move the per-phase performance notes into `docs/performance.md` and the full privacy detail into `docs/privacy.md`.
- [x] 🔧 **Reworded the character's inspiration** for the public repository. The docs describe the original boar-masked design on its own terms and name no third-party franchise.
- [x] 🔧 **Repository visibility documented as public.** The privacy gates now require no secrets, personal data, or third-party assets in the repository.

---

## Features

### Study tools

| Area | What it does |
|---|---|
| **Today** | Daily overview, local tasks with subjects, completion, and deletion. |
| **Focus room** | Custom Pomodoro: classic 25/5 plus up to 11 editable presets (12 total), focus/break phases, wall-clock accuracy, pause, +5 min, skip, end early, optional auto-start. Sessions are never logged without confirmation. |
| **Study path** | Editable subjects, topics, and milestones: create, rename, reorder, split, delete; per-topic notes and due dates. Status changes only from explicit user actions. 30-snapshot undo. |
| **Study log** | Session history, with an optional link to a study path topic. |
| **Progress** | Daily focus goal, weekly rhythm chart, ranks and looks, streak-free language. |
| **Settings** | Summon, visibility, stunts, quiet hours, awareness, voice, startup, data. |

### Growth

- Six original ranks and five original looks, earned only from completed topics and milestones.
- No streak debt, no passive awards, no decay from a missed day.
- **Suggestion inbox:** local proposal drafts that need per-change **Approve** or **Reject**, never rewrite the path automatically, and are always undoable. No AI service is called in this build.

### Scheduling and awareness

- **Scheduled appearances:** time, weekdays, and a show / prompt / preset action. One wake timer, a two-minute grace window, no replay pile-up.
- **Activity awareness (opt-in):** foreground fullscreen, Windows DND/Focus Assist, and system idle, read every 20 seconds only while enabled and visible. No keys, screen capture, window titles, or content.
- Optional break bubble and a locally generated two-note chime, both suppressed by quiet hours, DND, and reduced motion.

### Voice (off by default)

- Push-to-talk only: hold the on-screen control or `Alt+Shift+Space`, release to send.
- Visible listening indicator; the microphone closes on release, hide, compact mode, backgrounding, disable, or clear-data.
- Explicit first-use consent explaining the Windows/WebView recognizer and its possible online speech path.
- Commands: start, pause, resume, skip, end, status, navigate, add task. Unknown speech never triggers an action, and voice cannot log a session or change path status.
- Spoken replies via installed Windows voices, with mute, voice, and speed controls.
- Transcript retention is a separate opt-in, capped at 20 local pairs.

### Stunts

Five short, event-driven, CSS/SVG-only animations: front flip, boar charge, victory pose, stretch/yawn, and drag tumble.

- One at a time, never blocks input, no idle loop.
- Frequency: Off / Rare / Normal / Extra (**Rare** by default).
- Suppressed during focus sessions, fullscreen, quiet hours (22:00–07:00 default), DND, hidden/minimized/compact windows, and reduced motion.
- Three-per-day proactive budget shared by long-idle stunts and scheduled appearances. Rank-ups follow the same rules.

### Hardening (Phase 6 and post-release data safety)

- Window position and size memory, clamped to the visible monitor work area.
- Opt-in **Start with Windows** (one `HKCU` Run entry) and **Start hidden in the tray** (`--hidden` also supported).
- Crash-safe local storage in atomic JSON files under the app data directory, with a previous-good backup slot per value and a verified **Clear local data**.
- Every stored app value carries a schema version; legacy values migrate on read and a newer schema is never overwritten.
- **Export data** writes tasks, sessions, the study path, ranks, looks, schedules, presets, voice preferences, and opted-in transcripts to one JSON file. **Import data** validates the entire file, rolls back on write failure, and reloads.
- A summon-hotkey conflict falls back to the default and leaves a visible notice in Settings.
- Strict content security policy with no remote origins. NSIS installer and portable zip with SHA-256 checksums.

---

## Summon control

| Method | Behavior |
|---|---|
| **Hotkey** | Default `Alt+Shift+T`; re-record in Settings. Conflicts fall back to the default. |
| **Tray icon** | Left-click to show; menu has **Show Tomo**, **Compact mode**, **Quit Tomo**. |
| **Compact mode** | A small character; click or press **Wake Tomo** to restore the full window. |
| **Close button** | Hides to the tray. Quit explicitly from the tray or Settings. |

**Visibility modes**

- **Always visible:** normal app window behavior.
- **Only when I call him:** stays in the tray; never self-appears.
- **Hidden until a timer/reminder:** appears only when a focus session finishes, or when called.

Showing, hiding, and compacting reuse the same WebView2 process tree, and idle animation suspends while hidden.

---

## Personality and design principles

Tomo is loud, boastful, competitive, and warm. He mocks the size of the mountain, never the user. He never mentions missed goals unless asked, never uses streak debt, and never nags.

**Character:** an original boar-masked warrior with a fluffy grey boar head, thick ruff, blue-green eyes, broad pink snout, ivory tusks, and a woven indigo haori. Six moods: `idle`, `happy`, `sleepy`, `thinking`, `encouraging`, `celebrating`. Views render him through [`AnimationAdapter`](src/character/AnimationAdapter.tsx) so a sprite sheet or Rive asset can replace the SVG without touching layout ([adapter notes](src/character/README.md)).

**Theme:** deep indigo surfaces, teal live states, ember-orange primary actions, cream text, restrained gold ornament, serif display type. A training room, not a KPI dashboard.

Governing documents: [roadmap](docs/roadmap.md) and [Definition of Done](docs/definition-of-done.md).

---

## Getting started

**Prerequisites (Windows)**

- Windows 11 with the WebView2 runtime
- Visual Studio 2022 Build Tools (C++ workload)
- Rust stable (`x86_64-pc-windows-msvc`)
- Node.js LTS

**Run in development**

```powershell
npm install
npm run tauri dev
```

**Run the local checks**

```powershell
npm run check
```

**Stack:** Tauri v2 (Rust + system WebView2) · React 19 + TypeScript + Vite · inline SVG art · atomic local JSON files in the app data directory with backup slots (no account, no cloud sync).

---

## Build and release

```powershell
# Raw executable -> src-tauri/target/release/tomo.exe
npm run tauri build -- --no-bundle

# Installer, portable zip, notes, checksums -> dist\release\v0.8.0\
npm run package:release
npm run verify:release
```

`verify:release` re-hashes every artifact and fails on a missing file or mismatch. The release is **unsigned**, so SmartScreen may warn on first run.

---

## Continuous integration

| Workflow | What it checks |
|---|---|
| [Windows release validation](.github/workflows/windows-release.yml) | Model tests including schema, backup, and file-migration checks, Rust storage tests, frontend build, `cargo check`, release build, packaging, `verify:release`, silent NSIS install/launch/uninstall, portable zip launch, titlebar and hide-to-tray checks. |
| [Windows runtime validation](.github/workflows/windows-validation.yml) | Runs model and Rust storage tests, then builds and launches the exe; checks file-store creation and the migration marker, restart persistence, corrupt-primary recovery from the backup slot, minimize/restore, maximize/restore, hide-to-tray, window-state persistence across restart, hidden-launch no-flash, autostart/start-hidden toggles, and idle footprint. |

Latest `v0.8.0` runs (2026-12-08) both passed: [release validation](https://github.com/godishalalaasya/tomo/actions/runs/48009082779), [runtime validation](https://github.com/godishalalaasya/tomo/actions/runs/48009082696). The runtime run also saved and restored window bounds across restart, restored a maximized window, kept a `--hidden` launch out of sight, and added/removed the Windows Run entry and start-hidden flag. Final CI idle samples: 75.6 MB visible / 75.8 MB hidden private working set at 0.10% / 0.07% of all cores. These are **CI numbers, not target-machine measurements**. The pre-release assets are these exact CI builds; their SHA-256 hashes are attached as `checksums.txt`.

CI does not replace the target walkthrough, 150% DPI / multi-monitor check, interactive installer review, accessibility review, or target RAM/CPU measurement.

---

## Performance

**Target machine:** Intel Core i3-1005G1 (2C/4T), 8 GB RAM, 150% scaling.

| Build | Visible idle | Hidden to tray |
|---|---|---|
| `v0.2.0` | 166.8 MB, 0.81% CPU | n/a |
| `v0.3.0` | 166.4 MB, 0.249% CPU | 147.1 MB, 0.226% CPU |
| `v0.4.0`–`v0.8.0` | **not yet measured** | **not yet measured** |

Budgets: hidden idle ≤ 0.5% CPU and ≤ 200 MB private working set, with no WebView2 recreation across hide/show. WebView2 is the memory floor.

**Rules for every phase**

- No continuous animation loops; idle animation is periodic and suspends while hidden.
- Hotkey and tray are event-driven; schedules use one wake timer.
- The Pomodoro ticks (1 Hz) only during an active phase.
- Awareness polls every 20 seconds, only while enabled and visible.
- Voice captures only while the control is held; no wake word.
- Rive is optional and only after measuring its cost.

Per-phase cost estimates are in each phase report under [`docs/`](docs/).

---

## Privacy

- Tasks, sessions, path data, presets, schedules, and preferences stay on this machine in atomic local JSON files under `%APPDATA%\com.tomo.study\storage`, each with a local previous-good backup. On first launch after the upgrade, older WebView values migrate into the app data folder. **Export data** writes them to one local JSON file; **Import data** validates the whole file before replacing anything and rolls back on failure. **Clear local data** removes both slots and re-counts what remains.
- Every stored app value carries a schema version and migrates forward on read. A newer schema is never overwritten by an older build.
- No account, telemetry, screen capture, or keystroke capture.
- The production CSP allows only local assets and Tauri IPC.
- Activity awareness is opt-in and reads only fullscreen state, Windows notification state, and idle seconds.
- Voice is off by default, with a visible indicator and first-use consent. No audio is recorded or stored. Windows/WebView speech recognition **may use Microsoft's online speech service** on some systems (the consent notice says so). Spoken replies are local.
- No network calls unless a cloud voice provider or AI suggestion is explicitly requested; neither is configured in this build.
- AI suggestions can never be applied without per-change approval.
- No official third-party assets and no voice cloning.

---

## Roadmap and releases

| Phase | Focus | Version | Status |
|---|---|---|---|
| 0 | Desktop shell spike | `v0.1.0-phase0` | Complete, frozen |
| 1 | Character shell, app foundation, summon control | `v0.2.0`, `v0.3.0` | Complete |
| 2 | Stunts and personality | `v0.4.0` | Implemented; pre-release published; target validation pending |
| 3 | Study path, ranks, growth | `v0.5.0` | Implemented; pre-release published; target validation pending |
| 4 | Awareness, schedules, custom Pomodoro | `v0.6.0` | Implemented; pre-release published; target validation pending |
| 5 | Voice | `v0.7.0` | Implemented; pre-release published; target validation pending |
| 6 | Hardening and release | `v0.8.0` | Implemented; CI passes; pre-release published; target validation pending |

Release notes: [v0.2.0](docs/release-notes-v0.2.0.md) · [v0.3.0](docs/release-notes-v0.3.0.md) · [v0.4.0](docs/release-notes-v0.4.0.md) · [v0.5.0](docs/release-notes-v0.5.0.md) · [v0.6.0](docs/release-notes-v0.6.0.md) · [v0.7.0](docs/release-notes-v0.7.0.md) · [v0.8.0](docs/release-notes-v0.8.0.md)

Published releases: [v0.1.0-phase0](https://github.com/godishalalaasya/tomo/releases/tag/v0.1.0-phase0), [v0.2.0](https://github.com/godishalalaasya/tomo/releases/tag/v0.2.0), and [v0.3.0](https://github.com/godishalalaasya/tomo/releases/tag/v0.3.0) are stable. [v0.4.0](https://github.com/godishalalaasya/tomo/releases/tag/v0.4.0), [v0.5.0](https://github.com/godishalalaasya/tomo/releases/tag/v0.5.0), [v0.6.0](https://github.com/godishalalaasya/tomo/releases/tag/v0.6.0), [v0.7.0](https://github.com/godishalalaasya/tomo/releases/tag/v0.7.0), and [v0.8.0](https://github.com/godishalalaasya/tomo/releases/tag/v0.8.0) are pre-releases. Each pre-release includes its CI-built Windows executable, NSIS installer, MSI where produced, portable zip, release notes, and SHA-256 `checksums.txt`. All of them are unsigned, and target-machine validation remains pending for every phase.

---

## Project layout

```text
src/
  character/    AnimationAdapter contract and docs
  components/   Character, titlebar, navigation, timer, tasks, stunts, icons
  lib/          Formatting, persistence, activity, schedules, idle, hotkey
  path/         Study-path model, ranks, looks, suggestion rules
  pomodoro/     Preset model and wall-clock Pomodoro hook
  schedule/     Schedule model and next-occurrence rules
  stunts/       Stunt catalogue, suppression policy, director
  voice/        Voice model, push-to-talk hook, TTS/STT providers
  views/        Today, Focus, Study path, Study log, Progress, Settings
src-tauri/      Rust/Tauri backend, window config, tray, hotkey, icons
docs/           Phase 0-6 reports, release notes, roadmap, definition of done
scripts/        Tests (test-*.mjs), measurement, validation, packaging, verification
```
