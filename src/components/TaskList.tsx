import { useState } from "react";
import type { Task } from "../types";
import { Icon } from "./Icon";

const fallbackSubjects = ["General"];

export function TaskList({
  tasks,
  subjects,
  onToggle,
  onAdd,
  onRemove,
}: {
  tasks: Task[];
  subjects: string[];
  onToggle: (id: string) => void;
  onAdd: (title: string, subject: string) => void;
  onRemove: (id: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState(subjects[0] ?? "General");
  const options = subjects.length ? subjects : fallbackSubjects;

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onAdd(trimmed, options.includes(subject) ? subject : options[0]);
    setTitle("");
  }

  return (
    <section className="panel task-panel">
      <div className="panel__header">
        <div>
          <span className="eyebrow">TODAY'S WORK</span>
          <h2>Study tasks</h2>
        </div>
        <span className="count-badge">
          {tasks.filter((task) => task.done).length}/{tasks.length}
        </span>
      </div>

      <div className="task-list">
        {tasks.length === 0 ? (
          <div className="empty-state empty-state--small">
            <Icon name="leaf" size={24} />
            <p>No targets yet. Pick something small and let Tomo yell about it.</p>
          </div>
        ) : (
          tasks.map((task) => (
            <div key={task.id} className={`task ${task.done ? "is-done" : ""}`}>
              <button
                type="button"
                className="task__check"
                onClick={() => onToggle(task.id)}
                aria-label={task.done ? `Mark ${task.title} incomplete` : `Mark ${task.title} complete`}
              >
                {task.done ? <Icon name="check" size={14} /> : null}
              </button>
              <div className="task__body">
                <span className="task__title">{task.title}</span>
                <span className="task__subject">{task.subject}</span>
              </div>
              <button
                type="button"
                className="task__remove"
                onClick={() => onRemove(task.id)}
                aria-label={`Remove ${task.title}`}
                title="Remove task"
              >
                <Icon name="trash" size={15} />
              </button>
            </div>
          ))
        )}
      </div>

      <form className="task-form" onSubmit={submit}>
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Add a study task..."
          aria-label="New study task"
          maxLength={120}
        />
        <select
          value={options.includes(subject) ? subject : options[0]}
          onChange={(event) => setSubject(event.target.value)}
          aria-label="Task subject"
        >
          {options.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <button type="submit" className="button button--primary button--icon" aria-label="Add task">
          <Icon name="plus" size={16} />
        </button>
      </form>
    </section>
  );
}
