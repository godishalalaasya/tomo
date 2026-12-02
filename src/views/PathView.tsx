import { useEffect, useState, type FormEvent } from "react";
import type {
  Growth,
  PathMilestone,
  PathStatus,
  PathSuggestion,
  PathSubject,
  PathTopic,
  StudyPath,
} from "../path/model";
import {
  LOOKS,
  completionPoints,
  isLookUnlocked,
  nextRankProgress,
  pathStats,
  rankForPoints,
} from "../path/model";
import { BoarMark } from "../components/BoarMark";
import { Icon } from "../components/Icon";

const STATUS_OPTIONS: { id: PathStatus; label: string }[] = [
  { id: "planned", label: "Planned" },
  { id: "active", label: "Active" },
  { id: "done", label: "Done" },
];

type EditTarget =
  | { kind: "subject"; id: string; value: string }
  | { kind: "topic"; subjectId: string; id: string; value: string }
  | {
      kind: "milestone";
      subjectId: string;
      topicId: string;
      id: string;
      value: string;
    };

type SplitTarget =
  | { kind: "subject"; subjectId: string }
  | { kind: "topic"; subjectId: string; topicId: string }
  | {
      kind: "milestone";
      subjectId: string;
      topicId: string;
      milestoneId: string;
    };

function QuickAdd({
  label,
  placeholder,
  onAdd,
}: {
  label: string;
  placeholder: string;
  onAdd: (value: string) => void;
}) {
  const [value, setValue] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = value.trim();
    if (!clean) return;
    onAdd(clean);
    setValue("");
  }

  return (
    <form className="path-quick-add" onSubmit={submit}>
      <input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
        maxLength={120}
      />
      <button
        type="submit"
        className="button button--ghost button--icon button--small"
        aria-label={label}
      >
        <Icon name="plus" size={15} />
      </button>
    </form>
  );
}

function InlineEditor({
  value,
  label,
  onChange,
  onSave,
  onCancel,
}: {
  value: string;
  label: string;
  onChange: (value: string) => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave();
  }

  return (
    <form className="path-inline-edit" onSubmit={submit}>
      <input
        autoFocus
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={label}
        maxLength={120}
      />
      <button type="submit" className="button button--primary button--small">
        Save
      </button>
      <button
        type="button"
        className="button button--ghost button--small"
        onClick={onCancel}
      >
        Cancel
      </button>
    </form>
  );
}

