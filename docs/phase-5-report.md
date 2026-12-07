# Phase 5 Report — Voice (`v0.7.0`)

**Status:** Phase 5 is **implemented** in `v0.7.0`. The voice model, 13-check
automated suite, TypeScript production build, and the existing Phase 2–4 suites
pass. The Windows target walkthrough, WebView2 speech-recognition check, and
RAM/CPU measurement still need to run on the target i3-1005G1 / 8 GB machine.
No Phase 5 performance numbers are claimed yet.

## What shipped

### Push-to-talk only

- Voice input is **off by default**. It cannot be enabled without accepting a
  dedicated microphone notice. The setting is persisted under
  `tomo.voice.v1`; stored data with `enabled` but no consent is normalized back
  to off.
- The microphone is opened only from an explicit push-to-talk action:
  - the visible **Hold to talk** button;
  - the in-app push-to-talk shortcut (`Alt+Shift+Space` by default);
  - the native global shortcut registered only while voice input is enabled.
- Releasing the button/key, hiding the window, switching to compact mode,
  backgrounding the WebView, disabling voice, or clearing local data aborts
  capture.
- The floating **Listening…** pill is visible for the whole capture window and
  shows live interim words. There is no wake word, no always-listening mode,
  and no background recognition loop.
- The native side registers and removes a second global shortcut. On press it
  restores the full window and brings Tomo forward before emitting
  `tomo://ptt-start`, so the microphone indicator is never hidden behind another
  app. On release it emits `tomo://ptt-stop`. It never opens the microphone
  itself.
- Push-to-talk is an explicit call, so it may bring Tomo back from the tray,
  compact mode, or a hidden visibility mode before capture begins. That is the
  only self-appearance path voice adds, and it is always user-triggered.

### Spoken replies with Windows voices

- TTS uses the WebView speech-synthesis engine, which reads the voices already
  installed in Windows. Synthesis stays local; no audio or text is uploaded for
  speech generation.
- Settings includes a **Spoken replies** toggle, a **Mute Tomo** toggle, a voice
  picker (system default or any installed voice), a 0.60–1.60× speed slider,
  and a short **Test** line.
- Muting stops current speech immediately. Manual do-not-disturb suppresses
  spoken replies; a user-requested voice command is not treated as a proactive
  nag and is not blocked by quiet hours. Hiding the window or entering compact
  mode also stops current speech.
- Speech synthesis uses only voices the engine reports as local. If a machine
  exposes only remote synthesis voices, Tomo skips spoken audio rather than
  uploading reply text. The Windows provider is the only available
  implementation in this build.

### Voice commands

The local intent parser is deterministic and does not call a network service:

- **Session:** start focus, pause, resume, skip phase, end early, status.
- **Navigation:** open Today, Focus room, Study path, Study log, Progress, or
  Settings.
- **Tasks:** “add task …”, “new task …”, “remind me to …”.
- **Help:** a short list of supported commands.

Replies are short, loud, and guilt-free. Unknown speech never triggers an
action. A voice command never logs a session, changes path status, spends the
proactive budget, or starts a timer without the same explicit actions the UI
uses.

### Privacy and data ownership

- The consent dialog explains exactly what can happen before the first capture:
  the Windows/WebView recognizer may use Microsoft's online speech service on
  some systems; Tomo itself does not record or store audio.
- No audio file, blob, or buffer is written to disk or local storage. The app
  only receives recognized text.
- Transcript retention is a **separate opt-in**, off by default. When enabled,
  only the last 20 transcript-and-reply pairs are stored in local storage.
  Turning it off clears the saved history. **Clear local data** also removes it.
- The cloud voice provider slot is present in the interfaces but inert: no
  endpoint, key, or upload path is configured, and Settings disables the option.
- No real voice is cloned. Only installed synthetic Windows voices are used.
- The existing Phase 1–4 privacy model is unchanged: no account, telemetry,
  screen capture, keystroke capture, or background polling.

## Automated checks

`npm run check` runs every pure suite and the production build:

