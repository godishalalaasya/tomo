# Tomo v0.8.0 — Hardening and Release Candidate

**Status:** Release candidate. Phase 6 is implemented, the local checks pass, and
Windows CI passes the Rust compile, release build, installer/portable artifact
build, checksum verification, installer smoke test, window lifecycle, restart
persistence, launch-preference mechanics, and idle footprint. The target
walkthrough and performance measurement remain pending; this build is not
claimed as target-validated.

Phase 6 is about trust rather than new study features. Tomo remembers where you
left him, can start with Windows only if you ask, can stay in the tray, keeps a
previous-good copy of local data, verifies a clear, and ships a stricter content
security policy.

## Highlights

- **Window position and size memory:** Tomo saves its normal bounds to
  `window-state.json` in the app config folder. Restores are DPI-aware, clamped
  to a visible monitor work area, and fall back to a centered default window when
  the monitor layout changed. A saved maximized state is applied only after the
  window is visible, so a hidden launch never flashes a full-screen window.
  Compact mode saves the full-window bounds, not the compact form. Writes are
  throttled to at most one every 500 ms and use a temp file plus rename, so a
  crash cannot leave half-written JSON.
- **Tray menu:** the existing **Show Tomo / Compact mode / Hide to tray / Quit
  Tomo** menu is retained. Quitting now saves the current window bounds first.
- **Optional autostart:** off by default. Enabling it writes one
  `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` value named `Tomo` that
  points at the current executable. No scheduled task, service, or background
  watcher is created. If a portable copy moves, launching the moved copy
  repairs the startup path. Disabling it deletes the value.
- **Optional start hidden:** off by default. When enabled, the next launch stays
  in the tray until the hotkey, tray click, or an explicit in-app action. The
  preference is one local `start-hidden.txt` flag read before the window appears.
  A `--hidden` command-line flag supports shortcuts and test launches without
  changing the saved preference.
- **Crash-safe local persistence:** every app value keeps a previous-good backup
  at `tomo.<name>.bak`. Reads try the primary slot, then the backup, then a
  normalized default. A corrupt or half-written primary value can no longer wipe
  tasks, sessions, the study path, ranks, schedules, presets, or preferences.
  A good backup is never replaced by corrupt primary data.
- **Verified clear-data:** **Clear local data** removes every `tomo.` key,
  including backups, then re-counts what remains. Settings reports the number of
  records removed and warns if anything could not be removed. Startup
  preferences and the Windows Run entry are reset too.
- **Stricter content security policy:** production builds now use
  `default-src 'self'`, `script-src 'self'`, `img-src 'self' data:`,
  `style-src 'self' 'unsafe-inline'`, `connect-src ipc: http://ipc.localhost`,
  `object-src 'none'`, and `base-uri 'self'`. The development policy adds only
  the local Vite origin and `'unsafe-eval'` needed by the dev server. No remote
  origin is allowed.
- **Accessibility pass:** every button, link, text area, switch, radio control,
  input, and select now has a visible `:focus-visible` ring. Existing keyboard
  navigation, reduced motion, contrast, and 980×640 minimum layout are
  unchanged.
- **Release packaging:** `npm run package:release` builds the NSIS installer,
  copies the raw executable, creates a portable zip, includes the release notes,
  and writes SHA-256 checksums. `npm run verify:release` re-hashes every artifact
  and fails on a missing file or mismatch.
- **Hardening tests:** 13/13 new checks cover startup defaults, unsafe settings
  normalization, range clamping, primary/backup recovery, backup preservation,
  key removal, verified remaining counts, and storage failures that must not
  throw.

## Validation

- `npm run check` passes: 28/28 stunt-policy, 17/17 study-path, 14/14 schedule,
  9/9 Pomodoro, 13/13 voice, and 13/13 hardening checks, followed by the
  TypeScript and production Vite build.
- Windows CI passes on `windows-latest`
  ([run 47981499746](https://github.com/godishalalaasya/tomo/actions/runs/47981499746),
  2026-12-08): `cargo check`, the release build, NSIS installer and portable zip
  generation, and `verify:release` for all four artifacts. The same run
  silently installed the NSIS package, launched it, uninstalled it, and
  launched the extracted portable build; both builds passed the titlebar window
  checks. The target-machine walkthrough remains pending in the
  [Phase 6 report](phase-6-report.md).
- Windows runtime CI also passes
  ([run 47981499666](https://github.com/godishalalaasya/tomo/actions/runs/47981499666)):
  it launches the release executable, exercises minimize/restore,
  maximize/restore, and hide-to-tray, saves and restores window bounds across a
  restart, restores a maximized window, keeps a `--hidden` launch invisible, and
  adds/removes the Windows Run entry and `start-hidden.txt` through the Settings
  switches. It samples 72.5 MB visible / 75.8 MB hidden private working set at
  0.05% of all cores. These are CI numbers, not target-machine measurements.
- CI artifact hashes are per-build and are not published as final release
  hashes; the target build will produce the published set.
- No performance numbers are claimed for Phase 6. Window-state writes are
  throttled and event-driven; there is no new polling loop.

## Upgrade notes

- Existing tasks, sessions, settings, stunts, paths, ranks, looks, schedules,
  presets, awareness preferences, and voice preferences are preserved.
- Existing local values load through the new backup-aware reader. The first
  write after upgrade creates a previous-good backup automatically.
- New settings `autostart` and `startHidden` default to `false`. Existing
  installs do not add a Windows startup entry or change launch visibility.
- Window bounds start fresh on first launch with this build; after that they are
  restored across restarts.
- **Clear local data** now also removes backup slots and resets
  `start-hidden.txt`, the visibility mode, and the Windows Run entry.
- The app identifier remains `com.tomo.study`. Window state is stored in that
  app config folder.
- The bundle target is NSIS for the installer. The raw executable remains
  available as the portable build.

## Known limitations

- Windows target-machine validation for Phases 2–5 is still pending. Phase 6 adds
  its own pending checklist in the [Phase 6 report](phase-6-report.md).
- CI proves the build, packaging, silent install/uninstall, portable launch,
  window lifecycle, restart persistence, hidden launch, and launch-preference
  mechanics on Windows, not target runtime behavior. Interactive SmartScreen
  behavior, sign-out/sign-in autostart, CSP, 150% DPI/multi-monitor, and target
  RAM/CPU checks still need the target walkthrough.
- Autostart is Windows-only. In a non-Windows development build the setting
  reports that it is unavailable.
- Start hidden affects the next launch. Toggling it does not hide the window you
  are currently using.
- Window state is clamped when a monitor is removed or rearranged. A saved
  position on a disconnected monitor falls back to a centered default window.
- The release is unsigned, so Windows SmartScreen may warn on first run.
  Installer signing is not part of this build.
- The portable executable still writes settings under the app config folder;
  moving it repairs the autostart path when you next launch the moved copy, but
  it does not carry the config folder with it.
- Speech recognition may use Microsoft's online speech service on some systems,
  as disclosed by the first-use consent. Tomo itself bundles no cloud voice
  endpoint and makes no other network calls.
- The CSP is intentionally strict. Any future remote provider must add an
  explicit origin and a user-facing data-sent notice before it can work.

## Build

```powershell
npm install
npm run check
npm run tauri build -- --no-bundle
```

Build the installer, portable zip, notes, and checksums:

```powershell
npm run package:release
npm run verify:release
```

Artifacts are written to `dist\release\v0.8.0\`.

See the [Phase 6 report](phase-6-report.md), the
[Definition of Done](definition-of-done.md), and the
[roadmap](roadmap.md) for the remaining target gates.
