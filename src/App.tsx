import { useCallback, useEffect, useMemo, useState } from "react";
import { Sidebar } from "./components/Sidebar";
import { TitleBar } from "./components/TitleBar";
import { WindowResize } from "./components/WindowResize";
import {
  formatLongDate,
  getGreeting,
  localDateKey,
  makeId,
} from "./lib/format";
import { useFocusTimer } from "./lib/useFocusTimer";
import { useIdleAnimation } from "./lib/useIdleAnimation";
import { usePersistentState } from "./lib/usePersistentState";
import type { Settings, StudySession, Task, View } from "./types";
import { FocusView } from "./views/FocusView";
import { LogView } from "./views/LogView";
import { ProgressView } from "./views/ProgressView";
import { SettingsView } from "./views/SettingsView";
import { TodayView } from "./views/TodayView";
import "./App.css";

const defaultSettings: Settings = {
  focusMinutes: 25,
  dailyGoal: 90,
  reducedMotion: false,
};

const defaultTasks: Task[] = [
  {
    id: "task-chem",
    title: "Review organic chemistry notes",
    subject: "College",
    done: false,
  },
  {
    id: "task-python",
    title: "Finish Python list exercises",
    subject: "Python",
    done: true,
  },
  {
    id: "task-web",
    title: "Sketch the portfolio landing page",
    subject: "Web dev",
    done: false,
  },
];

function App() {
  const [view, setView] = useState<View>("today");
  const [settings, setSettings] = usePersistentState<Settings>(
    "tomo.settings.v2",
    defaultSettings,
  );
  const [tasks, setTasks] = usePersistentState<Task[]>("tomo.tasks.v2", defaultTasks);
  const [sessions, setSessions] = usePersistentState<StudySession[]>(
    "tomo.sessions.v2",
    [],
  );
  const [intention, setIntention] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [systemReducedMotion, setSystemReducedMotion] = useState(false);

  const reduceMotion = settings.reducedMotion || systemReducedMotion;
  const { breathing, blinking } = useIdleAnimation(!reduceMotion);

  const addSession = useCallback(
    (minutes: number) => {
      const session: StudySession = {
        id: makeId("session"),
        date: new Date().toISOString(),
        minutes,
        label: intention.trim() || "Focus session",
      };
      setSessions((current) => [session, ...current]);
      setToast(`Victory logged · ${minutes} minutes. Tomo is bragging.`);
    },
    [intention, setSessions],
  );

  const timer = useFocusTimer(settings.focusMinutes, addSession);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setSystemReducedMotion(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(id);
  }, [toast]);

  const todayKey = localDateKey(new Date());
  const todaySessions = useMemo(
    () =>
      sessions.filter(
        (session) => localDateKey(new Date(session.date)) === todayKey,
      ),
    [sessions, todayKey],
  );
  const todayFocus = todaySessions.reduce(
    (total, session) => total + session.minutes,
    0,
  );

  function updateSettings(patch: Partial<Settings>) {
    setSettings((current) => ({ ...current, ...patch }));
  }

  function updateFocusMinutes(minutes: number) {
    updateSettings({ focusMinutes: minutes });
    timer.setDurationMinutes(minutes);
  }

  function toggleTask(id: string) {
    setTasks((current) =>
      current.map((task) =>
        task.id === id ? { ...task, done: !task.done } : task,
      ),
    );
  }

  function addTask(title: string, subject: string) {
    setTasks((current) => [
      {
        id: makeId("task"),
        title,
        subject,
        done: false,
      },
      ...current,
    ]);
    setToast("Target added. Tomo is already trash-talking it.");
  }

  function removeTask(id: string) {
    setTasks((current) => current.filter((task) => task.id !== id));
  }

  function startFocus() {
    setView("focus");
    if (!timer.running) timer.start();
  }

  function clearData() {
    const confirmed = window.confirm(
      "Clear all local tasks, sessions, and preferences? This cannot be undone.",
    );
    if (!confirmed) return;
    setTasks(defaultTasks.map((task) => ({ ...task })));
    setSessions([]);
    setSettings({ ...defaultSettings });
    setIntention("");
    timer.setDurationMinutes(defaultSettings.focusMinutes);
    timer.reset();
    setToast("Local data cleared.");
  }

  const rootClass = [
    "app-shell",
    reduceMotion ? "reduce-motion" : "",
    breathing ? "is-breathing" : "",
    blinking ? "is-blinking" : "",
    timer.running ? "is-focusing" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={rootClass}>
      <TitleBar />
      <WindowResize />
      <div className="app-body">
        <Sidebar view={view} onNavigate={setView} timer={timer} />
        <main className="app-content">
          {view === "today" ? (
            <TodayView
              greeting={getGreeting()}
              dateLabel={formatLongDate()}
              timer={timer}
              tasks={tasks}
              sessions={sessions}
              todayFocus={todayFocus}
              dailyGoal={settings.dailyGoal}
              onStartFocus={startFocus}
              onNavigate={setView}
              onToggleTask={toggleTask}
              onAddTask={addTask}
              onRemoveTask={removeTask}
            />
          ) : null}

          {view === "focus" ? (
            <FocusView
              timer={timer}
              intention={intention}
              onIntentionChange={setIntention}
              onFocusMinutesChange={updateFocusMinutes}
              todaySessions={todaySessions}
              onNavigate={setView}
            />
          ) : null}

          {view === "log" ? (
            <LogView sessions={sessions} onNavigate={setView} />
          ) : null}

          {view === "progress" ? (
            <ProgressView sessions={sessions} settings={settings} />
          ) : null}

          {view === "settings" ? (
            <SettingsView
              settings={settings}
              onChange={updateSettings}
              onClearData={clearData}
              onFocusMinutesChange={updateFocusMinutes}
            />
          ) : null}
        </main>
      </div>

      {toast ? (
        <div className="toast" role="status">
          <span className="toast__dot" />
          {toast}
        </div>
      ) : null}
    </div>
  );
}

export default App;
