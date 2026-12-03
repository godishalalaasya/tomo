import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { CompactView } from "./components/CompactView";
import {
  ScheduleNotice,
  type AppearanceNoticeState,
} from "./components/ScheduleNotice";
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
  minuteLabel,
} from "./lib/format";
import { DEFAULT_SUMMON_HOTKEY, formatHotkey } from "./lib/hotkey";
import { playBreakChime } from "./lib/sound";
import { inTauri } from "./lib/tauri";
import { useActivityAwareness } from "./lib/useActivityAwareness";
import { useIdleAnimation } from "./lib/useIdleAnimation";
import { useLongIdle } from "./lib/useLongIdle";
import { usePersistentState } from "./lib/usePersistentState";
import { useStuntBudget } from "./lib/useStuntBudget";
import { useWindowDragRelease } from "./lib/useWindowDragRelease";
import {
  effectiveDoNotDisturb,
  isAwarenessIdle,
} from "./awareness/policy";
import * as pathModel from "./path/model";
import type {
  Growth,
  PathSuggestion,
  PathStatus,
  StudyPath,
} from "./path/model";
import {
  DEFAULT_PRESETS,
  CLASSIC_PRESET_ID,
  deletePreset,
  normalizePresets,
  presetById,
  savePreset,
  type CompletedFocus,
  type FocusTopic,
  type PomodoroPreset,
} from "./pomodoro/model";
import { usePomodoro } from "./pomodoro/usePomodoro";
import {
  createSchedule,
  deleteSchedule,
  markScheduleFired as markFiredInState,
  normalizeQueuedAppearance,
  normalizeSchedules,
  updateSchedule,
  type AppearanceSchedule,
  type QueuedAppearance,
  type ScheduleDecision,
} from "./schedule/model";
import { useScheduledAppearances } from "./schedule/useScheduledAppearances";
import {
  DEFAULT_QUIET_HOURS_END,
  DEFAULT_QUIET_HOURS_START,
  DEFAULT_STUNT_BUDGET,
  DEFAULT_STUNT_FREQUENCY,
  idleDelayMs,
  isWithinQuietHours,
} from "./stunts/policy";
import { useStuntDirector } from "./stunts/useStuntDirector";
import type { Settings, StudySession, Task, View } from "./types";
import { FocusView } from "./views/FocusView";
import { LogView } from "./views/LogView";
import { PathView } from "./views/PathView";
import { ProgressView } from "./views/ProgressView";
import type { ScheduleDraft } from "./views/ScheduleView";
import { ScheduleView } from "./views/ScheduleView";
import { SettingsView } from "./views/SettingsView";
import { TodayView } from "./views/TodayView";
import "./App.css";

type PathUndoEntry = {
  path: StudyPath;
  growth: Growth;
  label: string;
};

