# Tomo v0.5.0 — Editable Study Path, Ranks, and Growth

**Status:** Release candidate. Phase 3 is implemented and the code checks pass;
the Windows target-machine walkthrough, measurement, and final artifact hash are
recorded when the release is cut.

Tomo now remembers the path you actually built. Subjects, topics, milestones,
notes, due dates, completions, ranks, and looks are yours to edit — without
streaks, passive awards, or a system that quietly changes your plan.

## Highlights

- **Editable study path:** create, rename, reorder, split, and delete subjects,
  topics, and milestones. Splits insert the new pieces in place and keep notes,
  due dates, status, and milestone history.
- **Notes and due dates:** optional per-topic notes and real calendar due dates
  persist locally.
- **Explicit status only:** Planned, Active, and Done change only when you press
  the button. No timer, task completion, or awareness signal silently completes
  a topic.
- **Bounded undo:** the last 30 path changes are reversible, including deletes,
  splits, status changes, and accepted suggestions.
- **Six original ranks:** Ash Recruit, Ember Runner, Iron Tusk, Storm Boar,
  Mountain Breaker, and Dawn Champion. Rank never decays from inactivity or a
  missed day.
- **Five original looks:** Indigo Standard, Ember Haori, Ivory Mask, Storm Cloak,
  and Dawn Crest. The worn look changes the haori, aura, and crest palette and
  persists.
- **Inert suggestion inbox:** local drafts need per-change **Approve** or
  **Reject**. Generating suggestions changes nothing, approvals are undoable, and
  no AI service or network call is used in this build.
- **Rank-up celebrations:** the existing stunt director plays a victory moment
  under the same quiet-hours, DND, focus, fullscreen, compact, reduced-motion,
  and one-at-a-time rules as every other stunt.
- **Path-aware surfaces:** Today reads current subjects, task subjects come from
  the path, and Progress shows rank and path completion.

## Validation

- 28/28 stunt policy checks pass, including the new rank trigger
  (`npm run test:stunts`).
- 17/17 study-path model checks pass (`npm run test:path`).
- TypeScript and production frontend build pass (`npm run check`).
- No Rust or native code changed in this phase.
- The Windows run still needs to confirm restart persistence, the full edit/
  split/undo walkthrough, rank-up suppression, clear-data reset, and memory
  impact. See the [Phase 3 report](phase-3-report.md) for the exact checklist.

## Upgrade notes

- Existing tasks, sessions, settings, and stunts are preserved.
- The study path starts with the same five domains the app already showed: C,
  Python, Web dev, College, and Projects. Every starter topic is planned, so no
  rank or look is awarded automatically.
- Path data is stored in local WebView storage under `tomo.path.v1`; the worn
  look is stored under `tomo.growth.v1`.
- **Clear local data** now clears the path, ranks, looks, and undo history along
  with tasks, sessions, and preferences.
- The app identifier remains `com.tomo.study`.

## Known limitations

- Suggestions are local deterministic drafts in this build, not a cloud AI
  integration. The approval flow is ready for a future opt-in provider.
- Linking a focus session to a path topic is Phase 4 work. Focus sessions still
  have a free-text intention.
- Daily plans, challenges, and scheduled appearances that consume the path arrive
  in Phase 4.
- The release is an unsigned portable executable; installer packaging and
  signing are Phase 6 work.
- Windows target validation for Phases 2 and 3 is still pending.

## Build

```powershell
npm install
npm run check
npm run tauri build -- --no-bundle
```

See the [Phase 3 report](phase-3-report.md) and the
[roadmap](roadmap.md) for details.
