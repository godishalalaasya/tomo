# Phase 6 Report — Hardening and Release (`v0.8.0`)

**Status:** Phase 6 is **implemented** in `v0.8.0`. The hardening model tests,
existing Phase 2–5 suites, TypeScript build, and production Vite build pass. The
Windows `cargo check`, release build, installer/portable artifact generation,
checksum verification, silent install/uninstall, portable launch, basic window
controls, hide-to-tray, and idle footprint samples pass in GitHub Actions CI.
The target walkthrough and target RAM/CPU
measurement still need to run on the target i3-1005G1 / 8 GB machine. No Phase 6
target performance numbers or target-build artifact hashes are claimed yet.

## What shipped

### Window position and size memory

- Normal window bounds are saved to `window-state.json` in Tauri's app config
  folder (`%APPDATA%\com.tomo.study` on Windows). The file stores physical
  position plus logical width/height, the scale factor is applied on restore,
  and the maximized flag is kept separately.
- Restores are clamped to the work area of the monitor with the largest overlap
  with the saved rectangle. If no monitor overlaps, or the saved position is
  unusable after a display change, Tomo opens a centered default window
  (1180×760, reduced to fit a smaller work area). Width and height are also
  clamped to the work area.
- A saved maximized state is applied only after the window is actually shown.
  This prevents a hidden launch from flashing a full-screen window and keeps
  `--hidden` / start-hidden quiet.
- Compact mode stores the full-window bounds, not the compact form. Leaving
  compact mode restores those bounds and reapplies a pending maximized state.
- Writes happen on move, resize, hide, compact transitions, and quit. Move and
  resize saves are throttled to one every 500 ms. The file is written to a
  sibling temp file and renamed into place, so a crash cannot leave half-written
  JSON. Creation/restore events are ignored until setup finishes so they cannot
  overwrite the user's saved state.
- The tray menu remains **Show Tomo / Compact mode / Hide to tray / Quit Tomo**.
  Quit and hide save the current bounds first.

### Optional autostart

- Settings includes a **Start with Windows** toggle, off by default.
- Enabling it writes one value named `Tomo` under
  `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`, pointing at the current
  executable with a quoted path. Disabling it deletes the value.
- No scheduled task, service, startup folder script, or background watcher is
  created.
- On every launch, if the Run entry exists, Tomo rewrites it to the current
  executable path. A moved portable copy therefore repairs itself on the next
  manual launch.
- Registry access uses `windows-sys` (`Win32_System_Registry`) and stays behind
  `#[cfg(windows)]`. Non-Windows development builds report the feature as
  unavailable instead of pretending it works.

### Optional start hidden

- Settings includes a **Start hidden in the tray** toggle, off by default.
- The preference is one local `start-hidden.txt` flag (`1` / `0`) read before
  the window appears. It applies to the next launch, not the current window.
- A `--hidden` launch flag forces tray-only startup for shortcuts or tests
  without changing the saved preference. `--hidden` is consumed once by the
  first `apply_launch_visibility` call.
- The native setup path skips the early show when start-hidden, `--hidden`, or a
  hidden visibility mode is active. The webview's visibility call then confirms
  the hidden state, so there is no visible flash.
- The summon hotkey, tray click, and explicit in-app actions still wake the
  window normally.

### Crash-safe local persistence and verified clear

**Post-`v0.8.0` update on `main`:** every app value now lives in an atomic JSON
file under `<app data>/storage/` (primary plus `.json.bak`), written from Rust
through a temporary file, flush, and rename. Legacy WebView values copy into the
file store once on first launch. The schema and backup rules below still apply;
the WebView is no longer the source of truth. `npm run test:file-storage` covers
the migration planner and facade, and `cargo test` covers atomic writes, backup
rotation, schema refusal, import, and clear. The Windows runtime workflow also
runs `scripts/validate-storage.ps1` against the packaged exe: it checks that
the eight default app values reach `storage/` with the schema envelope, that the
migration marker exists, that data survives a restart with a `.json.bak` slot,
and that the app recovers from a deliberately corrupted primary by reading the
backup.

