/**
 * Study-path domain model.
 *
 * Everything in this file is pure so the edit rules, rank thresholds, and
 * suggestion approval flow can be tested without a browser. Status changes and
 * completion timestamps only happen inside the explicit functions below; no
 * timer, idle signal, or activity check can call them.
 */

export type PathStatus = "planned" | "active" | "done";
export type MilestoneStatus = "planned" | "done";

export type PathMilestone = {
  id: string;
  title: string;
  status: MilestoneStatus;
  note: string;
  dueDate: string;
  completedAt: string | null;
};

export type PathTopic = {
  id: string;
  title: string;
  status: PathStatus;
  note: string;
  dueDate: string;
  completedAt: string | null;
  milestones: PathMilestone[];
};

export type PathSubject = {
  id: string;
  title: string;
  note: string;
  accent: number;
  topics: PathTopic[];
};

export type StudyPath = {
  subjects: PathSubject[];
  updatedAt: string;
};

export type Growth = {
  activeLook: LookId;
};

export type LookId = "indigo" | "ember" | "ivory" | "storm" | "dawn";

export type Rank = {
  id: string;
  name: string;
  minPoints: number;
  subtitle: string;
  motto: string;
};

export type Look = {
  id: LookId;
  name: string;
  minPoints: number;
  description: string;
};

export type PathSuggestion = {
  id: string;
  kind: "milestone" | "note" | "split";
  subjectId: string;
  topicId: string;
  subjectTitle: string;
  topicTitle: string;
  summary: string;
  milestoneTitle?: string;
  note?: string;
  titles?: string[];
};

export const DONE_TOPIC_POINTS = 3;
export const DONE_MILESTONE_POINTS = 1;
export const MAX_PATH_HISTORY = 30;

export const RANKS: Rank[] = [
  {
    id: "ash-recruit",
    name: "Ash Recruit",
    minPoints: 0,
    subtitle: "First steps, loud lungs",
    motto: "Every mountain starts as a rude little hill.",
  },
  {
    id: "ember-runner",
    name: "Ember Runner",
    minPoints: 4,
    subtitle: "The work has a pulse",
    motto: "You are not waiting for motivation. You are chasing it down.",
  },
  {
    id: "iron-tusk",
    name: "Iron Tusk",
    minPoints: 10,
    subtitle: "Hard targets, harder head",
    motto: "The mountain has started flinching first.",
  },
  {
    id: "storm-boar",
    name: "Storm Boar",
    minPoints: 20,
    subtitle: "Momentum with tusks",
    motto: "This is not a streak. It is a body of work.",
  },
  {
    id: "mountain-breaker",
    name: "Mountain Breaker",
    minPoints: 35,
    subtitle: "The path bends around you",
    motto: "You did not find a shortcut. You made the road louder.",
  },
  {
    id: "dawn-champion",
    name: "Dawn Champion",
    minPoints: 55,
    subtitle: "The long version of you",
    motto: "Still no streaks. Just a record of showing up on purpose.",
  },
];

export const LOOKS: Look[] = [
  {
    id: "indigo",
    name: "Indigo Standard",
    minPoints: 0,
    description: "The original indigo haori and quiet gold weave.",
  },
  {
    id: "ember",
    name: "Ember Haori",
    minPoints: 4,
    description: "A warmer weave for someone who keeps hitting the target.",
  },
  {
    id: "ivory",
    name: "Ivory Mask",
    minPoints: 10,
    description: "A pale, ceremonial finish earned by finishing hard things.",
  },
  {
    id: "storm",
    name: "Storm Cloak",
    minPoints: 20,
    description: "Deep teal weather for a path that refuses to stay small.",
  },
  {
    id: "dawn",
    name: "Dawn Crest",
    minPoints: 35,
    description: "Gold-edged cloth for the long, deliberate climb.",
  },
];

export const DEFAULT_LOOK_ID: LookId = "indigo";

export const DEFAULT_GROWTH: Growth = {
  activeLook: DEFAULT_LOOK_ID,
};