function SplitForm({
  label,
  hint = "one piece per line or comma-separated",
  onSubmit,
  onCancel,
}: {
  label: string;
  hint?: string;
  onSubmit: (titles: string[]) => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const titles = value
      .split(/\r?\n|,/)
      .map((item) => item.trim())
      .filter(Boolean);
    if (titles.length < 2) return;
    onSubmit(titles);
  }

  return (
    <form className="path-split-form" onSubmit={submit}>
      <label>
        <span>{label} — {hint}.</span>
        <textarea
          autoFocus
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={"First smaller piece\nSecond smaller piece"}
          rows={3}
          aria-label={label}
        />
      </label>
      <div className="path-split-form__actions">
        <button
          type="submit"
          className="button button--primary button--small"
          disabled={
            value
              .split(/\r?\n|,/)
              .map((item) => item.trim())
              .filter(Boolean).length < 2
          }
        >
          Split
        </button>
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

function TopicDetailsForm({
  topic,
  onSave,
}: {
  topic: PathTopic;
  onSave: (patch: { note: string; dueDate: string }) => void;
}) {
  const [note, setNote] = useState(topic.note);
  const [due, setDue] = useState(topic.dueDate);

  useEffect(() => {
    setNote(topic.note);
    setDue(topic.dueDate);
  }, [topic.id, topic.note, topic.dueDate]);

  return (
    <form
      className="path-topic-details"
      onSubmit={(event) => {
        event.preventDefault();
        onSave({ note, dueDate: due });
      }}
    >
      <label>
        <span>Notes</span>
        <textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="What matters here? Keep it short and useful."
          rows={3}
          maxLength={2000}
        />
      </label>
      <label>
        <span>Due date</span>
        <input
          type="date"
          value={due}
          onChange={(event) => setDue(event.target.value)}
        />
      </label>
      <button type="submit" className="button button--ghost button--small">
        Save details
      </button>
    </form>
  );
}

export function PathView({
  path,
  growth,
  suggestions,
  undoCount,
  onUndo,
  onAddSubject,
  onRenameSubject,
  onMoveSubject,
  onSplitSubject,
  onDeleteSubject,
  onAddTopic,
  onRenameTopic,
  onUpdateTopic,
  onStatusTopic,
  onMoveTopic,
  onDeleteTopic,
  onSplitTopic,
  onAddMilestone,
  onRenameMilestone,
  onStatusMilestone,
  onMoveMilestone,
  onDeleteMilestone,
  onSplitMilestone,
  onSelectLook,
  onGenerateSuggestions,
  onAcceptSuggestion,
  onRejectSuggestion,
}: {
  path: StudyPath;
  growth: Growth;
  suggestions: PathSuggestion[];
  undoCount: number;
  onUndo: () => void;
  onAddSubject: (title: string) => void;
  onRenameSubject: (id: string, title: string) => void;
  onMoveSubject: (id: string, direction: -1 | 1) => void;
  onSplitSubject: (id: string, titles: string[]) => void;
  onDeleteSubject: (id: string) => void;
  onAddTopic: (subjectId: string, title: string) => void;
  onRenameTopic: (subjectId: string, topicId: string, title: string) => void;
  onUpdateTopic: (
    subjectId: string,
    topicId: string,
    patch: { note?: string; dueDate?: string },
  ) => void;
  onStatusTopic: (
    subjectId: string,
    topicId: string,
    status: PathStatus,
  ) => void;
  onMoveTopic: (
    subjectId: string,
    topicId: string,
    direction: -1 | 1,
  ) => void;
  onDeleteTopic: (subjectId: string, topicId: string) => void;
  onSplitTopic: (subjectId: string, topicId: string, titles: string[]) => void;
  onAddMilestone: (subjectId: string, topicId: string, title: string) => void;
  onRenameMilestone: (
    subjectId: string,
    topicId: string,
    milestoneId: string,
    title: string,
  ) => void;
  onStatusMilestone: (
    subjectId: string,
    topicId: string,
    milestoneId: string,
    done: boolean,
  ) => void;
  onMoveMilestone: (
    subjectId: string,
    topicId: string,
    milestoneId: string,
    direction: -1 | 1,
  ) => void;
  onDeleteMilestone: (
    subjectId: string,
    topicId: string,
    milestoneId: string,
  ) => void;
  onSplitMilestone: (
    subjectId: string,
    topicId: string,
    milestoneId: string,
    titles: string[],
  ) => void;
  onSelectLook: (lookId: Growth["activeLook"]) => void;
  onGenerateSuggestions: () => void;
  onAcceptSuggestion: (suggestion: PathSuggestion) => void;
  onRejectSuggestion: (suggestionId: string) => void;
}) {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(
    path.subjects[0]?.id ?? null,
  );
  const [editing, setEditing] = useState<EditTarget | null>(null);
  const [splitTarget, setSplitTarget] = useState<SplitTarget | null>(null);
  const [expandedTopicId, setExpandedTopicId] = useState<string | null>(null);

  useEffect(() => {
    if (
      selectedSubjectId &&
      path.subjects.some((subject) => subject.id === selectedSubjectId)
    ) {
      return;
    }
    setSelectedSubjectId(path.subjects[0]?.id ?? null);
    setEditing(null);
    setSplitTarget(null);
  }, [path.subjects, selectedSubjectId]);

  const selectedSubject =
    path.subjects.find((subject) => subject.id === selectedSubjectId) ?? null;

  const points = completionPoints(path);
  const rank = rankForPoints(points);
  const progress = nextRankProgress(points);
  const stats = pathStats(path);

  function selectSubject(subjectId: string) {
    setSelectedSubjectId(subjectId);
    setEditing(null);
    setSplitTarget(null);
    setExpandedTopicId(null);
  }

  function saveEditing() {
    if (!editing) return;
    const value = editing.value.trim();
    if (!value) return;
    if (editing.kind === "subject") {
      onRenameSubject(editing.id, value);
    } else if (editing.kind === "topic") {
      onRenameTopic(editing.subjectId, editing.id, value);
    } else {
      onRenameMilestone(
        editing.subjectId,
        editing.topicId,
        editing.id,
        value,
      );
    }
    setEditing(null);
  }

  function renderSubject(subject: PathSubject, index: number) {
    const active = subject.id === selectedSubjectId;
    return (
      <div
        key={subject.id}
        className={`path-subject ${active ? "is-active" : ""}`}
      >
        <button
          type="button"
          className="path-subject__select"
          onClick={() => selectSubject(subject.id)}
          aria-current={active ? "true" : undefined}
        >
          <span
            className={`path-subject__dot path-accent-${subject.accent}`}
            aria-hidden="true"
          />
          <span className="path-subject__copy">
            <strong>{subject.title}</strong>
            <small>
              {subject.topics.length}{" "}
              {subject.topics.length === 1 ? "topic" : "topics"}
            </small>
          </span>
        </button>
        <div className="path-mini-actions">
          <button
            type="button"
            className="path-mini-button"
            aria-label={`Move ${subject.title} up`}
            title="Move up"
            disabled={index === 0}
            onClick={() => onMoveSubject(subject.id, -1)}
          >
            <Icon name="arrow-up" size={13} />
          </button>
          <button
            type="button"
            className="path-mini-button"
            aria-label={`Move ${subject.title} down`}
            title="Move down"
            disabled={index === path.subjects.length - 1}
            onClick={() => onMoveSubject(subject.id, 1)}
          >
            <Icon name="arrow-down" size={13} />
          </button>
          <button
            type="button"
            className="path-mini-button"
            aria-label={`Rename ${subject.title}`}
            title="Rename"
            onClick={() => {
              setSelectedSubjectId(subject.id);
              setSplitTarget(null);
              setEditing({
                kind: "subject",
                id: subject.id,
                value: subject.title,
              });
            }}
          >
            <Icon name="pencil" size={13} />
          </button>
          <button
            type="button"
            className="path-mini-button"
            aria-label={`Split ${subject.title}`}
            title="Split into smaller subjects"
            onClick={() => {
              setSelectedSubjectId(subject.id);
              setEditing(null);
              setExpandedTopicId(null);
              setSplitTarget({ kind: "subject", subjectId: subject.id });
            }}
          >
            <Icon name="split" size={13} />
          </button>
          <button
            type="button"
            className="path-mini-button path-mini-button--danger"
            aria-label={`Delete ${subject.title}`}
            title="Delete"
            onClick={() => {
              if (
                window.confirm(
                  `Delete "${subject.title}" and everything inside it? Undo will bring it back.`,
                )
              ) {
                onDeleteSubject(subject.id);
              }
            }}
          >
            <Icon name="trash" size={13} />
          </button>
        </div>
      </div>
    );
  }

  function renderMilestone(
    subject: PathSubject,
    topic: PathTopic,
    milestone: PathMilestone,
    index: number,
  ) {
    const done = milestone.status === "done";
    const isEditing =
      editing?.kind === "milestone" && editing.id === milestone.id;
    const isSplitting =
      splitTarget?.kind === "milestone" &&
      splitTarget.milestoneId === milestone.id;

    return (
      <div key={milestone.id} className="path-milestone-wrap">
        <div className={`path-milestone ${done ? "is-done" : ""}`}>
          <button
            type="button"
            className="path-milestone__check"
            aria-label={
              done
                ? `Mark ${milestone.title} planned`
                : `Mark ${milestone.title} complete`
            }
            onClick={() =>
              onStatusMilestone(subject.id, topic.id, milestone.id, !done)
            }
          >
            {done ? <Icon name="check" size={12} /> : null}
          </button>
          <div className="path-milestone__body">
            {isEditing ? (
              <InlineEditor
                value={editing.value}
                label="Milestone title"
                onChange={(value) => setEditing({ ...editing, value })}
                onSave={saveEditing}
                onCancel={() => setEditing(null)}
              />
            ) : (
              <span>{milestone.title}</span>
            )}
            {milestone.completedAt ? (
              <small>
                completed{" "}
                {new Intl.DateTimeFormat("en-GB", {
                  day: "numeric",
                  month: "short",
                }).format(new Date(milestone.completedAt))}
              </small>
            ) : null}
          </div>
          <div className="path-mini-actions">
            <button
              type="button"
              className="path-mini-button"
              aria-label={`Move ${milestone.title} up`}
              title="Move up"
              disabled={index === 0}
              onClick={() =>
                onMoveMilestone(subject.id, topic.id, milestone.id, -1)
              }
            >
              <Icon name="arrow-up" size={12} />
            </button>
            <button
              type="button"
              className="path-mini-button"
              aria-label={`Move ${milestone.title} down`}
              title="Move down"
              disabled={index === topic.milestones.length - 1}
              onClick={() =>
                onMoveMilestone(subject.id, topic.id, milestone.id, 1)
              }
            >
              <Icon name="arrow-down" size={12} />
            </button>
            <button
              type="button"
              className="path-mini-button"
              aria-label={`Rename ${milestone.title}`}
              title="Rename"
              onClick={() =>
                setEditing({
                  kind: "milestone",
                  subjectId: subject.id,
                  topicId: topic.id,
                  id: milestone.id,
                  value: milestone.title,
                })
              }
            >
              <Icon name="pencil" size={12} />
            </button>
            <button
              type="button"
              className="path-mini-button"
              aria-label={`Split ${milestone.title}`}
              title="Split into smaller pieces"
              onClick={() =>
                setSplitTarget({
                  kind: "milestone",
                  subjectId: subject.id,
                  topicId: topic.id,
                  milestoneId: milestone.id,
                })
              }
            >
              <Icon name="split" size={12} />
            </button>
            <button
              type="button"
              className="path-mini-button path-mini-button--danger"
              aria-label={`Delete ${milestone.title}`}
              title="Delete"
              onClick={() =>
                onDeleteMilestone(subject.id, topic.id, milestone.id)
              }
            >
              <Icon name="trash" size={12} />
            </button>
          </div>
        </div>
        {isSplitting ? (
          <SplitForm
            label={`Split "${milestone.title}"`}
            onSubmit={(titles) => {
              onSplitMilestone(
                subject.id,
                topic.id,
                milestone.id,
                titles,
              );
              setSplitTarget(null);
            }}
            onCancel={() => setSplitTarget(null)}
          />
        ) : null}
      </div>
    );
  }

  function renderTopic(subject: PathSubject, topic: PathTopic, index: number) {
    const done = topic.status === "done";
    const isEditing = editing?.kind === "topic" && editing.id === topic.id;
    const isSplitting =
      splitTarget?.kind === "topic" && splitTarget.topicId === topic.id;
    const expanded = expandedTopicId === topic.id;
    const milestonesDone = topic.milestones.filter(
      (milestone) => milestone.status === "done",
    ).length;

    return (
      <article
        key={topic.id}
        className={`path-topic ${done ? "is-done" : ""}`}
      >
        <div className="path-topic__head">
          <div className="path-topic__title">
            <span
              className={`path-status-dot is-${topic.status}`}
              aria-hidden="true"
            />
            {isEditing ? (
              <InlineEditor
                value={editing.value}
                label="Topic title"
                onChange={(value) => setEditing({ ...editing, value })}
                onSave={saveEditing}
                onCancel={() => setEditing(null)}
              />
            ) : (
              <div>
                <h3>{topic.title}</h3>
                <span className="path-topic__meta">
                  {topic.dueDate ? (
                    <>
                      <Icon name="calendar" size={12} />
                      {topic.dueDate}
                    </>
                  ) : (
                    "No due date"
                  )}
                  <span>·</span>
                  {milestonesDone}/{topic.milestones.length} milestones
                </span>
              </div>
            )}
          </div>
          <div className="path-mini-actions">
            <button
              type="button"
              className="path-mini-button"
              aria-label={`Move ${topic.title} up`}
              title="Move up"
              disabled={index === 0}
              onClick={() => onMoveTopic(subject.id, topic.id, -1)}
            >
              <Icon name="arrow-up" size={13} />
            </button>
            <button
              type="button"
              className="path-mini-button"
              aria-label={`Move ${topic.title} down`}
              title="Move down"
              disabled={index === subject.topics.length - 1}
              onClick={() => onMoveTopic(subject.id, topic.id, 1)}
            >
              <Icon name="arrow-down" size={13} />
            </button>
            <button
              type="button"
              className="path-mini-button"
              aria-label={`Rename ${topic.title}`}
              title="Rename"
              onClick={() =>
                setEditing({
                  kind: "topic",
                  subjectId: subject.id,
                  id: topic.id,
                  value: topic.title,
                })
              }
            >
              <Icon name="pencil" size={13} />
            </button>
            <button
              type="button"
              className="path-mini-button"
              aria-label={`Split ${topic.title}`}
              title="Split into smaller topics"
              onClick={() => {
                setSplitTarget({
                  kind: "topic",
                  subjectId: subject.id,
                  topicId: topic.id,
                });
                setExpandedTopicId(null);
              }}
            >
              <Icon name="split" size={13} />
            </button>
            <button
              type="button"
              className="path-mini-button path-mini-button--danger"
              aria-label={`Delete ${topic.title}`}
              title="Delete"
              onClick={() => {
                if (
                  window.confirm(
                    `Delete "${topic.title}" and its milestones? Undo will bring it back.`,
                  )
                ) {
                  onDeleteTopic(subject.id, topic.id);
                }
              }}
            >
              <Icon name="trash" size={13} />
            </button>
          </div>
        </div>

        <div className="path-status-tabs" role="group" aria-label={`Status for ${topic.title}`}>
          {STATUS_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              className={topic.status === option.id ? "is-active" : ""}
              aria-pressed={topic.status === option.id}
              onClick={() => onStatusTopic(subject.id, topic.id, option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>

        {topic.note ? <p className="path-topic__note">{topic.note}</p> : null}

        <button
          type="button"
          className="path-topic__details-toggle"
          onClick={() => setExpandedTopicId(expanded ? null : topic.id)}
          aria-expanded={expanded}
        >
          <Icon name="pencil" size={13} />
          {expanded ? "Hide notes & due date" : "Notes & due date"}
        </button>

        {expanded ? (
          <TopicDetailsForm
            topic={topic}
            onSave={(patch) => {
              onUpdateTopic(subject.id, topic.id, patch);
              setExpandedTopicId(null);
            }}
          />
        ) : null}

        {isSplitting ? (
          <SplitForm
            label={`Split "${topic.title}"`}
            onSubmit={(titles) => {
              onSplitTopic(subject.id, topic.id, titles);
              setSplitTarget(null);
            }}
            onCancel={() => setSplitTarget(null)}
          />
        ) : null}

        <div className="path-milestones">
          <div className="path-milestones__head">
            <span>Milestones</span>
            <small>
              {milestonesDone}/{topic.milestones.length}
            </small>
          </div>
          {topic.milestones.length === 0 ? (
            <p className="path-milestones__empty">
              No checkpoints yet. Add one small, finishable step.
            </p>
          ) : (
            topic.milestones.map((milestone, milestoneIndex) =>
              renderMilestone(subject, topic, milestone, milestoneIndex),
            )
          )}
          <QuickAdd
            label={`Add milestone to ${topic.title}`}
            placeholder="Add a milestone..."
            onAdd={(title) => onAddMilestone(subject.id, topic.id, title)}
          />
        </div>
      </article>
    );
  }

  return (
    <div className="page page--path">
      <header className="page-header">
        <div>
          <span className="eyebrow">STUDY PATH</span>
          <h1>
            Your path. <em>Your rules.</em>
          </h1>
          <p className="page-subtitle">
            Subjects, topics, and milestones stay under your hand. Nothing
            moves unless you move it.
          </p>
        </div>
        <button
          type="button"
          className="button button--ghost"
          onClick={onUndo}
          disabled={undoCount === 0}
          title="Undo the last path change (Ctrl/Cmd+Z)"
        >
          <Icon name="undo" size={16} />
          Undo{undoCount ? ` (${undoCount})` : ""}
        </button>
      </header>

      <section className="rank-banner">
        <span className="rank-banner__mark">
          <BoarMark size={46} />
        </span>
        <div className="rank-banner__identity">
          <span className="eyebrow">CURRENT RANK</span>
          <h2>{rank.name}</h2>
          <p>{rank.motto}</p>
        </div>
        <div className="rank-banner__progress">
          <div className="rank-banner__line">
            <span>{points} points</span>
            <span>
              {progress.next
                ? `${progress.pointsToNext} to ${progress.next.name}`
                : "Top rank reached"}
            </span>
          </div>
          <div className="progress-bar" aria-hidden="true">
            <span style={{ width: `${Math.round(progress.progress * 100)}%` }} />
          </div>
          <small>
            {stats.doneTopics}/{stats.topics} topics ·{" "}
            {stats.doneMilestones}/{stats.milestones} milestones · rank never
            decays from a missed day
          </small>
        </div>
      </section>

      <div className="path-layout">
        <aside className="panel path-subjects-panel">
          <div className="panel__header">
            <div>
              <span className="eyebrow">SUBJECTS</span>
              <h2>Study map</h2>
            </div>
            <span className="count-badge">{path.subjects.length}</span>
          </div>
          <div className="path-subject-list">
            {path.subjects.length === 0 ? (
              <p className="path-empty">
                No subjects yet. Add the first one and give it a target.
              </p>
            ) : (
              path.subjects.map(renderSubject)
            )}
          </div>
          <QuickAdd
            label="Add subject"
            placeholder="Add a subject..."
            onAdd={onAddSubject}
          />
          <div className="path-subjects-note">
            <Icon name="shield" size={15} />
            <p>Order and names are yours. Reorder with the arrows.</p>
          </div>
        </aside>

        <div className="path-main">
          {selectedSubject ? (
            <section className="panel path-detail-panel">
              <div className="panel__header">
                <div className="path-detail__heading">
                  <span className="eyebrow">SUBJECT</span>
                  {editing?.kind === "subject" &&
                  editing.id === selectedSubject.id ? (
                    <InlineEditor
                      value={editing.value}
                      label="Subject title"
                      onChange={(value) => setEditing({ ...editing, value })}
                      onSave={saveEditing}
                      onCancel={() => setEditing(null)}
                    />
                  ) : (
                    <h2>{selectedSubject.title}</h2>
                  )}
                  {selectedSubject.note ? (
                    <p>{selectedSubject.note}</p>
                  ) : null}
                </div>
                <span className="count-badge">
                  {selectedSubject.topics.length}{" "}
                  {selectedSubject.topics.length === 1 ? "topic" : "topics"}
                </span>
              </div>

              {splitTarget?.kind === "subject" &&
              splitTarget.subjectId === selectedSubject.id ? (
                <SplitForm
                  label={`Split "${selectedSubject.title}"`}
                  hint="one subject per line; existing topics are divided across them in order"
                  onSubmit={(titles) => {
                    onSplitSubject(selectedSubject.id, titles);
                    setSplitTarget(null);
                  }}
                  onCancel={() => setSplitTarget(null)}
                />
              ) : null}

              <div className="path-topic-list">
                {selectedSubject.topics.length === 0 ? (
                  <div className="path-empty path-empty--panel">
                    <Icon name="target" size={22} />
                    <p>
                      No topics in this subject yet. Add one, then break it into
                      honest checkpoints.
                    </p>
                  </div>
                ) : (
                  selectedSubject.topics.map((topic, index) =>
                    renderTopic(selectedSubject, topic, index),
                  )
                )}
              </div>

              <QuickAdd
                label="Add topic"
                placeholder={`Add a topic to ${selectedSubject.title}...`}
                onAdd={(title) => onAddTopic(selectedSubject.id, title)}
              />
            </section>
          ) : (
            <section className="panel path-detail-panel">
              <div className="path-empty path-empty--panel">
                <Icon name="map" size={26} />
                <p>Create a subject to start your study path. One clear target.</p>
              </div>
            </section>
          )}

          <section className="panel suggestions-panel">
            <div className="panel__header">
              <div>
                <span className="eyebrow">PROPOSALS</span>
                <h2>Tomo's suggestions</h2>
              </div>
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={onGenerateSuggestions}
              >
                <Icon name="spark" size={14} />
                Ask for ideas
              </button>
            </div>
            <p className="suggestions-panel__note">
              Local drafts only in this build. Nothing sent anywhere, and
              nothing changes until you approve each one.
            </p>
            {suggestions.length === 0 ? (
              <div className="suggestions-empty">
                <Icon name="leaf" size={18} />
                <p>No pending proposals. Ask for ideas when you want a nudge.</p>
              </div>
            ) : (
              <div className="suggestion-list">
                {suggestions.map((suggestion) => (
                  <article
                    key={suggestion.id}
                    className="suggestion-card"
                  >
                    <span className="suggestion-card__kind">
                      {suggestion.kind}
                    </span>
                    <div className="suggestion-card__body">
                      <span className="suggestion-card__path">
                        {suggestion.subjectTitle} / {suggestion.topicTitle}
                      </span>
                      <p>{suggestion.summary}</p>
                    </div>
                    <div className="suggestion-card__actions">
                      <button
                        type="button"
                        className="button button--primary button--small"
                        onClick={() => onAcceptSuggestion(suggestion)}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() => onRejectSuggestion(suggestion.id)}
                      >
                        Reject
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="panel looks-panel">
            <div className="panel__header">
              <div>
                <span className="eyebrow">GROWTH</span>
                <h2>Original looks</h2>
              </div>
              <span className="looks-panel__points">{points} pts</span>
            </div>
            <div className="look-grid">
              {LOOKS.map((look) => {
                const unlocked = isLookUnlocked(look.id, points);
                const active = growth.activeLook === look.id;
                return (
                  <button
                    key={look.id}
                    type="button"
                    className={`look-card look-card--${look.id} ${
                      active ? "is-active" : ""
                    } ${unlocked ? "" : "is-locked"}`}
                    disabled={!unlocked}
                    onClick={() => onSelectLook(look.id)}
                    aria-pressed={active}
                  >
                    <span className="look-card__swatch" aria-hidden="true" />
                    <strong>{look.name}</strong>
                    <small>
                      {unlocked
                        ? look.description
                        : `${look.minPoints} points to unlock`}
                    </small>
                    <span className="look-card__state">
                      {active ? "Worn" : unlocked ? "Wear" : "Locked"}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="suggestions-panel__note">
              Looks unlock from completed topics and milestones only. No streak
              debt, no passive awards, no decay from a missed day.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
