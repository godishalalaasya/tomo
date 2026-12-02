# Phase 3 Report — Editable Study Path, Ranks, and Growth (`v0.5.0`)

**Status:** Phase 3 is **implemented** in `v0.5.0`. The pure path model, production
TypeScript build, and policy tests pass. The Windows restart/persistence
walkthrough, interactive edit/undo review, and memory measurement still need to
run on the target i3-1005G1 / 8 GB machine. No Phase 3 performance numbers are
claimed yet.

## What shipped

### Path structure

- Subjects contain topics; topics contain milestones.
- Every level supports create, rename, reorder, split, and delete.
- Subject splits insert the new subjects in place, divide existing topics across
  them in order, and keep the original id on the first piece. No topic or
  completion is duplicated.
- Topic splits insert the new pieces at the original position and keep the
  original note, due date, status, and milestone history on the first piece.
  All pieces inherit the note, due date, and status so information is not lost.
- Milestone splits insert the new pieces in place and preserve the original
  note, due date, status, and completion timestamp.
- Optional notes and due dates per topic persist. Dates are validated as real
  calendar dates, not just matching shapes.

### Explicit status and completion

- `planned`, `active`, and `done` are set only by explicit buttons in the path
  view.
- Marking a topic or milestone done records a completion timestamp. Reopening
  clears it.
- No timer, task completion, idle signal, suggestion, or activity awareness can
  change a status. Suggestions call the same explicit model functions only after
  the user approves them.
- No code path awards points from passive activity.

### Undo and clear data

- A bounded undo journal keeps the last 30 path/growth snapshots.
- Undo covers edits, status changes, splits, deletes, and accepted suggestions.
- The undo button shows how many snapshots are available.
- **Clear local data** resets the path, ranks, looks, undo history, tasks,
  sessions, and preferences after a confirmation.

### Ranks and original looks

- Points: completed topic = 3, completed milestone = 1.
- Six original ranks:

  | Rank | Points |
  |---|---:|
  | Ash Recruit | 0 |
  | Ember Runner | 4 |
  | Iron Tusk | 10 |
  | Storm Boar | 20 |
  | Mountain Breaker | 35 |
  | Dawn Champion | 55 |

- Five original looks unlock at 0, 4, 10, 20, and 35 points. The worn look is
  persisted, and the haori, weave, aura, belt, and crest palette updates through
  CSS variables.
- Ranks and looks derive only from explicit completed work. Time passing,
  missing a day, or idling changes nothing.
- Rank-up celebrations call the Phase 2 director with a `rank` trigger. They
  respect frequency, quiet hours, DND, focus, fullscreen, hidden/compact state,
  reduced motion, and the one-at-a-time guard.

### Suggestion approval

- **Ask for ideas** builds deterministic local proposal drafts for empty
  milestone lists, missing notes, and broad titles.
- Generating suggestions never changes the path.
- Every proposal needs **Approve** or **Reject**. Approval applies one change and
  pushes an undo snapshot. Rejection changes nothing.
- No AI provider or network call exists in this build. The inbox is deliberately
  shaped so a future opt-in assistant can submit proposals without gaining write
  access to the path.

### Integration

- The sidebar adds **Study path**.
- Today's "Your domains" panel reads the current path instead of a hardcoded
  list.
- Task subject choices come from current path subjects.
- Progress shows the current rank, points to the next rank, path completion, and
  an **Open path** action.
- Settings explains that path, ranks, and looks are local and clears them with
  the other local data.

## Automated checks

`npm run check` runs both pure suites and the production build:

- `npm run test:stunts` — 28/28 stunt-policy checks, including rank-up playback.
- `npm run test:path` — 17/17 study-path checks covering:
  - default path shape and zero fake progress;
  - subject/topic/milestone create, rename, reorder, delete;
  - subject splits distributing topics without duplicating completions;
  - topic notes and due-date validation;
  - explicit status timestamps and reopening;
  - topic and milestone splits preserving history;
  - rank thresholds, look unlocks, and no time-based decay;
  - persisted-value normalization;
  - inert suggestions and per-change application;
  - undo snapshot restoration;
  - clear-data reset semantics.
- `tsc && vite build` — production TypeScript and Vite build.

## Exit criteria status

| Criterion | Status |
|---|---|
| Create/rename/reorder/split/delete tested and persisted | Pass in pure tests; Windows restart check pending |
| Status changes only from explicit actions | Pass by model design and tests |
| Suggestions cannot mutate without per-change approval | Pass in tests; each approval is undoable |
| Derived summaries read the current path | Today, task subjects, and Progress read current state |
| Notes and due dates persist | Pass in model and normalization tests |
| No passive progress awards | Pass; no awareness code path writes completion |
| Ranks and unlocks persist; clear-data resets them | Pass in model tests; restart check pending |
| Copy review passes the no-shame checklist | Reviewed; no streak debt or decay language |

## Pending target-machine checklist

Run these on the target Windows machine before marking Phase 3 complete:

1. Build `v0.5.0` and launch with the previous local data present. Confirm the
   app starts and existing tasks/sessions still load.
2. Create a subject, topic, and milestone. Rename, reorder, split, and delete
   each level. Restart and confirm paths, notes, due dates, and order persist.
3. Mark a topic and a milestone done. Confirm points, rank progress, and the
   active look update. Reopen both and confirm the points drop only because the
   explicit status was reversed.
4. Undo a delete, a split, and an accepted suggestion. Confirm all 30 snapshots
   remain bounded and the undo count decrements.
5. Accept two proposals and reject one. Confirm only the approved changes appear
   and each approval is undoable.
6. Trigger a rank-up during quiet hours, DND, focus, fullscreen, compact, and
   reduced motion. Confirm the same suppression rules as Phase 2 stunts.
7. Clear local data and confirm path, ranks, looks, tasks, sessions, and
   preferences reset.
8. Measure visible and hidden private working set and idle CPU with a populated
   path. Expected overhead is under 2 MB; record the real numbers in this file.

## Performance expectations

Phase 3 adds local JSON, pure computations, and a bounded undo journal. It adds
no timers, polling, background jobs, audio, or network calls. The budget is under
2 MB private working set and no measurable idle CPU increase. These remain
expectations, not measurements, until the target checklist above runs.
