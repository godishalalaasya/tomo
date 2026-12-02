# Phase 2 Report — Stunts and Personality (`v0.4.0`)

**Date:** 2 December 2026

**Status:** Phase 2 is **implemented** in `v0.4.0`. The decision matrix, TypeScript
build, and Windows-target Rust check pass. The final Windows runtime checks and
peak animation measurement still need to run on the target i3-1005G1 / 8 GB
machine before this phase is marked fully closed.

## Summary

Tomo now has five short, event-driven stunts instead of a static character:
a front flip, a boar charge, a victory pose, a stretch/yawn, and a drag tumble.
They are reactions to explicit events, never a source of nagging. Frequency,
quiet hours, DND, and a daily proactive budget are configurable in Settings and
persist locally.

Stunts are deliberately small in scope: one at a time, CSS/SVG only, no
continuous particles, no input blocking, and no background polling.

## What shipped

### Five stunts

| Stunt | Trigger | Description |
|---|---|---|
| **Front flip** | Focus session completed | A full somersault with a short jump. |
| **Boar charge** | Task completed | Tomo charges across the window and back. |
| **Victory pose** | Focus session or task completed | A golden victory beat with a one-shot ray burst. |
| **Stretch and yawn** | Long idle | A sleepy stretch after a quiet stretch of time. |
| **Drag tumble** | Window drag released | A short wobble after the window is moved. |

Session completion chooses between the victory pose and the front flip. Task
completion chooses between the boar charge and the victory pose.

### Frequency

Settings offers **Off**, **Rare** (default), **Normal**, and **Extra**.

| Frequency | Task reaction | Session reaction | Idle reaction | Drag reaction | Cooldown |
|---|---|---|---|---|---|
| Off | None | None | None | None | — |
| Rare | 35% | Always | 45% after 30 min | 50% | 90 s |
| Normal | 70% | Always | 75% after 20 min | 80% | 30 s |
| Extra | 100% | Always | 100% after 10 min | 100% | 8 s |

A completed focus session bypasses the cooldown so a milestone is never lost.
The one-at-a-time guard still applies. **Off** disables automatic stunts; the
explicit **Rehearse** buttons still work.

### Suppression

A stunt is suppressed when any of these are true:

- The frequency is **Off**.
- A focus session is running or paused.
- The window is hidden, minimized, or in compact mode.
- Another app is in foreground fullscreen.
- Quiet hours are active.
- **Do not disturb** is on.
- Reduced motion is enabled (a small mood reaction replaces the large movement).
- The proactive budget is exhausted (long-idle stunts only).
- Another stunt is still playing.
- The short cooldown has not elapsed.
- The frequency chance roll did not pass.

Quiet hours default to **22:00–07:00** and support overnight ranges. DND is a
manual switch in Settings for now; OS-level Focus Assist/DND detection belongs
to the Phase 4 activity-awareness opt-in.

### Proactive budget

The default budget is **three proactive stunts per day**. Only long-idle stunts
count: a task or focus session the user just completed is a direct reaction, not
an interruption, and always gets its moment. The count is stored locally per
calendar day and resets automatically. The budget can be set from 0 to 10; 0
pauses proactive stunts without turning off direct reactions.

### One at a time, no input blocking

- A single director owns playback; a second trigger is ignored while a stunt is
  active.
- The overlay is `pointer-events: none`.
- Every animation is one-shot and unmounts after its duration.
- No looping particles, no continuous keyframes, and no idle timer beyond the
  single long-idle timeout.
- Stunts are suppressed in compact mode so they cannot clip outside the small
  window.

### Preview and measurement

Settings includes a **Rehearse** row with a button for every stunt. Previewing
does not spend the daily budget and ignores frequency/quiet hours/DND, but still
respects hidden/compact state and reduced motion. This gives the Windows
validation harness a deterministic way to play each animation for measurement.

## Validation performed

| Check | Command | Result |
|---|---|---|
| Suppression/frequency/budget policy | `npm run test:stunts` | **28/28 checks passed** (27 Phase 2 + rank trigger) |
| TypeScript + production frontend build | `npm run build` | **Pass** |
| Windows-target Rust compile | `cargo check --target x86_64-pc-windows-msvc` | **Pass** |

The policy tests cover: off, hidden, compact, focus, fullscreen, overnight quiet
hours, daytime quiet hours, invalid quiet times, DND, proactive budget,
direct-win budget bypass, quiet-hours precedence, reduced motion mood reactions,
reduced-motion budget spending, rare chance rolls, session chance, cooldowns,
session cooldown bypass, rank-up victory playback and cooldown bypass, idle
mapping, drag mapping, all five definitions, frequency options, idle delays, and
time parsing.

### Still required on the target machine

The current development environment is Linux, so these gate items are not
claimed yet:

1. Build the release binary with
   `npm run tauri build -- --no-bundle --target x86_64-pc-windows-msvc`.
2. Confirm each **Rehearse** button plays exactly one stunt and never blocks
   clicks.
3. Test suppression with focus running, window hidden/minimized, compact mode,
   quiet hours, DND, reduced motion, and a fullscreen video/game.
4. Restart and confirm frequency, budget, quiet hours, DND, and reduced motion
   persist.
5. Measure peak CPU and private working set while rehearsing the charge and
   flip, and confirm visible idle CPU does not regress.
6. Confirm the proactive budget only increments for long-idle stunts and resets
   on the next local day.

Suggested peak sampler:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\measure-stunt-peak.ps1 -Seconds 30
```

Start the app, run the sampler, and click each **Rehearse** button during the
sample window. The script reports peak and average all-core CPU plus peak
working set and private commit. It samples the whole `tomo.exe` + WebView2
process tree.

## Performance expectations

- Stunts are CSS transforms on one inline SVG; expected incremental memory is
  0–2 MB and each burst is 1–2 seconds.
- The overlay is removed after playback, so there is no idle animation loop and
  no background work.
- The long-idle detector is one `setTimeout`, reset by real pointer/keyboard
  input; it is not a polling loop.
- The fullscreen probe runs only while evaluating a trigger, not on a timer.
- Visible idle performance should remain at the Phase 1 `v0.3.0` level
  (166.4 MB / 0.249% all cores) apart from normal run-to-run noise. That is a
  target to verify, not a measured Phase 2 claim.

## Known limitations

- DND is manual. Windows Focus Assist/quiet-hours detection is part of the
  Phase 4 opt-in activity-awareness work.
- Fullscreen suppression reads the foreground window and treats a window that
  covers its monitor without a normal caption/frame as fullscreen. A title-bar
  overlay video player or an unusual multi-monitor arrangement may not be
  detected.
- Long idle means no input in Tomo's window, not system-wide idle. System-wide
  awareness is deliberately deferred to Phase 4.
- Rank-up celebrations are now wired through the same director in Phase 3. Their
  Windows suppression walkthrough is part of the Phase 3 target checklist.
- Compact mode suppresses stunts instead of scaling them down.
- The release remains an unsigned portable executable; installer packaging is
  Phase 6 work.

## Next

Phase 3 shipped the editable study path, ranks, growth, and rank-triggered
stunts in `v0.5.0`; its Windows target validation is still pending. Phase 4
covers opt-in activity awareness, scheduled appearances, and custom Pomodoro.