export const DEFAULT_PATH: StudyPath = {
  updatedAt: "2026-12-02T00:00:00.000Z",
  subjects: [
    {
      id: "subject-c",
      title: "C",
      note: "Memory, pointers, and the small details that bite.",
      accent: 0,
      topics: [
        {
          id: "topic-pointers",
          title: "Pointers and memory",
          status: "planned",
          note: "",
          dueDate: "",
          completedAt: null,
          milestones: [
            {
              id: "milestone-pointer-trace",
              title: "Trace one pointer exercise by hand",
              status: "planned",
              note: "",
              dueDate: "",
              completedAt: null,
            },
            {
              id: "milestone-pointer-explain",
              title: "Explain pass-by-value out loud",
              status: "planned",
              note: "",
              dueDate: "",
              completedAt: null,
            },
          ],
        },
        {
          id: "topic-recursion",
          title: "Recursion",
          status: "planned",
          note: "",
          dueDate: "",
          completedAt: null,
          milestones: [],
        },
      ],
    },
    {
      id: "subject-python",
      title: "Python",
      note: "Small scripts, clean loops, fewer surprises.",
      accent: 1,
      topics: [
        {
          id: "topic-list-exercises",
          title: "List exercises",
          status: "planned",
          note: "",
          dueDate: "",
          completedAt: null,
          milestones: [
            {
              id: "milestone-list-drills",
              title: "Finish five list drills",
              status: "planned",
              note: "",
              dueDate: "",
              completedAt: null,
            },
          ],
        },
        {
          id: "topic-functions",
          title: "Functions practice",
          status: "planned",
          note: "",
          dueDate: "",
          completedAt: null,
          milestones: [],
        },
      ],
    },
    {
      id: "subject-web",
      title: "Web dev",
      note: "A portfolio page that looks like it means it.",
      accent: 2,
      topics: [
        {
          id: "topic-portfolio",
          title: "Portfolio landing page",
          status: "planned",
          note: "",
          dueDate: "",
          completedAt: null,
          milestones: [
            {
              id: "milestone-portfolio-hero",
              title: "Wireframe the hero",
              status: "planned",
              note: "",
              dueDate: "",
              completedAt: null,
            },
            {
              id: "milestone-portfolio-header",
              title: "Build the responsive header",
              status: "planned",
              note: "",
              dueDate: "",
              completedAt: null,
            },
          ],
        },
      ],
    },
    {
      id: "subject-college",
      title: "College",
      note: "Coursework, revision, and the occasional panic map.",
      accent: 3,
      topics: [
        {
          id: "topic-organic",
          title: "Organic chemistry review",
          status: "planned",
          note: "",
          dueDate: "",
          completedAt: null,
          milestones: [
            {
              id: "milestone-organic-map",
              title: "Build one reaction map",
              status: "planned",
              note: "",
              dueDate: "",
              completedAt: null,
            },
            {
              id: "milestone-organic-set",
              title: "Finish a 20-question set",
              status: "planned",
              note: "",
              dueDate: "",
              completedAt: null,
            },
          ],
        },
        {
          id: "topic-exam-prep",
          title: "Exam prep",
          status: "planned",
          note: "",
          dueDate: "",
          completedAt: null,
          milestones: [],
        },
      ],
    },
    {
      id: "subject-projects",
      title: "Projects",
      note: "Things that only move when you give them a target.",
      accent: 4,
      topics: [
        {
          id: "topic-tomo-polish",
          title: "Tomo polish",
          status: "planned",
          note: "",
          dueDate: "",
          completedAt: null,
          milestones: [],
        },
      ],
    },
  ],
};

let idCounter = 0;

function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function singleLine(value: unknown, max: number): string {
  return text(value, max).replace(/\s+/g, " ");
}

function optionalId(value: unknown, prefix: string): string {
  const candidate = text(value, 120);
  return candidate || createId(prefix);
}

function pathStatus(value: unknown): PathStatus {
  return value === "active" || value === "done" ? value : "planned";
}

function milestoneStatus(value: unknown): MilestoneStatus {
  return value === "done" ? "done" : "planned";
}

