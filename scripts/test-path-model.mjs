import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

const source = fs.readFileSync(
  new URL("../src/path/model.ts", import.meta.url),
  "utf8",
);
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020,
  },
}).outputText;

const pathModule = { exports: {} };
new Function("exports", "module", "require", compiled)(
  pathModule.exports,
  pathModule,
  (id) => {
    throw new Error(`path/model.ts should not import runtime modules (saw ${id})`);
  },
);

const {
  DEFAULT_PATH,
  DEFAULT_GROWTH,
  LOOKS,
  MAX_PATH_HISTORY,
  RANKS,
  addMilestone,
  addSubject,
  addTopic,
  applySuggestion,
  buildPathSuggestions,
  completionPoints,
  deleteMilestone,
  deleteSubject,
  deleteTopic,
  isLookUnlocked,
  moveMilestone,
  moveSubject,
  moveTopic,
  nextRankProgress,
  normalizeGrowth,
  normalizePath,
  pathStats,
  rankForPath,
  rankForPoints,
  renameMilestone,
  renameSubject,
  renameTopic,
  setMilestoneStatus,
  setTopicStatus,
  splitSubject,
  splitMilestone,
  splitTopic,
  updateTopicDetails,
} = pathModule.exports;

let checks = 0;
function check(label, fn) {
  fn();
  checks += 1;
  console.log(`PASS  ${label}`);
}

function base() {
  return JSON.parse(JSON.stringify(DEFAULT_PATH));
}

function subject(path, id = "subject-c") {
  const found = path.subjects.find((item) => item.id === id);
  assert.ok(found, `missing subject ${id}`);
  return found;
}

function topic(path, subjectId, topicId) {
  const found = subject(path, subjectId).topics.find((item) => item.id === topicId);
  assert.ok(found, `missing topic ${topicId}`);
  return found;
}

function completeTopic(path, subjectId, topicId) {
  return setTopicStatus(path, subjectId, topicId, "done", "2026-12-02T12:00:00.000Z");
}

check("default path has the five starter subjects and no fake progress", () => {
  const path = base();
  assert.deepEqual(
    path.subjects.map((item) => item.title),
    ["C", "Python", "Web dev", "College", "Projects"],
  );
  assert.equal(completionPoints(path), 0);
  assert.equal(rankForPath(path).id, "ash-recruit");
  assert.equal(pathStats(path).doneTopics, 0);
});

check("add subject trims input, assigns an accent, and rejects blanks", () => {
  const path = base();
  const next = addSubject(path, "  Music theory  ");
  assert.equal(next.subjects.length, 6);
  assert.equal(next.subjects[5].title, "Music theory");
  assert.equal(next.subjects[5].accent, 0);
  assert.equal(addSubject(path, "   "), path);
});

check("rename subject keeps its topics and rejects blank names", () => {
  const path = base();
  const next = renameSubject(path, "subject-python", "Python drills");
  assert.equal(subject(next, "subject-python").title, "Python drills");
  assert.equal(
    subject(next, "subject-python").topics.length,
    subject(path, "subject-python").topics.length,
  );
  assert.equal(renameSubject(path, "subject-python", "  "), path);
});

check("reorder and delete subjects work and are immutable", () => {
  const path = base();
  const before = JSON.stringify(path);
  const moved = moveSubject(path, "subject-projects", -1);
  assert.deepEqual(
    moved.subjects.map((item) => item.id).slice(3),
    ["subject-projects", "subject-college"],
  );
  assert.equal(JSON.stringify(path), before);

  const deleted = deleteSubject(path, "subject-projects");
  assert.equal(deleted.subjects.length, 4);
  assert.equal(deleteSubject(path, "missing"), path);
});

check("topic create, rename, move, and delete preserve the rest of the path", () => {
  const path = base();
  const added = addTopic(path, "subject-c", "  Structs  ");
  const addedTopic = subject(added).topics.at(-1);
  assert.equal(addedTopic.title, "Structs");
  assert.equal(addedTopic.status, "planned");

  const renamed = renameTopic(added, "subject-c", addedTopic.id, "Structs and unions");
  assert.equal(topic(renamed, "subject-c", addedTopic.id).title, "Structs and unions");

  const moved = moveTopic(renamed, "subject-c", addedTopic.id, -1);
  assert.equal(subject(moved).topics.at(-2).id, addedTopic.id);

  const deleted = deleteTopic(moved, "subject-c", addedTopic.id);
  assert.equal(deleted.subjects.length, path.subjects.length);
  assert.equal(subject(deleted).topics.length, subject(path).topics.length);
  assert.equal(deleteTopic(path, "subject-c", "missing"), path);
});