- Before that update, `src/lib/storage.ts` wrapped WebView local storage:
  - reads try the primary key, then `${key}.bak`, then a normalized default;
  - writes keep the previous valid value in `${key}.bak`;
  - a corrupt primary value never replaces a good backup;
  - remove operations clear both slots;
  - storage exceptions are contained and reported instead of crashing the app.
- `usePersistentState` and the voice-history cleanup both use the wrapper, so
  tasks, sessions, study path, ranks/looks, schedules, Pomodoro presets,
  settings, voice preferences, and retained transcripts all get the same
  recovery behavior.
- **Clear local data** removes every file slot beginning with `tomo.` (primary
  and `.json.bak`), plus any legacy WebView keys, then re-counts remaining
  slots. Settings reports the number removed and warns if anything remains. The
  native reset also resets the summon and push-to-talk shortcuts, visibility
  mode, `start-hidden.txt`, and the Windows Run entry.
- Clearing is verified by re-reading the storage file list, not by assuming every
  removal call worked. A storage implementation that silently ignores a removal
  is reported as remaining data.

### Security, privacy, and accessibility review

- Production CSP: `default-src 'self'; img-src 'self' data:; style-src 'self'
  'unsafe-inline'; script-src 'self'; connect-src ipc: http://ipc.localhost;
  object-src 'none'; base-uri 'self'`. Development adds only the local Vite
  origin and `'unsafe-eval'` for the dev server. No remote origin is permitted.
- No telemetry, account, analytics, or background network calls were added. The
  only possible online path remains the disclosed Windows/WebView speech
  recognizer, which is off by default and requires explicit microphone consent.
- The repository is public, so it must contain no secrets, personal data, or
  third-party assets. No official anime or game artwork, logo, sprite, voice
  line, or real-voice clone is included. Character art and looks remain original
  inline SVG.
- Autostart and start-hidden are both opt-in and local. Neither creates a
  service or hidden watcher.
- Every interactive control now gets a visible `:focus-visible` outline,
  including buttons, links, text areas, inputs, selects, toggles, segmented
  controls, and ARIA switch/radio elements. Existing keyboard navigation,
  reduced-motion behavior, contrast, and the 980×640 minimum layout are
  unchanged.

### Packaging and checksums