function dueDate(value: unknown): string {
  const candidate = text(value, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(candidate)) return "";
  const [year, month, day] = candidate.split("-").map(Number);
  const parsed = new Date(year, month - 1, day);
  return parsed.getFullYear() === year &&
    parsed.getMonth() === month - 1 &&
    parsed.getDate() === day
    ? candidate
    : "";
}

function accent(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(4, Math.max(0, Math.round(value)));
}

function completedAt(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}

function touch(path: StudyPath): StudyPath {
  return { ...path, updatedAt: new Date().toISOString() };
}

function normalizeMilestone(value: unknown, index: number): PathMilestone {
  const raw = isRecord(value) ? value : {};
  return {
    id: optionalId(raw.id, `milestone-${index}`),
    title: singleLine(raw.title, 120),
    status: milestoneStatus(raw.status),
    note: text(raw.note, 2000),
    dueDate: dueDate(raw.dueDate),
    completedAt: completedAt(raw.completedAt),
  };
}

function normalizeTopic(value: unknown, index: number): PathTopic {
  const raw = isRecord(value) ? value : {};
  const milestones = Array.isArray(raw.milestones)
    ? raw.milestones
        .map(normalizeMilestone)
        .filter((milestone) => milestone.title.length > 0)
    : [];
  return {
    id: optionalId(raw.id, `topic-${index}`),
    title: singleLine(raw.title, 120),
    status: pathStatus(raw.status),
    note: text(raw.note, 2000),
    dueDate: dueDate(raw.dueDate),
    completedAt: completedAt(raw.completedAt),
    milestones,
  };
}

function normalizeSubject(value: unknown, index: number): PathSubject {
  const raw = isRecord(value) ? value : {};
  const topics = Array.isArray(raw.topics)
    ? raw.topics.map(normalizeTopic).filter((topic) => topic.title.length > 0)
    : [];
  return {
    id: optionalId(raw.id, `subject-${index}`),
    title: singleLine(raw.title, 80),
    note: text(raw.note, 1000),
    accent: accent(raw.accent, index % 5),
    topics,
  };
}

export function normalizePath(
  value: unknown,
  fallback: StudyPath = DEFAULT_PATH,
): StudyPath {
  if (!isRecord(value) || !Array.isArray(value.subjects)) return fallback;
  return {
    updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : new Date().toISOString(),
    subjects: value.subjects
      .map(normalizeSubject)
      .filter((subject) => subject.title.length > 0),
  };
}

export function normalizeGrowth(value: unknown): Growth {
  const raw = isRecord(value) ? value : {};
  const look = LOOKS.find((item) => item.id === raw.activeLook);
  return { activeLook: look ? look.id : DEFAULT_LOOK_ID };
}

function mapSubjects(
  path: StudyPath,
  updater: (subject: PathSubject, index: number) => PathSubject,
): StudyPath {
  let changed = false;
  const subjects = path.subjects.map((subject, index) => {
    const next = updater(subject, index);
    if (next !== subject) changed = true;
    return next;
  });
  return changed ? touch({ ...path, subjects }) : path;
}

function updateSubject(
  path: StudyPath,
  subjectId: string,
  updater: (subject: PathSubject) => PathSubject,
): StudyPath {
  return mapSubjects(path, (subject) => {
    if (subject.id !== subjectId) return subject;
    const next = updater(subject);
    return next === subject ? subject : next;
  });
}

function updateTopic(
  path: StudyPath,
  subjectId: string,
  topicId: string,
  updater: (topic: PathTopic) => PathTopic,
): StudyPath {
  return updateSubject(path, subjectId, (subject) => {
    const index = subject.topics.findIndex((topic) => topic.id === topicId);
    if (index < 0) return subject;
    const original = subject.topics[index];
    const next = updater(original);
    if (next === original) return subject;
    const topics = [...subject.topics];
    topics[index] = next;
    return { ...subject, topics };
  });
}

function updateMilestone(
  path: StudyPath,
  subjectId: string,
  topicId: string,
  milestoneId: string,
  updater: (milestone: PathMilestone) => PathMilestone,
): StudyPath {
  return updateTopic(path, subjectId, topicId, (topic) => {
    const index = topic.milestones.findIndex(
      (milestone) => milestone.id === milestoneId,
    );
    if (index < 0) return topic;
    const original = topic.milestones[index];
    const next = updater(original);
    if (next === original) return topic;
    const milestones = [...topic.milestones];
    milestones[index] = next;
    return { ...topic, milestones };
  });
}

