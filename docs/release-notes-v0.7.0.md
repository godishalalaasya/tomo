# Tomo v0.7.0 — Push-to-Talk Voice

**Status:** Release candidate. Phase 5 is implemented and the code checks pass;
the Windows target walkthrough, WebView2 speech check, measurement, and final
artifact hash are recorded when the release is cut.

Tomo can now hear you when you hold push-to-talk, answer in an installed Windows
voice, and run the same explicit actions as the UI. He still never listens in
the background.

## Highlights

- **Push-to-talk only:** hold the on-screen button or `Alt+Shift+Space`. The mic
  opens on press and closes on release. Hiding the window, entering compact
  mode, backgrounding the app, disabling voice, or clearing data closes it too.
  The global shortcut brings the full window forward first, so the indicator is
  never hidden.
- **Visible listening indicator:** a floating pill shows **Listening…**, live
  interim words, and the local-only privacy reminder for the whole capture.
- **Explicit first-use consent:** voice is off by default. Before the first
  capture, Tomo explains that the Windows/WebView recognizer may use Microsoft's
  online speech service on some systems. Cancel keeps voice off.
- **Local spoken replies:** uses voices already installed in Windows, with
  spoken-reply and mute toggles, voice picker, 0.60–1.60× speed, and a test line.
  No audio or text is uploaded for synthesis. Only local synthesis voices are
  offered; if the engine exposes only remote voices, Tomo skips audio instead of
  sending the reply text. Hiding the window or entering compact mode stops
  current speech.
- **Voice commands:** start focus, pause, resume, skip, end early, status, open
  any main view, add a task, or ask for help. Unknown speech changes nothing.
- **No audio retained:** no recordings, blobs, or buffers are written. The app
  only receives recognized text.
- **Transcripts are a separate opt-in:** off by default. When enabled, the last
  20 transcript-and-reply pairs stay in local storage and can be cleared from
  Settings or **Clear local data**.
- **Provider boundaries:** `SttProvider` and `TtsProvider` interfaces keep the
  UI independent of the engine. The Windows provider is the only available
  implementation; the cloud slot is inert with no endpoint or key.
- **Same personality rules:** replies are short and loud, with no guilt, streak
  debt, loss mechanics, or nagging. Voice commands do not log sessions or change
  study-path status on their own.

## Validation

- 13/13 voice checks pass (`npm run test:voice`), including consent gating,
  provider availability, transcript caps, command parsing, exact hotkey
  matching, and guilt-free replies.
- 28/28 stunt-policy checks, 17/17 study-path checks, 14/14 schedule checks, and
  9/9 Pomodoro checks still pass.
- TypeScript and production frontend build pass (`npm run check`).
- The Rust change adds the `set_ptt_hotkey` command and a second global shortcut.
  Windows `cargo check` and the target build are still pending in this
  environment and are listed in the [Phase 5 report](phase-5-report.md).
- The Windows restart/persistence walkthrough, live microphone/WebView2 speech
  check, interactive TTS check, and incremental RAM/CPU measurement still need
  to run. No performance numbers are claimed yet.

## Upgrade notes

- Existing tasks, sessions, settings, stunts, paths, ranks, looks, schedules,
  presets, and awareness preferences are preserved.
- Voice preferences are stored under `tomo.voice.v1`; saved transcripts use
  `tomo.voice.history.v1`.
- Existing installs load with voice input off, transcripts not retained, spoken
  replies enabled but unused until a voice command runs, and the default
  push-to-talk key `Alt+Shift+Space`.
- Enabling voice for the first time opens the microphone consent dialog. Stored
  data that says “enabled” without consent is normalized back to off.
- **Clear local data** now also clears voice preferences, the consent state,
  saved transcripts, spoken audio, and the registered push-to-talk shortcut.
- The app identifier remains `com.tomo.study`.

## Known limitations

- Speech recognition depends on WebView2 exposing the speech API. If the runtime
  does not, voice input reports that it is unavailable; the rest of the app
  works.
- On some systems the Windows/WebView recognizer may process audio online. The
  consent dialog discloses this. Tomo itself bundles no cloud voice endpoint.
- Command phrases are English-first. Recognition language follows the system
  locale.
- Push-to-talk is accepted only while the full Tomo window is visible, so the
  listening indicator is always on screen during capture. Compact mode refuses
  capture until the full window is restored.
- The release is an unsigned portable executable; installer packaging, signing,
  window position memory, and autostart are Phase 6 work.
- Windows target validation for Phases 2–5 is still pending.

## Build

```powershell
npm install
npm run check
npm run tauri build -- --no-bundle
```

See the [Phase 5 report](phase-5-report.md) and the
[roadmap](roadmap.md) for details.
