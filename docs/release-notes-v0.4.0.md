# Tomo v0.4.0 — Stunts and Personality

**Status:** Release candidate. Phase 2 is implemented and the code checks pass;
the Windows target-machine measurement and final artifact hash are recorded when
the release is cut.

Tomo no longer just stands there. He flips, charges, flexes, stretches, and
wobbles after the moments that matter — and he stays completely still when you
need quiet.

## Highlights

- **Five short stunts:** front flip, boar charge, victory pose, stretch/yawn, and
  a tumble when the window is dragged. One at a time, under two seconds, and
  never blocking input.
- **Explicit triggers:** finishing a focus session, completing a task, a long
  idle stretch, or releasing a window drag. No random self-appearing.
- **Frequency control:** Off, Rare (default), Normal, or Extra. A completed
  focus session always gets its moment; Off disables automatic stunts while the
  explicit Rehearse buttons still work.
- **Quiet hours and DND:** quiet hours default to 22:00–07:00, and a manual
  **Do not disturb** switch silences every stunt.
- **Daily proactive budget:** three long-idle stunts per day by default. Direct
  reactions to your own wins do not spend it.
- **Automatic suppression:** focus sessions, fullscreen apps, hidden/minimized
  windows, compact mode, quiet hours, DND, and reduced motion.
- **Reduced motion:** large movements become small eye/mood reactions instead of
  flips and charges.
- **Rehearse buttons:** preview every stunt from Settings without touching your
  frequency or budget.

## Validation

- 27/27 stunt policy checks pass (`npm run test:stunts`).
- TypeScript and production frontend build pass (`npm run build`).
- Windows-target Rust compile passes
  (`cargo check --target x86_64-pc-windows-msvc`).
- The Windows release run still needs to confirm the five previews, the
  suppression matrix, persistence, and peak animation cost. See the
  [Phase 2 report](phase-2-report.md) for the exact checklist.

## Upgrade notes

- Existing tasks, sessions, and settings are preserved.
- New settings are added with these defaults: frequency **Rare**, proactive
  budget **3**, quiet hours **on** from **22:00** to **07:00**, DND **off**, and
  reduced motion unchanged.
- Stunts are suppressed in compact mode so the small window stays clean.
- The app identifier remains `com.tomo.study`; local data stays under
  `%LOCALAPPDATA%\com.tomo.study\EBWebView`.

## Known limitations

- DND is a manual switch. OS-level Focus Assist detection is Phase 4.
- Long idle is measured inside Tomo, not across the desktop. Activity awareness
  is opt-in Phase 4 work.
- Fullscreen detection covers the foreground window and standard borderless
  fullscreen apps; unusual overlays may not be detected.
- Rank-up celebrations arrive with Phase 3 ranks.
- The release is an unsigned portable executable; installer packaging and
  signing are Phase 6 work.

## Build

```powershell
npm install
npm run check
npm run tauri build -- --no-bundle
```

See the [Phase 2 report](phase-2-report.md) and the
[roadmap](roadmap.md) for details.