function moveItem<T>(items: T[], index: number, direction: -1 | 1): T[] | null {
  const target = index + direction;
  if (index < 0 || target < 0 || target >= items.length) return null;
  const next = [...items];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export function addSubject(path: StudyPath, title: string): StudyPath {
  const clean = singleLine(title, 80);
  if (!clean) return path;
  const subject: PathSubject = {
    id: createId("subject"),
    title: clean,
    note: "",
    accent: path.subjects.length % 5,
    topics: [],
  };
  return touch({ ...path, subjects: [...path.subjects, subject] });
}

export function renameSubject(
  path: StudyPath,
  subjectId: string,
  title: string,
): StudyPath {
  const clean = singleLine(title, 80);
  if (!clean) return path;
  return updateSubject(path, subjectId, (subject) =>
    subject.title === clean ? subject : { ...subject, title: clean },
  );
}

export function setSubjectNote(
  path: StudyPath,
  subjectId: string,
  note: string,
): StudyPath {
  const clean = text(note, 1000);
  return updateSubject(path, subjectId, (subject) =>
    subject.note === clean ? subject : { ...subject, note: clean },
  );
}

export function moveSubject(
  path: StudyPath,
  subjectId: string,
  direction: -1 | 1,
): StudyPath {
  const index = path.subjects.findIndex((subject) => subject.id === subjectId);
  const subjects = moveItem(path.subjects, index, direction);
  return subjects ? touch({ ...path, subjects }) : path;
}

export function deleteSubject(path: StudyPath, subjectId: string): StudyPath {
  const subjects = path.subjects.filter((subject) => subject.id !== subjectId);
  return subjects.length === path.subjects.length
    ? path
    : touch({ ...path, subjects });
}

export function addTopic(
  path: StudyPath,
  subjectId: string,
  title: string,
): StudyPath {
  const clean = singleLine(title, 120);
  if (!clean) return path;
  return updateSubject(path, subjectId, (subject) => ({
    ...subject,
    topics: [
      ...subject.topics,
      {
        id: createId("topic"),
        title: clean,
        status: "planned",
        note: "",
        dueDate: "",
        completedAt: null,
        milestones: [],
      },
    ],
  }));
}

export function renameTopic(
  path: StudyPath,
  subjectId: string,
  topicId: string,
  title: string,
): StudyPath {
  const clean = singleLine(title, 120);
  if (!clean) return path;
  return updateTopic(path, subjectId, topicId, (topic) =>
    topic.title === clean ? topic : { ...topic, title: clean },
  );
}

export function updateTopicDetails(
  path: StudyPath,
  subjectId: string,
  topicId: string,
  patch: { note?: string; dueDate?: string },
): StudyPath {
  return updateTopic(path, subjectId, topicId, (topic) => {
    const note = patch.note === undefined ? topic.note : text(patch.note, 2000);
    const due = patch.dueDate === undefined ? topic.dueDate : dueDate(patch.dueDate);
    return note === topic.note && due === topic.dueDate
      ? topic
      : { ...topic, note, dueDate: due };
  });
}

export function setTopicStatus(
  path: StudyPath,
  subjectId: string,
  topicId: string,
  status: PathStatus,
  now = new Date().toISOString(),
): StudyPath {
  return updateTopic(path, subjectId, topicId, (topic) => {
    if (topic.status === status) return topic;
    return {
      ...topic,
      status,
      completedAt: status === "done" ? now : null,
    };
  });
}

export function moveTopic(
  path: StudyPath,
  subjectId: string,
  topicId: string,
  direction: -1 | 1,
): StudyPath {
  return updateSubject(path, subjectId, (subject) => {
    const index = subject.topics.findIndex((topic) => topic.id === topicId);
    const topics = moveItem(subject.topics, index, direction);
    return topics ? { ...subject, topics } : subject;
  });
}

export function deleteTopic(
  path: StudyPath,
  subjectId: string,
  topicId: string,
): StudyPath {
  return updateSubject(path, subjectId, (subject) => {
    const topics = subject.topics.filter((topic) => topic.id !== topicId);
    return topics.length === subject.topics.length ? subject : { ...subject, topics };
  });
}

function cleanSplitTitles(
  values: string[] | string,
  maxLength = 120,
): string[] {
  const list = Array.isArray(values) ? values : values.split(/\r?\n|,/);
  return list
    .map((value) => singleLine(value, maxLength))
    .filter(Boolean)
    .slice(0, 20);
}

function cloneTopic(topic: PathTopic): PathTopic {
  return {
    ...topic,
    milestones: topic.milestones.map((milestone) => ({ ...milestone })),
  };
}

/**
 * Splits a subject in place. Existing topics are divided across the new
 * subjects in their current order, so no topic or completion is duplicated.
 * The first piece keeps the original id; every piece inherits the note and gets
 * a neighboring accent.
 */
export function splitSubject(
  path: StudyPath,
  subjectId: string,
  titles: string[] | string,
): StudyPath {
  const clean = cleanSplitTitles(titles, 80);
  if (clean.length < 2) return path;
  const index = path.subjects.findIndex((subject) => subject.id === subjectId);
  if (index < 0) return path;
  const original = path.subjects[index];
  const topicsByPiece: PathTopic[][] = clean.map(() => []);
  original.topics.forEach((topic, topicIndex) => {
    const pieceIndex = Math.min(
      clean.length - 1,
      Math.floor((topicIndex * clean.length) / original.topics.length),
    );
    topicsByPiece[pieceIndex].push(cloneTopic(topic));
  });
  const pieces: PathSubject[] = clean.map((title, pieceIndex) => ({
    id: pieceIndex === 0 ? original.id : createId("subject"),
    title,
    note: original.note,
    accent: (original.accent + pieceIndex) % 5,
    topics: topicsByPiece[pieceIndex],
  }));
  const subjects = [
    ...path.subjects.slice(0, index),
    ...pieces,
    ...path.subjects.slice(index + 1),
  ];
  return touch({ ...path, subjects });
}

/**
 * Splits a topic in place. The pieces inherit the original status, note, and
 * due date; the original milestone history stays on the first piece so a split
 * never erases prior work.
 */
export function splitTopic(
  path: StudyPath,
  subjectId: string,
  topicId: string,
  titles: string[] | string,
  now = new Date().toISOString(),
): StudyPath {
  const clean = cleanSplitTitles(titles);
  if (clean.length < 2) return path;
  return updateSubject(path, subjectId, (subject) => {
    const index = subject.topics.findIndex((topic) => topic.id === topicId);
    if (index < 0) return subject;
    const original = subject.topics[index];
    const pieces: PathTopic[] = clean.map((title, pieceIndex) => ({
      id: createId("topic"),
      title,
      status: original.status,
      note: original.note,
      dueDate: original.dueDate,
      completedAt:
        original.status === "done" ? original.completedAt ?? now : null,
      milestones:
        pieceIndex === 0
          ? original.milestones.map((milestone) => ({ ...milestone }))
          : [],
    }));
    const topics = [
      ...subject.topics.slice(0, index),
      ...pieces,
      ...subject.topics.slice(index + 1),
    ];
    return { ...subject, topics };
  });
}

export function addMilestone(
  path: StudyPath,
  subjectId: string,
  topicId: string,
  title: string,
): StudyPath {
  const clean = singleLine(title, 120);
  if (!clean) return path;
  return updateTopic(path, subjectId, topicId, (topic) => ({
    ...topic,
    milestones: [
      ...topic.milestones,
      {
        id: createId("milestone"),
        title: clean,
        status: "planned",
        note: "",
        dueDate: "",
        completedAt: null,
      },
    ],
  }));
}

export function renameMilestone(
  path: StudyPath,
  subjectId: string,
  topicId: string,
  milestoneId: string,
  title: string,
): StudyPath {
  const clean = singleLine(title, 120);
  if (!clean) return path;
  return updateMilestone(path, subjectId, topicId, milestoneId, (milestone) =>
    milestone.title === clean ? milestone : { ...milestone, title: clean },
  );
}

export function setMilestoneStatus(
  path: StudyPath,
  subjectId: string,
  topicId: string,
  milestoneId: string,
  done: boolean,
  now = new Date().toISOString(),
): StudyPath {
  return updateMilestone(path, subjectId, topicId, milestoneId, (milestone) => {
    const status: MilestoneStatus = done ? "done" : "planned";
    if (milestone.status === status) return milestone;
    return {
      ...milestone,
      status,
      completedAt: done ? now : null,
    };
  });
}

export function moveMilestone(
  path: StudyPath,
  subjectId: string,
  topicId: string,
  milestoneId: string,
  direction: -1 | 1,
): StudyPath {
  return updateTopic(path, subjectId, topicId, (topic) => {
    const index = topic.milestones.findIndex(
      (milestone) => milestone.id === milestoneId,
    );
    const milestones = moveItem(topic.milestones, index, direction);
    return milestones ? { ...topic, milestones } : topic;
  });
}

export function deleteMilestone(
  path: StudyPath,
  subjectId: string,
  topicId: string,
  milestoneId: string,
): StudyPath {
  return updateTopic(path, subjectId, topicId, (topic) => {
    const milestones = topic.milestones.filter(
      (milestone) => milestone.id !== milestoneId,
    );
    return milestones.length === topic.milestones.length
      ? topic
      : { ...topic, milestones };
  });
}

export function splitMilestone(
  path: StudyPath,
  subjectId: string,
  topicId: string,
  milestoneId: string,
  titles: string[] | string,
  now = new Date().toISOString(),
): StudyPath {
  const clean = cleanSplitTitles(titles);
  if (clean.length < 2) return path;
  return updateTopic(path, subjectId, topicId, (topic) => {
    const index = topic.milestones.findIndex(
      (milestone) => milestone.id === milestoneId,
    );
    if (index < 0) return topic;
    const original = topic.milestones[index];
    const pieces: PathMilestone[] = clean.map((title) => ({
      id: createId("milestone"),
      title,
      status: original.status,
      note: original.note,
      dueDate: original.dueDate,
      completedAt:
        original.status === "done" ? original.completedAt ?? now : null,
    }));
    const milestones = [
      ...topic.milestones.slice(0, index),
      ...pieces,
      ...topic.milestones.slice(index + 1),
    ];
    return { ...topic, milestones };
  });
}

export function completionPoints(path: StudyPath): number {
  let points = 0;
  for (const subject of path.subjects) {
    for (const topic of subject.topics) {
      if (topic.status === "done") points += DONE_TOPIC_POINTS;
      for (const milestone of topic.milestones) {
        if (milestone.status === "done") points += DONE_MILESTONE_POINTS;
      }
    }
  }
  return points;
}

export function rankForPoints(points: number): Rank {
  const safe = Math.max(0, points);
  let current = RANKS[0];
  for (const rank of RANKS) {
    if (safe >= rank.minPoints) current = rank;
  }
  return current;
}

export function rankForPath(path: StudyPath): Rank {
  return rankForPoints(completionPoints(path));
}

export function nextRankProgress(points: number): {
  next: Rank | null;
  progress: number;
  pointsToNext: number;
} {
  const current = rankForPoints(points);
  const index = RANKS.findIndex((rank) => rank.id === current.id);
  const next = RANKS[index + 1] ?? null;
  if (!next) return { next: null, progress: 1, pointsToNext: 0 };
  const span = Math.max(1, next.minPoints - current.minPoints);
  const progress = Math.min(1, Math.max(0, (points - current.minPoints) / span));
  return { next, progress, pointsToNext: Math.max(0, next.minPoints - points) };
}

export function isLookUnlocked(lookId: LookId, points: number): boolean {
  const look = LOOKS.find((item) => item.id === lookId);
  return Boolean(look && Math.max(0, points) >= look.minPoints);
}

export function unlockedLooks(points: number): Look[] {
  return LOOKS.filter((look) => Math.max(0, points) >= look.minPoints);
}

export function pathStats(path: StudyPath): {
  subjects: number;
  topics: number;
  doneTopics: number;
  milestones: number;
  doneMilestones: number;
} {
  let topics = 0;
  let doneTopics = 0;
  let milestones = 0;
  let doneMilestones = 0;
  for (const subject of path.subjects) {
    topics += subject.topics.length;
    for (const topic of subject.topics) {
      if (topic.status === "done") doneTopics += 1;
      milestones += topic.milestones.length;
      doneMilestones += topic.milestones.filter(
        (milestone) => milestone.status === "done",
      ).length;
    }
  }
  return {
    subjects: path.subjects.length,
    topics,
    doneTopics,
    milestones,
    doneMilestones,
  };
}

function splitTitleHint(title: string): string[] | null {
  if (title.length < 24) return null;
  const parts = title
    .split(/\s+(?:and|&|\/)\s+/i)
    .map((part) => singleLine(part, 120))
    .filter((part) => part.length >= 3);
  return parts.length >= 2 ? parts : null;
}

/**
 * Local, deterministic proposal drafts. This is deliberately not an AI call:
 * it demonstrates the inert-suggestion flow that a future cloud assistant can
 * feed. Nothing here changes the path.
 */
export function buildPathSuggestions(path: StudyPath): PathSuggestion[] {
  const suggestions: PathSuggestion[] = [];
  for (const subject of path.subjects) {
    for (const topic of subject.topics) {
      if (topic.status === "done") continue;

      if (topic.milestones.length === 0) {
        suggestions.push({
          id: `suggestion-${topic.id}-milestone`,
          kind: "milestone",
          subjectId: subject.id,
          topicId: topic.id,
          subjectTitle: subject.title,
          topicTitle: topic.title,
          summary: `Add a first checkpoint: "Finish one small piece of ${topic.title}".`,
          milestoneTitle: `Finish one small piece of ${topic.title}`,
        });
      }

      if (!topic.note) {
        suggestions.push({
          id: `suggestion-${topic.id}-note`,
          kind: "note",
          subjectId: subject.id,
          topicId: topic.id,
          subjectTitle: subject.title,
          topicTitle: topic.title,
          summary: `Write down the next concrete action for ${topic.title}.`,
          note: `Next action: decide the smallest honest first step for ${topic.title}.`,
        });
      }

      const parts = splitTitleHint(topic.title);
      if (parts) {
        suggestions.push({
          id: `suggestion-${topic.id}-split`,
          kind: "split",
          subjectId: subject.id,
          topicId: topic.id,
          subjectTitle: subject.title,
          topicTitle: topic.title,
          summary: `Split this broad topic into: ${parts.join(" · ")}.`,
          titles: parts,
        });
      }

      if (suggestions.length >= 8) return suggestions;
    }
  }
  return suggestions;
}

function findTopic(
  path: StudyPath,
  subjectId: string,
  topicId: string,
): { subject: PathSubject; topic: PathTopic } | null {
  const subject = path.subjects.find((item) => item.id === subjectId);
  const topic = subject?.topics.find((item) => item.id === topicId);
  return subject && topic ? { subject, topic } : null;
}

/**
 * Applies one approved suggestion. The caller decides when this runs; merely
 * generating suggestions never touches the path.
 */
export function applySuggestion(
  path: StudyPath,
  suggestion: PathSuggestion,
  now = new Date().toISOString(),
): StudyPath {
  const target = findTopic(path, suggestion.subjectId, suggestion.topicId);
  if (!target) return path;

  if (suggestion.kind === "milestone") {
    if (target.topic.milestones.length > 0) return path;
    return addMilestone(
      path,
      suggestion.subjectId,
      suggestion.topicId,
      suggestion.milestoneTitle ?? "",
    );
  }

  if (suggestion.kind === "note") {
    if (target.topic.note) return path;
    const note = text(suggestion.note, 2000);
    if (!note) return path;
    return updateTopicDetails(
      path,
      suggestion.subjectId,
      suggestion.topicId,
      { note },
    );
  }

  if (suggestion.kind === "split") {
    return splitTopic(
      path,
      suggestion.subjectId,
      suggestion.topicId,
      suggestion.titles ?? [],
      now,
    );
  }

  return path;
}