check("topic notes and due dates persist; invalid due dates are dropped", () => {
  const path = base();
  const next = updateTopicDetails(path, "subject-python", "topic-functions", {
    note: "  Write five tiny functions.  ",
    dueDate: "2026-12-20",
  });
  const updated = topic(next, "subject-python", "topic-functions");
  assert.equal(updated.note, "Write five tiny functions.");
  assert.equal(updated.dueDate, "2026-12-20");

  const invalid = updateTopicDetails(next, "subject-python", "topic-functions", {
    dueDate: "2026-13-40",
  });
  assert.equal(topic(invalid, "subject-python", "topic-functions").dueDate, "");
});

check("status changes only happen through explicit calls and set timestamps", () => {
  const path = base();
  const done = completeTopic(path, "subject-python", "topic-functions");
  const doneTopic = topic(done, "subject-python", "topic-functions");
  assert.equal(doneTopic.status, "done");
  assert.equal(doneTopic.completedAt, "2026-12-02T12:00:00.000Z");
  assert.equal(completionPoints(done), 3);

  const reopened = setTopicStatus(done, "subject-python", "topic-functions", "active");
  const reopenedTopic = topic(reopened, "subject-python", "topic-functions");
  assert.equal(reopenedTopic.status, "active");
  assert.equal(reopenedTopic.completedAt, null);
  assert.equal(completionPoints(reopened), 0);
});

check("milestones create, rename, complete, move, and delete explicitly", () => {
  const path = base();
  const added = addMilestone(path, "subject-python", "topic-functions", "Write a helper");
  const addedMilestone = topic(added, "subject-python", "topic-functions").milestones[0];
  assert.equal(addedMilestone.status, "planned");

  const renamed = renameMilestone(
    added,
    "subject-python",
    "topic-functions",
    addedMilestone.id,
    "Write a tiny helper",
  );
  assert.equal(
    topic(renamed, "subject-python", "topic-functions").milestones[0].title,
    "Write a tiny helper",
  );

  const done = setMilestoneStatus(
    renamed,
    "subject-python",
    "topic-functions",
    addedMilestone.id,
    true,
    "2026-12-02T12:00:00.000Z",
  );
  assert.equal(completionPoints(done), 1);
  assert.equal(
    topic(done, "subject-python", "topic-functions").milestones[0].completedAt,
    "2026-12-02T12:00:00.000Z",
  );

  const second = addMilestone(done, "subject-python", "topic-functions", "Second drill");
  const secondId = topic(second, "subject-python", "topic-functions").milestones[1].id;
  const moved = moveMilestone(second, "subject-python", "topic-functions", secondId, -1);
  assert.equal(
    topic(moved, "subject-python", "topic-functions").milestones[0].id,
    secondId,
  );

  const removed = deleteMilestone(
    moved,
    "subject-python",
    "topic-functions",
    addedMilestone.id,
  );
  assert.equal(topic(removed, "subject-python", "topic-functions").milestones.length, 1);
  assert.equal(
    deleteMilestone(path, "subject-python", "topic-functions", "missing"),
    path,
  );
});

check("splitting a subject divides topics without duplicating work", () => {
  const path = base();
  const completed = completeTopic(
    path,
    "subject-python",
    "topic-functions",
  );
  const split = splitSubject(completed, "subject-python", [
    "Python basics",
    "Python projects",
  ]);
  const subjects = split.subjects;
  assert.equal(subjects.length, 6);
  assert.equal(subjects[1].id, "subject-python");
  assert.equal(subjects[1].title, "Python basics");
  assert.equal(subjects[2].title, "Python projects");
  assert.deepEqual(
    subjects[1].topics.map((item) => item.title),
    ["List exercises"],
  );
  assert.deepEqual(
    subjects[2].topics.map((item) => item.title),
    ["Functions practice"],
  );
  assert.equal(subjects[1].note, subject(path, "subject-python").note);
  assert.equal(subjects[2].note, subject(path, "subject-python").note);
  assert.equal(completionPoints(split), 3);
  assert.equal(
    split.subjects
      .slice(1, 3)
      .flatMap((item) => item.topics)
      .filter((item) => item.id === "topic-functions").length,
    1,
  );
  assert.equal(splitSubject(path, "subject-python", ["only one"]), path);
  assert.equal(splitSubject(path, "missing", ["One", "Two"]), path);
});

check("splitting a milestone keeps its status and inserts the pieces in place", () => {
  const path = base();
  const done = setMilestoneStatus(
    path,
    "subject-c",
    "topic-pointers",
    "milestone-pointer-trace",
    true,
    "2026-12-02T12:00:00.000Z",
  );
  const split = splitMilestone(
    done,
    "subject-c",
    "topic-pointers",
    "milestone-pointer-trace",
    ["Trace step one", "Trace step two"],
  );
  const milestones = topic(split, "subject-c", "topic-pointers").milestones;
  assert.equal(milestones.length, 3);
  assert.equal(milestones[0].title, "Trace step one");
  assert.equal(milestones[1].title, "Trace step two");
  assert.equal(milestones[0].status, "done");
  assert.equal(milestones[1].status, "done");
  assert.equal(splitMilestone(path, "subject-c", "topic-pointers", "milestone-pointer-trace", ["only one"]), path);
});