const defaultSettings: Settings = {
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
  activityAwareness: false,
  pomodoroAutoStart: false,
  breakSound: false,
  breakBubble: false,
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
    activityAwareness: raw.activityAwareness === true,
    pomodoroAutoStart: raw.pomodoroAutoStart === true,
    breakSound: raw.breakSound === true,
    breakBubble: raw.breakBubble === true,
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
  const [presets, setPresets] = usePersistentState<PomodoroPreset[]>(
    "tomo.presets.v1",
    DEFAULT_PRESETS,
    normalizePresets,
  );
  const [activePresetId, setActivePresetId] = usePersistentState<string>(
    "tomo.active-preset.v1",
    CLASSIC_PRESET_ID,
    (value) =>
      typeof value === "string" && value.trim() ? value.trim() : CLASSIC_PRESET_ID,
  );
  const [schedules, setSchedules] = usePersistentState<AppearanceSchedule[]>(
    "tomo.schedules.v1",
    [],
    normalizeSchedules,
  );
  const activePreset = presetById(presets, activePresetId);
  const [focusTopicId, setFocusTopicId] = useState<string | null>(null);
  const [queuedAppearance, setQueuedAppearance] =
    usePersistentState<QueuedAppearance | null>(
      "tomo.schedule-queue.v1",
      null,
      normalizeQueuedAppearance,
    );
  const [appearanceNotice, setAppearanceNotice] =
    useState<AppearanceNoticeState>(null);
  const [suggestions, setSuggestions] = useState<PathSuggestion[]>([]);
  const [undoStack, setUndoStack] = useState<PathUndoEntry[]>([]);
  const [intention, setIntention] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [systemReducedMotion, setSystemReducedMotion] = useState(false);
  const [windowVisible, setWindowVisible] = useState(() => !inTauri());
  const [compact, setCompact] = useState(false);
  const [entrance, setEntrance] = useState(false);

  const awareness = useActivityAwareness(settings.activityAwareness);
  const systemIdle = isAwarenessIdle(settings.activityAwareness, awareness);
  const effectiveDnd = effectiveDoNotDisturb(
    settings.doNotDisturb,
    settings.activityAwareness,
    awareness,
  );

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

  const focusTopics = useMemo<FocusTopic[]>(
    () =>
      studyPath.subjects.flatMap((subject) =>
        subject.topics.map((topic) => ({
          id: topic.id,
          title: topic.title,
          subjectTitle: subject.title,
        })),
      ),
    [studyPath],
  );
  const selectedFocusTopic =
    focusTopics.find((topic) => topic.id === focusTopicId) ?? null;
  const focusMeta = useMemo(
    () => ({
      label:
        intention.trim() ||
        selectedFocusTopic?.title ||
        "Focus session",
      topic: selectedFocusTopic,
    }),
    [intention, selectedFocusTopic],
  );

  const addSession = useCallback(
    (completed: CompletedFocus) => {
      const session: StudySession = {
        id: makeId("session"),
        date: completed.completedAt,
        minutes: completed.minutes,
        label: completed.label,
        topicId: completed.topicId,
        topicTitle: completed.topicTitle,
        subjectTitle: completed.subjectTitle,
      };
      setSessions((current) => [session, ...current]);
      setToast(
        `Session logged · ${minuteLabel(completed.minutes)}. Tomo is bragging.`,
      );

      // A confirmed session is the Phase 1 "timer" appearance. It must never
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
    [setSessions, settings.visibilityMode],
  );

  const breakCueAllowed = useCallback(() => {
    const now = new Date();
    const quiet = isWithinQuietHours(
      now,
      settings.quietHoursEnabled,
      settings.quietHoursStart,
      settings.quietHoursEnd,
    );
    if (quiet) return false;
    return !effectiveDoNotDisturb(
      settings.doNotDisturb,
      settings.activityAwareness,
      awareness,
    );
  }, [
    awareness,
    settings.activityAwareness,
    settings.doNotDisturb,
    settings.quietHoursEnabled,
    settings.quietHoursEnd,
    settings.quietHoursStart,
  ]);

  const handleBreakStart = useCallback(
    (phase: "short-break" | "long-break") => {
      if (!breakCueAllowed()) return;
      if (settings.breakSound) playBreakChime();
      if (settings.breakBubble) {
        setToast(
          phase === "long-break"
            ? "Long break ready. Fifteen minutes, no guilt."
            : "Short break ready. Five minutes, nothing to prove.",
        );
      }
    },
    [breakCueAllowed, settings.breakBubble, settings.breakSound],
  );

  const handleFocusComplete = useCallback(
    (completed: CompletedFocus) => {
      setToast(
        `${minuteLabel(completed.minutes)} done. Log it when you're ready.`,
      );
      // "Hidden until a timer" is the one mode where a finished timer may
      // surface the window. Call mode never self-appears, and always-visible
      // users may have closed to the tray on purpose.
      if (settings.visibilityMode === "scheduled" && !compact) {
        void summonWindow(false).catch((error) => setToast(errorMessage(error)));
      }
    },
    [compact, settings.visibilityMode],
  );

  const timer = usePomodoro({
    preset: activePreset,
    autoStart: settings.pomodoroAutoStart,
    focusMeta,
    onLogSession: addSession,
    onFocusComplete: handleFocusComplete,
    onBreakStart: handleBreakStart,
  });
  const focusActive =
    timer.running || timer.paused || Boolean(timer.completion);
  // Direct session celebrations may play once the focus phase is confirmed and
  // the break begins; scheduled appearances still stay quiet for the whole
  // Pomodoro loop, and breaks never unlock idle interruptions.
  const focusPhaseActive =
    timer.phase === "focus" &&
    (timer.running || timer.paused || Boolean(timer.completion));

  // OS-level DND and presence only reach the director while the user has opted
  // into awareness. When awareness is off this is exactly the manual setting.
  const stuntSettings = useMemo(
    () => ({ ...settings, doNotDisturb: effectiveDnd }),
    [settings, effectiveDnd],
  );

  const director = useStuntDirector({
    settings: stuntSettings,
    focusActive: focusPhaseActive,
    windowVisible: windowVisible && !systemIdle,
    compact,
    reduceMotion,
    budgetSpent: budget.spent,
    onSpendBudget: budget.spend,
  });

  useEffect(() => {
    directorRef.current = director;
  }, [director]);

  useEffect(() => {
    if (presets.some((preset) => preset.id === activePresetId)) return;
    setActivePresetId(presets[0]?.id ?? CLASSIC_PRESET_ID);
  }, [activePresetId, presets, setActivePresetId]);

  const recordScheduleFired = useCallback(
    (scheduleId: string, key: string) => {
      setSchedules((current) => markFiredInState(current, scheduleId, key));
    },
    [setSchedules],
  );

  const handleScheduleFire = useCallback(
    (schedule: AppearanceSchedule, decision: ScheduleDecision) => {
      if (decision.type === "skip") return;

      // Scheduled notes and quiet indicators share the same proactive budget
      // as long-idle stunts. A skip never spends it.
      budget.spend();

      if (decision.type === "queue") {
        setQueuedAppearance((current) => ({
          schedule,
          reason: decision.reason,
          queuedAt: new Date().toISOString(),
          count: (current?.count ?? 0) + 1,
        }));
        return;
      }

      if (
        schedule.action === "pomodoro" &&
        schedule.presetId &&
        presets.some((preset) => preset.id === schedule.presetId)
      ) {
        setActivePresetId(schedule.presetId);
      }
      setAppearanceNotice({ schedule, decision });
      if (decision.showWindow) {
        void summonWindow(false)
          .then(() => playEntranceRef.current())
          .catch((error) => setToast(errorMessage(error)));
      }
    },
    [budget, presets, setActivePresetId],
  );

  useScheduledAppearances({
    schedules,
    settings,
    windowVisible,
    compact,
    focusActive,
    notificationSpent: budget.spent,
    onFire: handleScheduleFire,
    onMarkFired: recordScheduleFired,
  });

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
      !systemIdle &&
      !effectiveDnd &&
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

  function selectPreset(presetId: string) {
    if (!presets.some((preset) => preset.id === presetId)) return;
    if (timer.running || timer.paused || timer.completion) {
      setToast("Finish or end this phase before switching presets.");
      return;
    }
    setActivePresetId(presetId);
  }

  function savePomodoroPreset(preset: PomodoroPreset) {
    setPresets((current) => savePreset(current, preset));
    if (!timer.running && !timer.paused && !timer.completion) {
      setActivePresetId(preset.id);
      setToast("Preset saved. Classic 25/5 stays available.");
    } else {
      setToast("Preset saved. The active session keeps its current lengths.");
    }
  }

  function removePomodoroPreset(presetId: string) {
    if (
      presetId === activePreset.id &&
      (timer.running || timer.paused || timer.completion)
    ) {
      setToast("Finish or end this session before deleting its preset.");
      return;
    }
    const next = deletePreset(presets, presetId);
    setPresets(next);
    if (!next.some((preset) => preset.id === activePresetId)) {
      setActivePresetId(next[0]?.id ?? CLASSIC_PRESET_ID);
    }
    setToast("Preset deleted. Your study log is untouched.");
  }

  function saveAppearance(draft: ScheduleDraft) {
    if (draft.id) {
      setSchedules((current) =>
        updateSchedule(current, draft.id!, {
          title: draft.title,
          message: draft.message,
          time: draft.time,
          days: draft.days,
          action: draft.action,
          presetId: draft.presetId,
          enabled: draft.enabled,
        }),
      );
      setToast("Appearance updated. It still waits for your call.");
      return;
    }
    setSchedules((current) => [
      ...current,
      createSchedule({
        title: draft.title,
        message: draft.message,
        time: draft.time,
        days: draft.days,
        action: draft.action,
        presetId: draft.presetId,
        enabled: draft.enabled,
      }),
    ]);
    setToast("Appearance scheduled. Tomo will wait quietly.");
  }

  function toggleAppearance(scheduleId: string, enabled: boolean) {
    setSchedules((current) =>
      updateSchedule(current, scheduleId, { enabled }),
    );
    setToast(enabled ? "Appearance enabled." : "Appearance paused.");
  }

  function removeAppearance(scheduleId: string) {
    setSchedules((current) => deleteSchedule(current, scheduleId));
    setToast("Appearance deleted.");
  }

  function openQueuedAppearance() {
    const queued = queuedAppearance;
    if (!queued) return;
    setQueuedAppearance(null);
    setAppearanceNotice({
      schedule: queued.schedule,
      decision: {
        type: "deliver",
        showWindow: false,
        action: queued.schedule.action,
        presetId: queued.schedule.presetId,
      },
    });
  }

  function dismissQueuedAppearance() {
    setQueuedAppearance(null);
    setToast("Quiet note dismissed. Nothing was lost.");
  }

  function openAppearanceFocus() {
    const notice = appearanceNotice;
    if (!notice) return;
    if (
      notice.schedule.action === "pomodoro" &&
      notice.schedule.presetId &&
      presets.some((preset) => preset.id === notice.schedule.presetId)
    ) {
      setActivePresetId(notice.schedule.presetId);
    }
    setAppearanceNotice(null);
    setView("focus");
    setToast("Preset ready. Press Start when you choose.");
  }

  function dismissAppearanceNotice() {
    setAppearanceNotice(null);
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
    if (!timer.running && !timer.completion) timer.start();
  }

  function clearData() {
    const confirmed = window.confirm(
      "Clear all local tasks, sessions, study path, ranks, looks, presets, schedules, and preferences? This cannot be undone.",
    );
    if (!confirmed) return;
    setTasks(defaultTasks.map((task) => ({ ...task })));
    setSessions([]);
    setSettings({ ...defaultSettings });
    setStudyPath(pathModel.normalizePath(pathModel.DEFAULT_PATH));
    setGrowth({ ...pathModel.DEFAULT_GROWTH });
    setSuggestions([]);
    setUndoStack([]);
    setPresets(DEFAULT_PRESETS.map((preset) => ({ ...preset })));
    setActivePresetId(CLASSIC_PRESET_ID);
    setSchedules([]);
    setQueuedAppearance(null);
    setAppearanceNotice(null);
    setFocusTopicId(null);
    void setVisibilityMode("always").catch(() => undefined);
    setIntention("");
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
            <Sidebar
              view={view}
              onNavigate={setView}
              timer={timer}
              queuedAppearances={queuedAppearance?.count ?? 0}
            />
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
                  focusTopics={focusTopics}
                  focusTopicId={focusTopicId}
                  onFocusTopicChange={setFocusTopicId}
                  presets={presets}
                  activePresetId={activePreset.id}
                  onSelectPreset={selectPreset}
                  todaySessions={todaySessions}
                  onNavigate={setView}
                />
              ) : null}

              {view === "schedule" ? (
                <ScheduleView
                  schedules={schedules}
                  presets={presets}
                  queuedAppearance={queuedAppearance}
                  budgetSpent={budget.spent}
                  budget={settings.stuntBudget}
                  onSave={saveAppearance}
                  onDelete={removeAppearance}
                  onToggle={toggleAppearance}
                  onDismissQueued={dismissQueuedAppearance}
                  onOpenQueued={openQueuedAppearance}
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
                  presets={presets}
                  activePresetId={activePreset.id}
                  activitySnapshot={awareness}
                  onChange={updateSettings}
                  onClearData={clearData}
                  onHotkeyChange={updateHotkey}
                  onSelectPreset={selectPreset}
                  onSavePreset={savePomodoroPreset}
                  onDeletePreset={removePomodoroPreset}
                  onPreviewStunt={director.preview}
                  onQuit={() => void quit()}
                />
              ) : null}
            </main>
          </div>
        </>
      )}

      <StuntOverlay stunt={director.current} />

      {appearanceNotice ? (
        <ScheduleNotice
          notice={appearanceNotice}
          presetName={
            appearanceNotice.schedule.presetId
              ? presetById(presets, appearanceNotice.schedule.presetId).name
              : null
          }
          onDismiss={dismissAppearanceNotice}
          onOpenFocus={openAppearanceFocus}
        />
      ) : null}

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