- `npm run test:stunts` — 28/28 stunt-policy checks.
- `npm run test:path` — 17/17 study-path checks.
- `npm run test:schedule` — 14/14 schedule checks.
- `npm run test:pomodoro` — 9/9 Pomodoro checks.
- `npm run test:voice` — 13/13 voice checks:
  - voice is off by default and gated by explicit consent;
  - stored “enabled” state without consent normalizes back to off;
  - invalid settings clamp safely;
  - only the Windows provider is available;
  - saved transcripts are filtered, deduplicated, capped at 20, and refused
    when incomplete;
  - start, pause, resume, skip, end, and status phrases stay distinct;
  - navigation phrases map to all six views;
  - task phrases keep the spoken title;
  - help and unknown speech never trigger an action;
  - replies stay short, specific, and free of guilt/streak language;
  - push-to-talk accelerator matching requires the exact modifiers and key.
- `tsc && vite build` — production TypeScript and Vite build.

The Rust change adds a second `tauri-plugin-global-shortcut` registration and a
`set_ptt_hotkey` command. A Windows `cargo check` and target build are part of
the pending checklist below; they were not run in this Linux workspace.

## Pending target-machine checklist

Run these on the target Windows machine before marking Phase 5 complete:

1. Build `v0.7.0`, launch with existing local data, and confirm tasks, sessions,
   path, ranks, looks, schedules, presets, and voice settings load.
2. With voice off, confirm no push-to-talk hotkey is registered and no
   microphone permission prompt appears.
3. Enable voice, read the consent dialog, cancel once, then accept. Confirm the
   setting stays off after cancel and turns on after accept.
4. Hold the in-app button and the global `Alt+Shift+Space` shortcut. Confirm the
   listening pill is visible for the whole capture, interim words appear, and
   release stops capture. Confirm permission denial shows a clear message.
5. Confirm the microphone closes when the window is hidden, compact mode is
   entered, the app is backgrounded, voice is disabled, and local data is
   cleared.
6. Speak each command family: start focus, pause, resume, status, skip, end,
   open Progress, and add task plus a name. Confirm no session is logged and no
   path item changes without the normal confirmation/explicit action.
7. Change the push-to-talk hotkey, restart, and confirm it still registers.
   Confirm a conflicting shortcut shows an error and does not break summon.
8. Test spoken replies, mute, voice selection, and speed. Confirm mute stops
   current audio, hiding the window or entering compact mode stops current
   audio, and that no network request is made for Windows voice synthesis.
9. Confirm `SpeechRecognition` availability in the shipping WebView2 runtime.
   If the runtime does not expose it, record the fallback message and keep the
   feature marked unavailable rather than faking a local recognizer.
10. With transcripts off, speak commands and confirm `tomo.voice.history.v1`
    stays empty. Turn retention on, speak more than 20 exchanges, restart, and
    confirm the cap. Turn retention off and confirm the key is cleared. Repeat
    with **Clear local data**.
11. Check the consent copy against the installed Windows speech settings so the
    online/local disclosure matches the actual recognizer behavior.
12. Measure visible and hidden private working set and idle CPU with voice off,
    then during TTS and push-to-talk. Record the real numbers in this file.

## Performance expectations

Phase 5 adds:

- no polling loop, no wake word, and no background microphone capture;
- one extra global shortcut registration while voice input is enabled;
- recognition work only while push-to-talk is held;
- speech synthesis only for direct replies;
- a small JSON array only when transcript retention is explicitly enabled.

The expected incremental idle cost is effectively zero because voice is off by
default. Active speech recognition and TTS are provided by Windows/WebView
services, so their cost belongs to the OS speech stack. These remain
expectations, not measurements, until the target checklist runs.

## Known limitations

- Speech input depends on the WebView2 speech-recognition implementation. It is
  reported as unavailable when the runtime does not expose the API; the rest of
  the app still works.
- The Windows/WebView recognizer may use Microsoft's online speech service on
  some systems. The first-use notice discloses this; no cloud endpoint is
  bundled by Tomo.
- The cloud voice provider is a reserved, disabled slot. It is not configured in
  this build.
- Command parsing is English-first. Recognition language follows the system
  locale, but the phrase patterns are English.
- Push-to-talk is accepted only while the full Tomo window is visible, so the
  microphone indicator is always on screen when capture is active. Compact mode
  refuses capture until the full window is restored.
- The release remains an unsigned portable executable. Installer packaging,
  signing, window position memory, and autostart are Phase 6 work.
- Windows target validation for Phases 2, 3, 4, and 5 is still pending.