check("splitting a topic keeps notes, due date, status, and milestone history", () => {
  const path = base();
  const updated = updateTopicDetails(path, "subject-c", "topic-pointers", {
    note: "Draw every box.",
    dueDate: "2026-12-24",
  });
  const done = completeTopic(updated, "subject-c", "topic-pointers");
  const split = splitTopic(done, "subject-c", "topic-pointers", [
    "Pointer arithmetic",
    "Pass by value",
  ]);
  const topics = subject(split, "subject-c").topics;
  assert.equal(topics[0].title, "Pointer arithmetic");
  assert.equal(topics[1].title, "Pass by value");
  assert.equal(topics[0].note, "Draw every box.");
  assert.equal(topics[1].note, "Draw every box.");
  assert.equal(topics[0].dueDate, "2026-12-24");
  assert.equal(topics[0].status, "done");
  assert.equal(topics[1].status, "done");
  assert.equal(topics[0].milestones.length, 2);
  assert.equal(topics[1].milestones.length, 0);
  assert.equal(
    topics.some((item) => item.id === "topic-pointers"),
    false,
  );
});

check("ranks advance only from explicit completed work", () => {
  assert.equal(rankForPoints(0).id, "ash-recruit");
  assert.equal(rankForPoints(3).id, "ash-recruit");
  assert.equal(rankForPoints(4).id, "ember-runner");
  assert.equal(rankForPoints(10).id, "iron-tusk");
  assert.equal(rankForPoints(20).id, "storm-boar");
  assert.equal(rankForPoints(35).id, "mountain-breaker");
  assert.equal(rankForPoints(55).id, "dawn-champion");

  const path = base();
  const done = completeTopic(path, "subject-python", "topic-functions");
  assert.equal(rankForPath(done).id, "ash-recruit");
  const withMilestone = setMilestoneStatus(
    done,
    "subject-python",
    "topic-list-exercises",
    "milestone-list-drills",
    true,
  );
  assert.equal(completionPoints(withMilestone), 4);
  assert.equal(rankForPath(withMilestone).id, "ember-runner");

  // Re-normalizing an old path cannot invent or remove points from elapsed time.
  assert.equal(rankForPath(normalizePath(withMilestone)).id, "ember-runner");
});

check("rank progress and look unlocks follow the same points", () => {
  const progress = nextRankProgress(7);
  assert.equal(progress.next.id, "iron-tusk");
  assert.equal(progress.pointsToNext, 3);
  assert.ok(progress.progress > 0 && progress.progress < 1);

  assert.equal(isLookUnlocked("indigo", 0), true);
  assert.equal(isLookUnlocked("ember", 3), false);
  assert.equal(isLookUnlocked("ember", 4), true);
  assert.equal(isLookUnlocked("dawn", 34), false);
  assert.equal(isLookUnlocked("dawn", 35), true);
  assert.equal(LOOKS.length, 5);
  assert.equal(RANKS.length, 6);
  assert.equal(normalizeGrowth({ activeLook: "storm" }).activeLook, "storm");
  assert.equal(normalizeGrowth({ activeLook: "nope" }).activeLook, DEFAULT_GROWTH.activeLook);
});

