import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { CompactView } from "./components/CompactView";
import { Sidebar } from "./components/Sidebar";
import { StuntOverlay } from "./components/StuntOverlay";
import { TitleBar } from "./components/TitleBar";
import { WindowResize } from "./components/WindowResize";
import {
  applyLaunchVisibility,
  COMPACT_EVENT,
  errorMessage,
  quitTomo,
  setCompactWindow,
  setSummonHotkey,
  setVisibilityMode,
  SUMMON_EVENT,
  summonWindow,
  VISIBILITY_EVENT,
} from "./lib/desktop";
import {
  formatLongDate,
  getGreeting,
  localDateKey,
  makeId,
} from "./lib/format";
import { DEFAULT_SUMMON_HOTKEY, formatHotkey } from "./lib/hotkey";
import { inTauri } from "./lib/tauri";
import { useFocusTimer } from "./lib/useFocusTimer";
import { useIdleAnimation } from "./lib/useIdleAnimation";
import { useLongIdle } from "./lib/useLongIdle";
import { usePersistentState } from "./lib/usePersistentState";
import { useStuntBudget } from "./lib/useStuntBudget";
import { useWindowDragRelease } from "./lib/useWindowDragRelease";
import * as pathModel from "./path/model";
import type {
  Growth,
  PathSuggestion,
  PathStatus,
  StudyPath,
} from "./path/model";
import {
  DEFAULT_QUIET_HOURS_END,
  DEFAULT_QUIET_HOURS_START,
  DEFAULT_STUNT_BUDGET,
  DEFAULT_STUNT_FREQUENCY,
  idleDelayMs,
} from "./stunts/policy";
import { useStuntDirector } from "./stunts/useStuntDirector";
import type { Settings, StudySession, Task, View } from "./types";
import { FocusView } from "./views/FocusView";
import { LogView } from "./views/LogView";
import { PathView } from "./views/PathView";
import { ProgressView } from "./views/ProgressView";
import { SettingsView } from "./views/SettingsView";
import { TodayView } from "./views/TodayView";
import "./App.css";

type PathUndoEntry = {
  path: StudyPath;
  growth: Growth;
  label: string;
};

const defaultSettings: Settings = {
  focusMinutes: 25,
  dailyGoal: 90,
  reducedMotion: false,
  visibilityMode: "always",
  summonHotkey: DEFAULT_SUMMON_HOTKEY,
  stuntFrequency: DEFAULT_STUNT_FREQUENCY,
  stuntBudget: DEFAULT_STUNT_BUDGET,
  quietHoursEnabled: true,
  quietHoursStart: DEFAULT_QUIET_HOURS_START,
  quietHoursEnd: DEFAULT_QUIET_HOURS_END,
  doNotDisturb: false,
};