- `scripts/package-release.ps1` (`npm run package:release`):
  1. runs `npm run check`;
  2. runs the Tauri release build;
  3. copies `tomo.exe`, the NSIS installer, and the release notes into
     `dist\release\v0.8.0\`;
  4. creates `tomo-0.8.0-portable.zip`;
  5. writes `checksums.txt` with SHA-256 hashes for every artifact.
- `scripts/verify-release.ps1` (`npm run verify:release`) re-hashes every listed
  artifact and fails on a missing file or mismatch. It strips a UTF-8 BOM so the
  checksum file works with both Windows PowerShell 5.1 and PowerShell 7.
- `tauri.conf.json` now targets the NSIS installer. The raw executable remains
  the portable build.

## Automated checks

`npm run check` runs every pure suite and the production build:

- `npm run test:stunts` — 28/28 stunt-policy checks.
- `npm run test:path` — 17/17 study-path checks.
- `npm run test:schedule` — 14/14 schedule checks.
- `npm run test:pomodoro` — 9/9 Pomodoro checks.
- `npm run test:voice` — 13/13 voice checks.
- `npm run test:hardening` — 13/13 checks:
  - startup defaults are off;
  - unsafe autostart/start-hidden/visibility/hotkey values normalize safely;
  - explicit startup and visibility choices survive normalization;
  - numeric ranges clamp and impossible times fall back;
  - a valid primary value reads normally;
  - a corrupt primary recovers from the backup;
  - both slots failing returns the normalized default;
  - writes keep the previous good value as a backup;
  - a corrupt primary never replaces a good backup;
  - remove clears primary and backup slots;
  - clear-data removes only Tomo keys and leaves other keys alone;
  - clear-data reports remaining Tomo keys when removal is ignored;
  - unavailable or throwing storage never crashes the app.
- `tsc && vite build` — production TypeScript and Vite build.

The Rust changes add `serde_json`, the `Win32_System_Registry` feature, window
state persistence, launch preferences, and the autostart commands. The Windows
`cargo check`, release build, packaging, checksum verification, silent
install/uninstall, portable launch, window controls, window-state persistence,
autostart/start-hidden toggles, and idle footprint checks now pass in CI; the
target-machine runtime checklist remains below.

### Windows CI validation

The [Windows release validation run
48009082779](https://github.com/godishalalaasya/tomo/actions/runs/48009082779)
passed on `windows-latest` on 2026-12-08 for commit `e1e7d14`:

- `npm ci`, `npm run check` (all six model suites plus the TypeScript/Vite
  production build), and `cargo check` passed.
- `npm run package:release` produced `tomo.exe` (5,097,984 bytes),
  `Tomo_0.8.0_x64-setup.exe` (1,712,924 bytes), and
  `tomo-0.8.0-portable.zip` (2,141,285 bytes).
- `npm run verify:release` re-hashed and verified all four artifacts, including
  the release notes.
- The installer smoke test installed the NSIS package silently to
  `%LOCALAPPDATA%\Tomo`, launched it, passed minimize/restore,
  maximize/restore, and hide-to-tray, then uninstalled it and confirmed
  `tomo.exe` was removed.
- The portable zip was extracted and its executable passed the same window
  checks.
- The 6,017,674-byte artifact bundle is attached to the run for 14 days.

The run's executable, installer, portable zip, release notes, and
`checksums.txt` were published unchanged as the [`v0.8.0` pre-release](https://github.com/godishalalaasya/tomo/releases/tag/v0.8.0).
Those checksums verify the CI build, not a target build. The target-machine
checklist below still governs runtime behavior, interactive
installer/SmartScreen behavior, and performance.

### Windows runtime CI validation

The [Windows runtime validation run
48009082696](https://github.com/godishalalaasya/tomo/actions/runs/48009082696)
also passed on 2026-12-08 for commit `e1e7d14`:

- The release executable launched at 96 DPI with the window clamped to the
  runner's 1024×768 work area (1040×729 outer size).
- Minimize/restore, maximize/restore, and the titlebar hide-to-tray action
  passed with retried state assertions; the process stayed alive after hiding.
- The window icon was extracted at 32×32 and the app data folder was present.
- Window-state persistence passed. Moving the window to `20,20` with a 1000×700
  outer size saved `x=20 y=20 w=984 h=691`, and a restart restored the same
  bounds. Maximizing through the titlebar saved `maximized=True`, and the next
  launch restored maximized. A `--hidden` launch stayed invisible for all 60
  samples and did not maximize.
- The Settings startup switches created exactly one `Tomo` Run entry pointing at
  the built executable, wrote then cleared `start-hidden.txt`, and removed the
  Run entry when switched back off.
- Visible sample: 75.6 MB private working set at 0.10% of all cores. Hidden
  sample: 75.8 MB at 0.07%, over 30 seconds each.

These are `windows-latest` numbers, not the target i3/8 GB machine. They exercise
the window lifecycle, restart persistence, hidden launch, launch-preference
mechanics, and idle path, but not 150% DPI, multi-monitor, sign-out/sign-in
autostart, interactive installer/SmartScreen, CSP, keyboard, or
target-performance gates.

## Pending target-machine checklist

Run these on the target Windows machine before marking Phase 6 complete. CI now
covers the build/package path, silent install/uninstall, portable launch, the
window lifecycle, restart persistence, hidden launch, and launch-preference
mechanics; the steps below still need the target hardware, sign-out/sign-in,
display layouts, interactive SmartScreen review, and target measurements.

1. Install Rust stable and the Visual Studio C++ workload, run `cargo check` in
   `src-tauri`, then `npm run tauri build -- --no-bundle` and
   `npm run package:release`. Record the real warnings, if any.
2. Move and resize the window, restart, and confirm the same position and size
   return. Repeat at 150% scaling, after maximizing, after entering/leaving
   compact mode, and after unplugging or rearranging a second monitor.
3. Confirm on the target hardware that a hidden launch with a saved maximized
   state does not flash a full-screen window before staying in the tray.
4. Enable **Start with Windows**, sign out and back in, and confirm Tomo starts
   from the Run entry. Inspect `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`
   and confirm there is exactly one `Tomo` value and no scheduled task or
   service. Disable it and confirm the value is removed.
5. Move the portable executable, launch it manually, and confirm the Run entry
   is repaired to the new path.
6. Enable **Start hidden in the tray**, launch from the Run entry and from a
   normal shortcut, and confirm Tomo stays in the tray with no flash. Confirm
   the hotkey and tray click wake him. Repeat with `--hidden`.
7. Use **Clear local data** and confirm every `tomo.` key, every `.bak` slot,
   `start-hidden.txt`, the Run entry, and the global shortcuts are reset.
   Restart and confirm no old tasks, sessions, path, ranks, looks, schedules,
   presets, voice preferences, or transcripts return. Window geometry is not
   personal data and may keep the current bounds.
8. Build with the production CSP and confirm the app loads with no CSP
   violations in DevTools. Confirm `npm run tauri dev` still hot-reloads with the
   development policy. Check the network panel: there must be no remote request
   during normal local use.
9. Run `npm run verify:release` on the target build and record its checksums
   (CI already verified the CI build). Install the NSIS package interactively,
   launch it, uninstall it, and run the portable zip on a clean target profile.
   Record the SmartScreen behavior for the unsigned build. CI already exercises
   the silent install/uninstall and portable launch path on `windows-latest`.
10. Measure visible idle, hidden idle, startup with autostart, and a move/resize
    burst for the release process tree including WebView2 children. Compare with
    the ≤200 MB private working set and ≤2% visible / ≤0.5% hidden CPU gates.
11. Keyboard-only pass: tab through every view and Settings control, confirm the
    focus ring is always visible, confirm 150% scaling and the 980×640 minimum
    layout remain usable, and confirm reduced motion still disables large
    movement.
12. Final privacy/originality review against the
    [Definition of Done](./definition-of-done.md):
    no account, telemetry, analytics, or undeclared network calls; microphone
    consent copy matches the installed speech stack; no official third-party
    asset or voice clone; no secrets or personal data in the public repository.
13. Record the real results and target-build hashes in this report, update the
    roadmap/README status, and promote the published `v0.8.0` pre-release to a
    final release.

## Performance expectations

Phase 6 adds:

- no polling loop, timer, or background job;
- registry reads of the single Run value at startup, plus a rewrite only when
  autostart is enabled;
- one small `start-hidden.txt` read at startup;
- one small `visibility.txt` read at startup;
- one small `window-state.json` read at startup and a throttled write on
  move/resize/hide/quit;
- one previous-good backup slot per local JSON value, roughly doubling the
  small storage footprint;
- a static CSP with no runtime cost.

The expected incremental idle cost is effectively zero. Window-state writes are
event-driven and capped at two per second, and no WebView2 process is recreated.
These remain expectations, not measurements, until the target checklist runs.

## Known limitations

- Windows target-machine validation for Phases 2–5 is still pending.
- CI exercises silent install/uninstall, portable launch, the window lifecycle,
  restart persistence, hidden launch, launch-preference mechanics, and idle
  footprint on `windows-latest`, but target runtime behavior, sign-out/sign-in
  autostart, interactive installer/SmartScreen behavior, 150% DPI,
  multi-monitor, and performance on the i3/8 GB machine are not yet measured.
- CI generated the raw executable, NSIS installer, and portable zip, verified all
  checksums, and published them as the `v0.8.0` pre-release. Those hashes belong
  to the CI build; final target-build hashes await the target walkthrough.
- Autostart is Windows-only and is reported as unavailable in non-Windows
  development builds.
- Start hidden applies to the next launch, not the current window.
- The release is unsigned. SmartScreen may warn on first run.
- The portable executable writes its config under the app config folder; moving
  the exe repairs autostart but does not move existing local data.
- The strict CSP intentionally blocks remote origins. A future cloud provider
  must add an explicit origin and a data-sent notice before it can work.