check("normalization keeps valid edits and rejects broken persisted values", () => {
  const normalized = normalizePath({
    updatedAt: "2026-12-02T00:00:00.000Z",
    subjects: [
      {
        title: "  Math  ",
        note: 42,
        topics: [
          {
            title: " Algebra ",
            status: "done",
            dueDate: "2026-12-31",
            completedAt: "2026-12-02T12:00:00.000Z",
            milestones: [{ title: " First proof ", status: "done" }],
          },
        ],
      },
    ],
  });
  assert.equal(normalized.subjects[0].title, "Math");
  assert.equal(normalized.subjects[0].note, "");
  assert.equal(normalized.subjects[0].topics[0].title, "Algebra");
  assert.equal(normalized.subjects[0].topics[0].status, "done");
  assert.equal(normalized.subjects[0].topics[0].milestones[0].status, "done");

  const invalidDue = normalizePath({
    subjects: [{ title: "Math", topics: [{ title: "Algebra", dueDate: "tomorrow" }] }],
  });
  assert.equal(invalidDue.subjects[0].topics[0].dueDate, "");

  assert.equal(normalizePath(null), DEFAULT_PATH);
  assert.equal(normalizePath({ subjects: "nope" }), DEFAULT_PATH);
  assert.deepEqual(normalizePath({ subjects: [] }).subjects, []);

  const manySubjects = normalizePath({
    subjects: Array.from({ length: 21 }, (_, index) => ({
      title: `Subject ${index + 1}`,
      topics: [],
    })),
  });
  assert.equal(manySubjects.subjects.length, 21);

  const blanks = normalizePath({
    subjects: [
      { title: "  ", topics: [{ title: "Kept" }] },
      {
        title: "Math",
        topics: [
          { title: "  ", milestones: [{ title: "" }] },
          { title: "Algebra", milestones: [{ title: "  " }, { title: "Proof" }] },
        ],
      },
    ],
  });
  assert.equal(blanks.subjects.length, 1);
  assert.equal(blanks.subjects[0].title, "Math");
  assert.deepEqual(
    blanks.subjects[0].topics.map((item) => item.title),
    ["Algebra"],
  );
  assert.deepEqual(
    blanks.subjects[0].topics[0].milestones.map((item) => item.title),
    ["Proof"],
  );
});

check("suggestions are inert drafts with per-change approval", () => {
  const path = base();
  const before = JSON.stringify(path);
  const suggestions = buildPathSuggestions(path);
  assert.ok(suggestions.length > 0);
  assert.equal(JSON.stringify(path), before);

  const milestone = suggestions.find((item) => item.kind === "milestone");
  assert.ok(milestone);
  const applied = applySuggestion(path, milestone);
  assert.equal(JSON.stringify(path), before);
  assert.notEqual(JSON.stringify(applied), before);
  assert.ok(
    topic(applied, milestone.subjectId, milestone.topicId).milestones.some(
      (item) => item.title === milestone.milestoneTitle,
    ),
  );

  const note = suggestions.find((item) => item.kind === "note");
  assert.ok(note);
  const noted = applySuggestion(path, note);
  assert.equal(topic(noted, note.subjectId, note.topicId).note, note.note);
  assert.equal(topic(path, note.subjectId, note.topicId).note, "");

  // A stale draft must never overwrite a note or add a duplicate checkpoint
  // after the user has already changed that topic.
  const manuallyNoted = updateTopicDetails(path, note.subjectId, note.topicId, {
    note: "My own note.",
  });
  assert.equal(applySuggestion(manuallyNoted, note), manuallyNoted);
  const checkpointed = addMilestone(
    path,
    milestone.subjectId,
    milestone.topicId,
    "My own checkpoint",
  );
  assert.equal(applySuggestion(checkpointed, milestone), checkpointed);

  const splitSuggestion = {
    id: "manual-split",
    kind: "split",
    subjectId: "subject-c",
    topicId: "topic-pointers",
    subjectTitle: "C",
    topicTitle: "Pointers and memory",
    summary: "Split it.",
    titles: ["Pointer arithmetic", "Pass by value"],
  };
  const split = applySuggestion(path, splitSuggestion);
  assert.equal(subject(split).topics[0].title, "Pointer arithmetic");
  assert.equal(subject(split).topics[1].title, "Pass by value");

  const unknown = { ...splitSuggestion, subjectId: "missing" };
  assert.equal(applySuggestion(path, unknown), path);
});

check("undo snapshots restore path and points exactly", () => {
  const path = base();
  const snapshot = JSON.parse(JSON.stringify(path));
  const changed = completeTopic(path, "subject-web", "topic-portfolio");
  assert.equal(completionPoints(changed), 3);
  assert.equal(completionPoints(snapshot), 0);
  assert.equal(rankForPath(snapshot).id, "ash-recruit");

  const restored = JSON.parse(JSON.stringify(snapshot));
  assert.deepEqual(restored, path);
  assert.equal(completionPoints(restored), 0);

  const stack = [];
  for (let index = 0; index < 35; index += 1) {
    stack.push({ path: snapshot, label: `edit-${index}` });
    if (stack.length > MAX_PATH_HISTORY) stack.shift();
  }
  assert.equal(MAX_PATH_HISTORY, 30);
  assert.equal(stack.length, 30);
  assert.equal(stack[0].label, "edit-5");
  assert.deepEqual(stack.at(-1).path, snapshot);
});

check("clear-data defaults reset rank, points, and looks", () => {
  const reset = base();
  assert.equal(completionPoints(reset), 0);
  assert.equal(rankForPath(reset).id, "ash-recruit");
  assert.equal(DEFAULT_GROWTH.activeLook, "indigo");
  assert.equal(isLookUnlocked(DEFAULT_GROWTH.activeLook, 0), true);
});

console.log(`\n${checks} study-path checks passed.`);