function numberInRange(value: unknown, fallback: number, min: number, max: number) {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function timeValue(value: unknown, fallback: string) {
  return typeof value === "string" &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
    ? value
    : fallback;
}

function normalizeSettings(value: unknown): Settings {
  const raw =
    value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const stuntFrequency = raw.stuntFrequency;

  return {
    focusMinutes: numberInRange(raw.focusMinutes, 25, 1, 180),
    dailyGoal: numberInRange(raw.dailyGoal, 90, 30, 180),
    reducedMotion: raw.reducedMotion === true,
    visibilityMode:
      raw.visibilityMode === "summon" || raw.visibilityMode === "scheduled"
        ? raw.visibilityMode
        : "always",
    summonHotkey:
      typeof raw.summonHotkey === "string" && raw.summonHotkey.trim()
        ? raw.summonHotkey.trim()
        : DEFAULT_SUMMON_HOTKEY,
    stuntFrequency:
      stuntFrequency === "off" ||
      stuntFrequency === "normal" ||
      stuntFrequency === "extra" ||
      stuntFrequency === "rare"
        ? stuntFrequency
        : DEFAULT_STUNT_FREQUENCY,
    stuntBudget: numberInRange(
      raw.stuntBudget,
      DEFAULT_STUNT_BUDGET,
      0,
      10,
    ),
    quietHoursEnabled: raw.quietHoursEnabled !== false,
    quietHoursStart: timeValue(
      raw.quietHoursStart,
      DEFAULT_QUIET_HOURS_START,
    ),
    quietHoursEnd: timeValue(raw.quietHoursEnd, DEFAULT_QUIET_HOURS_END),
    doNotDisturb: raw.doNotDisturb === true,
  };
}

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
    normalizeSettings,
  );
  const [tasks, setTasks] = usePersistentState<Task[]>("tomo.tasks.v2", defaultTasks);
  const [sessions, setSessions] = usePersistentState<StudySession[]>(
    "tomo.sessions.v2",
    [],
  );
  const [studyPath, setStudyPath] = usePersistentState<StudyPath>(
    "tomo.path.v1",
    pathModel.DEFAULT_PATH,
    pathModel.normalizePath,
  );
  const [growth, setGrowth] = usePersistentState<Growth>(
    "tomo.growth.v1",
    pathModel.DEFAULT_GROWTH,
    pathModel.normalizeGrowth,
  );
  const [suggestions, setSuggestions] = useState<PathSuggestion[]>([]);
  const [undoStack, setUndoStack] = useState<PathUndoEntry[]>([]);
  const [intention, setIntention] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [systemReducedMotion, setSystemReducedMotion] = useState(false);
  const [windowVisible, setWindowVisible] = useState(() => !inTauri());
  const [compact, setCompact] = useState(false);
  const [entrance, setEntrance] = useState(false);

  const entranceTimer = useRef<number | null>(null);
  const sessionStuntTimer = useRef<number | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const budget = useStuntBudget();
  const directorRef = useRef<ReturnType<typeof useStuntDirector> | null>(null);

  const reduceMotion = settings.reducedMotion || systemReducedMotion;
  const { breathing, blinking } = useIdleAnimation(!reduceMotion && windowVisible);

  const playEntrance = useCallback(() => {
    if (reduceMotion) return;
    setEntrance(false);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => setEntrance(true));
    });
    if (entranceTimer.current !== null) {
      window.clearTimeout(entranceTimer.current);
    }
    entranceTimer.current = window.setTimeout(() => setEntrance(false), 760);
  }, [reduceMotion]);

  const playEntranceRef = useRef(playEntrance);
  playEntranceRef.current = playEntrance;

  useEffect(() => {
    return () => {
      if (entranceTimer.current !== null) {
        window.clearTimeout(entranceTimer.current);
      }
      if (sessionStuntTimer.current !== null) {
        window.clearTimeout(sessionStuntTimer.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!inTauri()) return;

    let active = true;
    const unlisteners: UnlistenFn[] = [];

    void (async () => {
      try {
        unlisteners.push(
          await listen<boolean>(VISIBILITY_EVENT, (event) =>
            setWindowVisible(event.payload),
          ),
        );
        unlisteners.push(
          await listen(SUMMON_EVENT, () => playEntranceRef.current()),
        );
        unlisteners.push(
          await listen<boolean>(COMPACT_EVENT, (event) =>
            setCompact(event.payload),
          ),
        );

        if (!active) return;

        const initial = settingsRef.current;
        await applyLaunchVisibility(initial.visibilityMode);
        if (!active) return;

        try {
          await setSummonHotkey(initial.summonHotkey);
        } catch (error) {
          setToast(errorMessage(error));
          if (initial.summonHotkey !== DEFAULT_SUMMON_HOTKEY) {
            try {
              await setSummonHotkey(DEFAULT_SUMMON_HOTKEY);
              setSettings((current) => ({
                ...current,
                summonHotkey: DEFAULT_SUMMON_HOTKEY,
              }));
            } catch {
              // Keep the app running even if Windows refuses every shortcut.
            }
          }
        }
      } catch (error) {
        console.error(error);
      }
    })();

    return () => {
      active = false;
      unlisteners.forEach((unlisten) => unlisten());
    };
  }, [setSettings]);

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

      // A finished session is the Phase 1 "timer" appearance. It must never
      // wake Tomo when the user chose "Only when I call him".
      const playVictory = () => {
        void directorRef.current?.play("session");
      };
      // The timer still reports "running" for the rest of this effect. Delay
      // the stunt until React has cleared that state, otherwise the focus
      // suppression check would silently eat every session celebration.
      const scheduleVictory = () => {
        if (sessionStuntTimer.current !== null) {
          window.clearTimeout(sessionStuntTimer.current);
        }
        sessionStuntTimer.current = window.setTimeout(() => {
          sessionStuntTimer.current = null;
          playVictory();
        }, 350);
      };
      if (settings.visibilityMode !== "summon") {
        void summonWindow(false)
          // Give the visibility/compact events time to reach React before the
          // director checks whether the window may show a stunt.
          .then(scheduleVictory)
          .catch((error) => setToast(errorMessage(error)));
      } else {
        scheduleVictory();
      }
    },
    [intention, setSessions, settings.visibilityMode],
  );

  const timer = useFocusTimer(settings.focusMinutes, addSession);
  const timerPaused =
    !timer.running &&
    timer.remainingSeconds > 0 &&
    timer.remainingSeconds < timer.durationMinutes * 60;
  const focusActive = timer.running || timerPaused;

  const director = useStuntDirector({
    settings,
    focusActive,
    windowVisible,
    compact,
    reduceMotion,
    budgetSpent: budget.spent,
    onSpendBudget: budget.spend,
  });

  useEffect(() => {
    directorRef.current = director;
  }, [director]);

  useWindowDragRelease(
    windowVisible && !compact && settings.stuntFrequency !== "off",
    () => {
      void director.play("drag");
    },
  );

  useLongIdle(
    windowVisible &&
      !compact &&
      !focusActive &&
      settings.stuntFrequency !== "off" &&
      budget.spent < settings.stuntBudget,
    idleDelayMs(settings.stuntFrequency),
    () => {
      void director.play("idle");
    },
  );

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

  useEffect(() => {
    if (view !== "path" || undoStack.length === 0) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.shiftKey) return;
      if (event.key.toLowerCase() !== "z") return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.isContentEditable ||
          target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }
      event.preventDefault();
      undoPathChange();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [view, undoStack]);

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
  const pathPoints = pathModel.completionPoints(studyPath);
  const activeLook = pathModel.isLookUnlocked(growth.activeLook, pathPoints)
    ? growth.activeLook
    : pathModel.DEFAULT_LOOK_ID;
  const effectiveGrowth: Growth = { activeLook };

  function pushUndo(label: string) {
    setUndoStack((stack) => [
      ...stack.slice(-(pathModel.MAX_PATH_HISTORY - 1)),
      { path: studyPath, growth, label },
    ]);
  }

  function pruneSuggestions(next: StudyPath) {
    setSuggestions((current) => {
      const filtered = current.filter((item) => {
        const subject = next.subjects.find(
          (entry) => entry.id === item.subjectId,
        );
        return Boolean(
          subject?.topics.some((topic) => topic.id === item.topicId),
        );
      });
      return filtered.length === current.length ? current : filtered;
    });
  }

  function commitPath(label: string, next: StudyPath): boolean {
    if (next === studyPath) return false;
    const beforeRank = pathModel.rankForPath(studyPath);
    const afterRank = pathModel.rankForPath(next);
    pushUndo(label);
    setStudyPath(next);
    pruneSuggestions(next);

    const nextPoints = pathModel.completionPoints(next);
    if (!pathModel.isLookUnlocked(growth.activeLook, nextPoints)) {
      setGrowth({ activeLook: pathModel.DEFAULT_LOOK_ID });
    }

    if (afterRank.minPoints > beforeRank.minPoints) {
      setToast(`Rank up · ${afterRank.name}. Tomo is insufferable now.`);
      void director.play("rank");
      return true;
    }
    return false;
  }

  function mutatePath(label: string, updater: (current: StudyPath) => StudyPath) {
    commitPath(label, updater(studyPath));
  }

  function undoPathChange() {
    const entry = undoStack[undoStack.length - 1];
    if (!entry) return;
    setUndoStack((stack) => stack.slice(0, -1));
    setStudyPath(entry.path);
    setGrowth(entry.growth);
    setToast(`Undid: ${entry.label}.`);
  }

  function addPathSubject(title: string) {
    mutatePath("add subject", (current) => pathModel.addSubject(current, title));
  }

  function renamePathSubject(id: string, title: string) {
    mutatePath("rename subject", (current) =>
      pathModel.renameSubject(current, id, title),
    );
  }

  function movePathSubject(id: string, direction: -1 | 1) {
    mutatePath("reorder subjects", (current) =>
      pathModel.moveSubject(current, id, direction),
    );
  }

  function splitPathSubject(id: string, titles: string[]) {
    mutatePath("split subject", (current) =>
      pathModel.splitSubject(current, id, titles),
    );
  }

  function deletePathSubject(id: string) {
    mutatePath("delete subject", (current) =>
      pathModel.deleteSubject(current, id),
    );
  }

  function addPathTopic(subjectId: string, title: string) {
    mutatePath("add topic", (current) =>
      pathModel.addTopic(current, subjectId, title),
    );
  }

  function renamePathTopic(subjectId: string, topicId: string, title: string) {
    mutatePath("rename topic", (current) =>
      pathModel.renameTopic(current, subjectId, topicId, title),
    );
  }

  function updatePathTopic(
    subjectId: string,
    topicId: string,
    patch: { note?: string; dueDate?: string },
  ) {
    mutatePath("update topic details", (current) =>
      pathModel.updateTopicDetails(current, subjectId, topicId, patch),
    );
  }

  function updatePathTopicStatus(
    subjectId: string,
    topicId: string,
    status: PathStatus,
  ) {
    const next = pathModel.setTopicStatus(
      studyPath,
      subjectId,
      topicId,
      status,
    );
    if (next === studyPath) return;
    const rankedUp = commitPath(
      status === "done" ? "complete topic" : "update topic status",
      next,
    );
    if (!rankedUp && status === "done") {
      setToast("Topic complete. That one stays done.");
    }
  }

  function movePathTopic(
    subjectId: string,
    topicId: string,
    direction: -1 | 1,
  ) {
    mutatePath("reorder topics", (current) =>
      pathModel.moveTopic(current, subjectId, topicId, direction),
    );
  }

  function deletePathTopic(subjectId: string, topicId: string) {
    mutatePath("delete topic", (current) =>
      pathModel.deleteTopic(current, subjectId, topicId),
    );
  }

  function splitPathTopic(
    subjectId: string,
    topicId: string,
    titles: string[],
  ) {
    mutatePath("split topic", (current) =>
      pathModel.splitTopic(current, subjectId, topicId, titles),
    );
  }

  function addPathMilestone(subjectId: string, topicId: string, title: string) {
    mutatePath("add milestone", (current) =>
      pathModel.addMilestone(current, subjectId, topicId, title),
    );
  }

  function renamePathMilestone(
    subjectId: string,
    topicId: string,
    milestoneId: string,
    title: string,
  ) {
    mutatePath("rename milestone", (current) =>
      pathModel.renameMilestone(current, subjectId, topicId, milestoneId, title),
    );
  }

  function updatePathMilestoneStatus(
    subjectId: string,
    topicId: string,
    milestoneId: string,
    done: boolean,
  ) {
    const next = pathModel.setMilestoneStatus(
      studyPath,
      subjectId,
      topicId,
      milestoneId,
      done,
    );
    if (next === studyPath) return;
    const rankedUp = commitPath(
      done ? "complete milestone" : "reopen milestone",
      next,
    );
    if (!rankedUp && done) {
      setToast("Milestone down. The path just got shorter.");
    }
  }

  function movePathMilestone(
    subjectId: string,
    topicId: string,
    milestoneId: string,
    direction: -1 | 1,
  ) {
    mutatePath("reorder milestones", (current) =>
      pathModel.moveMilestone(
        current,
        subjectId,
        topicId,
        milestoneId,
        direction,
      ),
    );
  }

  function deletePathMilestone(
    subjectId: string,
    topicId: string,
    milestoneId: string,
  ) {
    mutatePath("delete milestone", (current) =>
      pathModel.deleteMilestone(current, subjectId, topicId, milestoneId),
    );
  }

  function splitPathMilestone(
    subjectId: string,
    topicId: string,
    milestoneId: string,
    titles: string[],
  ) {
    mutatePath("split milestone", (current) =>
      pathModel.splitMilestone(
        current,
        subjectId,
        topicId,
        milestoneId,
        titles,
      ),
    );
  }

  function selectPathLook(lookId: Growth["activeLook"]) {
    if (!pathModel.isLookUnlocked(lookId, pathPoints)) return;
    setGrowth({ activeLook: lookId });
    const look = pathModel.LOOKS.find((item) => item.id === lookId);
    setToast(`${look?.name ?? "New look"} equipped.`);
  }

  function generatePathSuggestions() {
    const next = pathModel.buildPathSuggestions(studyPath);
    setSuggestions(next);
    setToast(
      next.length
        ? `${next.length} proposals ready for review. Nothing applied yet.`
        : "No proposals right now. The path looks focused.",
    );
  }

  function acceptPathSuggestion(suggestion: PathSuggestion) {
    const next = pathModel.applySuggestion(studyPath, suggestion);
    if (next === studyPath) {
      setSuggestions((current) =>
        current.filter((item) => item.id !== suggestion.id),
      );
      setToast("That proposal no longer applies. The path did not change.");
      return;
    }
    const rankedUp = commitPath(
      `approve ${suggestion.kind} suggestion`,
      next,
    );
    setSuggestions((current) =>
      current.filter((item) => item.id !== suggestion.id),
    );
    if (!rankedUp) {
      setToast("Suggestion approved. It is in your path and undoable.");
    }
  }

  function rejectPathSuggestion(suggestionId: string) {
    setSuggestions((current) =>
      current.filter((item) => item.id !== suggestionId),
    );
    setToast("Suggestion rejected. The path did not change.");
  }

  function updateSettings(patch: Partial<Settings>) {
    setSettings((current) => ({ ...current, ...patch }));
    if (patch.visibilityMode) {
      void setVisibilityMode(patch.visibilityMode).catch((error) =>
        setToast(errorMessage(error)),
      );
    }
  }

  function updateFocusMinutes(minutes: number) {
    updateSettings({ focusMinutes: minutes });
    timer.setDurationMinutes(minutes);
  }

  async function updateHotkey(hotkey: string): Promise<string | null> {
    try {
      await setSummonHotkey(hotkey);
      updateSettings({ summonHotkey: hotkey });
      setToast(`Summon hotkey set to ${formatHotkey(hotkey)}.`);
      return null;
    } catch (error) {
      return errorMessage(error);
    }
  }

  async function wakeFromCompact() {
    setCompact(false);
    try {
      await setCompactWindow(false);
    } catch (error) {
      setCompact(true);
      setToast(errorMessage(error));
    }
  }

  async function quit() {
    try {
      await quitTomo();
    } catch (error) {
      setToast(errorMessage(error));
    }
  }

  function toggleTask(id: string) {
    const target = tasks.find((task) => task.id === id);
    const completing = target ? !target.done : false;
    setTasks((current) =>
      current.map((task) =>
        task.id === id ? { ...task, done: !task.done } : task,
      ),
    );
    if (completing) {
      setToast("Target down. Tomo is taking full credit.");
      void director.play("task");
    }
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
      "Clear all local tasks, sessions, study path, ranks, looks, and preferences? This cannot be undone.",
    );
    if (!confirmed) return;
    setTasks(defaultTasks.map((task) => ({ ...task })));
    setSessions([]);
    setSettings({ ...defaultSettings });
    setStudyPath(pathModel.normalizePath(pathModel.DEFAULT_PATH));
    setGrowth({ ...pathModel.DEFAULT_GROWTH });
    setSuggestions([]);
    setUndoStack([]);
    void setVisibilityMode("always").catch(() => undefined);
    setIntention("");
    timer.setDurationMinutes(defaultSettings.focusMinutes);
    timer.reset();
    void setSummonHotkey(DEFAULT_SUMMON_HOTKEY).catch(() => undefined);
    if (sessionStuntTimer.current !== null) {
      window.clearTimeout(sessionStuntTimer.current);
      sessionStuntTimer.current = null;
    }
    budget.reset();
    director.cancel();
    setToast("Local data cleared.");
  }

  const rootClass = [
    "app-shell",
    reduceMotion ? "reduce-motion" : "",
    breathing ? "is-breathing" : "",
    blinking ? "is-blinking" : "",
    timer.running ? "is-focusing" : "",
    compact ? "is-compact" : "",
    entrance ? "is-summoned" : "",
    windowVisible ? "" : "is-window-hidden",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={rootClass}
      data-reaction={director.reactionMood ?? undefined}
      data-look={activeLook}
    >
      <TitleBar compact={compact} onExpand={() => void wakeFromCompact()} />

      {compact ? (
        <CompactView timer={timer} onWake={() => void wakeFromCompact()} />
      ) : (
        <>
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
                  pathSubjects={studyPath.subjects}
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

              {view === "path" ? (
                <PathView
                  path={studyPath}
                  growth={effectiveGrowth}
                  suggestions={suggestions}
                  undoCount={undoStack.length}
                  onUndo={undoPathChange}
                  onAddSubject={addPathSubject}
                  onRenameSubject={renamePathSubject}
                  onMoveSubject={movePathSubject}
                  onSplitSubject={splitPathSubject}
                  onDeleteSubject={deletePathSubject}
                  onAddTopic={addPathTopic}
                  onRenameTopic={renamePathTopic}
                  onUpdateTopic={updatePathTopic}
                  onStatusTopic={updatePathTopicStatus}
                  onMoveTopic={movePathTopic}
                  onDeleteTopic={deletePathTopic}
                  onSplitTopic={splitPathTopic}
                  onAddMilestone={addPathMilestone}
                  onRenameMilestone={renamePathMilestone}
                  onStatusMilestone={updatePathMilestoneStatus}
                  onMoveMilestone={movePathMilestone}
                  onDeleteMilestone={deletePathMilestone}
                  onSplitMilestone={splitPathMilestone}
                  onSelectLook={selectPathLook}
                  onGenerateSuggestions={generatePathSuggestions}
                  onAcceptSuggestion={acceptPathSuggestion}
                  onRejectSuggestion={rejectPathSuggestion}
                />
              ) : null}

              {view === "log" ? (
                <LogView sessions={sessions} onNavigate={setView} />
              ) : null}

              {view === "progress" ? (
                <ProgressView
                  sessions={sessions}
                  settings={settings}
                  path={studyPath}
                  growth={effectiveGrowth}
                  onNavigate={setView}
                />
              ) : null}

              {view === "settings" ? (
                <SettingsView
                  settings={settings}
                  budgetSpent={budget.spent}
                  onChange={updateSettings}
                  onClearData={clearData}
                  onFocusMinutesChange={updateFocusMinutes}
                  onHotkeyChange={updateHotkey}
                  onPreviewStunt={director.preview}
                  onQuit={() => void quit()}
                />
              ) : null}
            </main>
          </div>
        </>
      )}

      <StuntOverlay stunt={director.current} />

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
