import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { CompactView } from "./components/CompactView";
import { Icon } from "./components/Icon";
import { Sidebar } from "./components/Sidebar";
import { StuntOverlay } from "./components/StuntOverlay";
import { TitleBar } from "./components/TitleBar";
import { VoiceConsent } from "./components/VoiceConsent";
import { VoiceDock } from "./components/VoiceDock";
import { WindowResize } from "./components/WindowResize";
import {
  activitySnapshot,
  applyLaunchVisibility,
  COMPACT_EVENT,
  errorMessage,
  foregroundIsFullscreen,
  getLaunchPreferences,
  QUIT_EVENT,
  quitTomo,
  setAutostart,
  setCompactWindow,
  setPushToTalkHotkey,
  setStartHidden,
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
import {
  backupFileName,
  createBackup,
  describeBackup,
  parseBackup,
  serializeBackup,
  summarizeBackupFile,
} from "./lib/dataBackup";
import { APP_VERSION } from "./lib/appInfo";
import { downloadTextFile } from "./lib/download";
import {
  clearAppData,
  flushAppStorage,
  getAppStorage,
  importAppData,
  subscribeStorageWarning,
  takeStorageWarning,
} from "./lib/fileStorage";
import { DEFAULT_SUMMON_HOTKEY, formatHotkey } from "./lib/hotkey";
import { normalizeSessions, normalizeTasks } from "./lib/records";
import { defaultSettings, normalizeSettings } from "./lib/settings";
import { playBreakChime } from "./lib/sound";
import { removeStoredValue } from "./lib/storage";
import { inTauri } from "./lib/tauri";
import { useActivityAwareness } from "./lib/useActivityAwareness";
import { useIdleAnimation } from "./lib/useIdleAnimation";
import { useLongIdle } from "./lib/useLongIdle";
import { usePersistentState } from "./lib/usePersistentState";
import { useScheduledAppearances } from "./lib/useScheduledAppearances";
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
  CLASSIC_PRESET,
  DEFAULT_POMODORO_CONFIG,
  getActivePreset,
  normalizePomodoroConfig,
  type PomodoroConfig,
} from "./pomodoro/model";
import { usePomodoro } from "./pomodoro/usePomodoro";
import {
  isOccurrenceDue,
  normalizeSchedules,
  occurrenceKey,
  type ScheduleEntry,
} from "./schedule/model";
import {
  idleDelayMs,
  isWithinQuietHours,
} from "./stunts/policy";
import { useStuntDirector } from "./stunts/useStuntDirector";
import { SessionConfirm, type PendingSession } from "./components/SessionConfirm";
import type { Settings, StudySession, Task, View } from "./types";
import {
  DEFAULT_PTT_HOTKEY,
  DEFAULT_VOICE_CONFIG,
  MAX_VOICE_HISTORY,
  normalizeVoiceConfig,
  normalizeVoiceHistory,
  parseVoiceCommand,
  voiceReply,
  type VoiceConfig,
  type VoiceExchange,
  type VoiceReplyContext,
} from "./voice/model";
import { getTtsProvider } from "./voice/providers";
import { usePushToTalk } from "./voice/usePushToTalk";
import { useSpeechVoices } from "./voice/useSpeechVoices";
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

type ScheduleNotice = {
  title: string;
  message: string;
  presetId?: string;
  quiet: boolean;
};

const IMPORT_NOTICE_KEY = "tomo.import-notice";
const IMPORT_NOTICE_MAX_AGE_MS = 60_000;

/**
 * Read once per page load. A successful import leaves a short-lived notice in
 * local storage; it tells this run to keep the current window visible and skip
 * launch-mode hiding, because the user is already in Settings.
 */
const IMPORT_RELOAD_NOTICE = (() => {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(IMPORT_NOTICE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return null;
    const notice = parsed as Record<string, unknown>;
    if (
      typeof notice.text !== "string" ||
      typeof notice.at !== "number" ||
      Date.now() - notice.at > IMPORT_NOTICE_MAX_AGE_MS
    ) {
      return null;
    }
    return notice.text;
  } catch {
    return null;
  }
})();

/**
 * Phase 4 replaces the old single focus length with presets. If a user had
 * already chosen a non-classic length, carry it into one editable preset
 * instead of silently snapping back to 25 minutes.
 */
function initialPomodoroConfig(focusMinutes: number): PomodoroConfig {
  const focus = Math.min(180, Math.max(1, Math.round(focusMinutes)));
  if (focus === CLASSIC_PRESET.focusMinutes) return DEFAULT_POMODORO_CONFIG;
  const migrated = {
    ...CLASSIC_PRESET,
    id: "preset-migrated",
    name: `${focus}-minute focus`,
    focusMinutes: focus,
  };
  return {
    activePresetId: migrated.id,
    presets: [{ ...CLASSIC_PRESET }, migrated],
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
  const [tasks, setTasks] = usePersistentState<Task[]>(
    "tomo.tasks.v2",
    defaultTasks,
    normalizeTasks,
  );
  const [sessions, setSessions] = usePersistentState<StudySession[]>(
    "tomo.sessions.v2",
    [],
    normalizeSessions,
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
  const [pomodoro, setPomodoro] = usePersistentState<PomodoroConfig>(
    "tomo.pomodoro.v1",
    initialPomodoroConfig(settings.focusMinutes),
    normalizePomodoroConfig,
  );
  const [schedules, setSchedules] = usePersistentState<ScheduleEntry[]>(
    "tomo.schedules.v1",
    [],
    normalizeSchedules,
  );
  const [voice, setVoice] = usePersistentState<VoiceConfig>(
    "tomo.voice.v1",
    DEFAULT_VOICE_CONFIG,
    normalizeVoiceConfig,
  );
  const [voiceHistory, setVoiceHistory] = usePersistentState<VoiceExchange[]>(
    "tomo.voice.history.v1",
    [],
    normalizeVoiceHistory,
  );
  const [voiceConsentOpen, setVoiceConsentOpen] = useState(false);
  const speechVoices = useSpeechVoices(voice.enabled && voice.speakReplies);
  const [suggestions, setSuggestions] = useState<PathSuggestion[]>([]);
  const [undoStack, setUndoStack] = useState<PathUndoEntry[]>([]);
  const [intention, setIntention] = useState("");
  const [focusTopicId, setFocusTopicId] = useState("");
  const [pendingSession, setPendingSession] = useState<PendingSession | null>(
    null,
  );
  const [scheduleNotice, setScheduleNotice] = useState<ScheduleNotice | null>(
    null,
  );
  const [breakBubble, setBreakBubble] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [hotkeyNotice, setHotkeyNotice] = useState<string | null>(null);
  const [systemReducedMotion, setSystemReducedMotion] = useState(false);
  const [windowVisible, setWindowVisible] = useState(
    () => !inTauri() || Boolean(IMPORT_RELOAD_NOTICE),
  );
  const [compact, setCompact] = useState(false);
  const [entrance, setEntrance] = useState(false);

  const entranceTimer = useRef<number | null>(null);
  const sessionStuntTimer = useRef<number | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const voiceRef = useRef(voice);
  voiceRef.current = voice;
  const budget = useStuntBudget();
  const { snapshot: awareness } = useActivityAwareness(
    settings.activityAwareness,
  );
  const directorRef = useRef<ReturnType<typeof useStuntDirector> | null>(null);
  const activePreset = getActivePreset(pomodoro);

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
  const quitRef = useRef<() => void>(() => {});
  // `quit` is hoisted, so the tray request can flush through the same path.
  quitRef.current = () => void quit();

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
    const warning = takeStorageWarning();
    if (warning) setToast(warning);
    return subscribeStorageWarning((message) => setToast(message));
  }, []);

  useEffect(() => {
    if (!windowVisible) void flushAppStorage();
  }, [windowVisible]);

  // Voice is opt-in per launch: register the accelerator only when the saved
  // config is enabled and consent is present.
  useEffect(() => {
    if (!inTauri()) return;
    const current = voiceRef.current;
    if (!current.enabled) return;
    void setPushToTalkHotkey(current.pttHotkey, true).catch((error) => {
      setToast(errorMessage(error));
      setVoice((state) => ({ ...state, enabled: false }));
    });
  }, [setVoice]);

  // Transcript retention is a separate opt-in. Turning it off also removes the
  // saved history instead of leaving stale text behind.
  useEffect(() => {
    if (voice.retainTranscripts) return;
    removeStoredValue(getAppStorage(), "tomo.voice.history.v1");
    if (voiceHistory.length > 0) setVoiceHistory([]);
  }, [setVoiceHistory, voice.retainTranscripts, voiceHistory.length]);

  // Never keep speaking from the tray or from a compact form after the full
  // window disappears.
  useEffect(() => {
    if (windowVisible && !compact) return;
    getTtsProvider("windows").cancel();
  }, [compact, windowVisible]);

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
        unlisteners.push(await listen(QUIT_EVENT, () => quitRef.current()));

        if (!active) return;

        const initial = settingsRef.current;
        let startHidden = initial.startHidden;
        try {
          const nativePreferences = await getLaunchPreferences();
          if (!active) return;
          startHidden = nativePreferences.startHidden;
          setSettings((current) =>
            current.autostart === nativePreferences.autostart &&
            current.startHidden === nativePreferences.startHidden
              ? current
              : {
                  ...current,
                  autostart: nativePreferences.autostart,
                  startHidden: nativePreferences.startHidden,
                },
          );
        } catch (error) {
          console.error(error);
        }

        if (IMPORT_RELOAD_NOTICE) {
          // The user is already looking at Settings after importing. Persist
          // the imported launch mode without hiding the window under them.
          await setVisibilityMode(initial.visibilityMode);
        } else {
          await applyLaunchVisibility(initial.visibilityMode, startHidden);
        }
        if (!active) return;

        try {
          await setSummonHotkey(initial.summonHotkey);
        } catch (error) {
          console.error(error);
          const requested = formatHotkey(initial.summonHotkey);
          const fallback = formatHotkey(DEFAULT_SUMMON_HOTKEY);
          if (initial.summonHotkey !== DEFAULT_SUMMON_HOTKEY) {
            try {
              await setSummonHotkey(DEFAULT_SUMMON_HOTKEY);
              setSettings((current) => ({
                ...current,
                summonHotkey: DEFAULT_SUMMON_HOTKEY,
              }));
              const message = `${requested} is already used by another app. Tomo fell back to ${fallback}. Choose a different hotkey here.`;
              setHotkeyNotice(message);
              setToast(message);
            } catch {
              // Keep the app running even if Windows refuses every shortcut.
              const message = `${requested} is unavailable, and the default ${fallback} could not be registered. Choose another summon hotkey.`;
              setHotkeyNotice(message);
              setToast(message);
            }
          } else {
            const message = `${requested} is unavailable. Another app may already use it. Choose a different summon hotkey.`;
            setHotkeyNotice(message);
            setToast(message);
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

  // A logged session is the Phase 1 "timer" appearance. It must never wake
  // Tomo when the user chose "Only when I call him".
  const celebrateSession = useCallback(() => {
    const playVictory = () => {
      void directorRef.current?.play("session");
    };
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
        .then(scheduleVictory)
        .catch((error) => setToast(errorMessage(error)));
    } else {
      scheduleVictory();
    }
  }, [settings.visibilityMode]);

  const handleFocusComplete = useCallback(
    (minutes: number) => {
      setPendingSession({
        minutes,
        label: intention.trim() || "Focus session",
        topicId: focusTopicId,
      });
      setToast("Round complete. Log it?");
    },
    [focusTopicId, intention],
  );

  const confirmSession = useCallback(
    (topicId: string) => {
      const pending = pendingSession;
      if (!pending) return;

      const subject = studyPath.subjects.find((item) =>
        item.topics.some((topic) => topic.id === topicId),
      );
      const topic = subject?.topics.find((item) => item.id === topicId);
      const session: StudySession = {
        id: makeId("session"),
        date: new Date().toISOString(),
        minutes: pending.minutes,
        label: pending.label,
        ...(subject && topic
          ? { topicId: topic.id, topicTitle: `${subject.title} · ${topic.title}` }
          : {}),
      };

      setSessions((current) => [session, ...current]);
      setPendingSession(null);
      setIntention("");
      setFocusTopicId("");
      setToast(
        `Victory logged · ${pending.minutes} minutes. Tomo is bragging.`,
      );
      celebrateSession();
    },
    [celebrateSession, pendingSession, setSessions, studyPath],
  );

  const cancelSession = useCallback(() => {
    setPendingSession(null);
    setToast("No session logged. Nothing lost, no penalty.");
  }, []);

  const handleBreakComplete = useCallback(
    (phase: "focus" | "short-break" | "long-break") => {
      setToast(
        phase === "long-break"
          ? "Long break done. The next round is yours to start."
          : "Break's over. Start the next round when you're ready.",
      );
    },
    [],
  );

  const handlePhaseChange = useCallback(
    (
      phase: "focus" | "short-break" | "long-break",
      automatic: boolean,
    ) => {
      // A skipped phase is not a completed round; never cue a break for it.
      if (!automatic || phase === "focus") return;
      const current = settingsRef.current;
      if (current.doNotDisturb) return;
      if (reduceMotion) return;
      if (current.activityAwareness && awareness?.osDnd) return;
      if (
        isWithinQuietHours(
          new Date(),
          current.quietHoursEnabled,
          current.quietHoursStart,
          current.quietHoursEnd,
        )
      ) {
        return;
      }
      if (current.breakBubbleEnabled) {
        setBreakBubble(
          phase === "long-break"
            ? "Long break. Walk away, drink something, and let your shoulders drop."
            : "Break time. Water, one slow breath, then back at it.",
        );
      }
      if (current.breakSoundEnabled) playBreakChime();
    },
    [awareness, reduceMotion],
  );

  const timer = usePomodoro({
    preset: activePreset,
    autoStart: settings.pomodoroAutoStart,
    onFocusComplete: handleFocusComplete,
    onBreakComplete: handleBreakComplete,
    onPhaseChange: handlePhaseChange,
  });
  const timerPaused =
    !timer.running &&
    timer.remainingSeconds > 0 &&
    timer.remainingSeconds < timer.durationMinutes * 60;
  const focusActive =
    timer.phase === "focus" && (timer.running || timerPaused);

  const director = useStuntDirector({
    settings,
    focusActive,
    windowVisible,
    compact,
    reduceMotion,
    osDnd: settings.activityAwareness && Boolean(awareness?.osDnd),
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
      if (
        settings.activityAwareness &&
        awareness &&
        awareness.idleSeconds >= 10 * 60
      ) {
        return;
      }
      void director.play("idle");
    },
  );

  async function handleScheduleDue(entry: ScheduleEntry) {
    const now = new Date();

    // Mark every occurrence in this grace window as handled before any await.
    // One late wake-up can never replay a stack of alerts.
    setSchedules((current) =>
      current.map((item) =>
        item.enabled && isOccurrenceDue(item, now)
          ? { ...item, lastFiredKey: occurrenceKey(item, now) }
          : item,
      ),
    );

    const current = settingsRef.current;
    const preset =
      entry.action === "preset"
        ? pomodoro.presets.find((item) => item.id === entry.presetId)
        : undefined;
    const message =
      entry.action === "show"
        ? "Tomo is on the training ground."
        : entry.action === "preset"
          ? `Preset ready: ${preset?.name ?? "your saved preset"}. Start it when you're ready.`
          : entry.message;

    // Summon-only users get a quiet note, never a self-appearing character.
    if (current.visibilityMode === "summon") {
      setScheduleNotice({
        title: entry.label,
        message,
        presetId: entry.action === "preset" ? entry.presetId : undefined,
        quiet: true,
      });
      return;
    }

    if (compact) return;
    if (timer.phase === "focus" && (timer.running || timerPaused)) return;
    if (current.doNotDisturb) return;
    if (
      isWithinQuietHours(
        now,
        current.quietHoursEnabled,
        current.quietHoursStart,
        current.quietHoursEnd,
      )
    ) {
      return;
    }
    if (budget.spent >= current.stuntBudget) return;

    try {
      if (await foregroundIsFullscreen()) return;
      if (current.activityAwareness) {
        const fresh = await activitySnapshot();
        if (
          fresh &&
          (fresh.osDnd || fresh.fullscreen || fresh.idleSeconds >= 10 * 60)
        ) {
          return;
        }
      }
    } catch {
      return;
    }

    budget.spend();
    setScheduleNotice({
      title: entry.label,
      message,
      presetId: entry.action === "preset" ? entry.presetId : undefined,
      quiet: false,
    });
    setToast(entry.label);
    if (!windowVisible) {
      try {
        await summonWindow(false);
        playEntranceRef.current();
      } catch (error) {
        setToast(errorMessage(error));
      }
    }
  }

  useScheduledAppearances({
    schedules,
    onDue: handleScheduleDue,
  });

  useEffect(() => {
    if (!breakBubble) return;
    const id = window.setTimeout(() => setBreakBubble(null), 12_000);
    return () => window.clearTimeout(id);
  }, [breakBubble]);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setSystemReducedMotion(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (settings.focusMinutes === activePreset.focusMinutes) return;
    setSettings((current) => ({
      ...current,
      focusMinutes: activePreset.focusMinutes,
    }));
  }, [activePreset.focusMinutes, setSettings, settings.focusMinutes]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(id);
  }, [toast]);

  // A successful import reloads the WebView. Surface the result on the new run
  // without writing any state before the imported values are read.
  useEffect(() => {
    if (!IMPORT_RELOAD_NOTICE) return;
    try {
      window.localStorage.removeItem(IMPORT_NOTICE_KEY);
    } catch {
      // The import itself already succeeded even if the notice cannot clear.
    }
    setToast(IMPORT_RELOAD_NOTICE);
  }, []);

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
  const focusTopics = useMemo(
    () =>
      studyPath.subjects.flatMap((subject) =>
        subject.topics
          .filter((topic) => topic.status !== "done")
          .map((topic) => ({
            id: topic.id,
            label: `${subject.title} · ${topic.title}`,
          })),
      ),
    [studyPath],
  );
  const pathPoints = pathModel.completionPoints(studyPath);
  const activeLook = pathModel.isLookUnlocked(growth.activeLook, pathPoints)
    ? growth.activeLook
    : pathModel.DEFAULT_LOOK_ID;
  const effectiveGrowth: Growth = { activeLook };

  function handleVoiceCommand(transcript: string) {
    const intent = parseVoiceCommand(transcript);
    const context: VoiceReplyContext = {
      phase: timer.phase,
      running: timer.running,
      paused: timerPaused,
      remainingSeconds: timer.remainingSeconds,
      todayFocus,
      dailyGoal: settings.dailyGoal,
    };

    switch (intent.kind) {
      case "start":
        startFocus();
        break;
      case "pause":
        if (timer.running) timer.pause();
        break;
      case "resume":
        if (!timer.running) timer.start();
        break;
      case "skip":
        skipPhase();
        break;
      case "end":
        endEarly();
        break;
      case "navigate":
        if (intent.view) setView(intent.view);
        break;
      case "add-task":
        if (intent.taskTitle) addTask(intent.taskTitle, "Voice");
        break;
      default:
        break;
    }

    let reply = voiceReply(intent, context);
    if (intent.kind === "end" && (timer.running || timerPaused)) {
      reply = "Session ended early. Nothing lost. No guilt.";
    }

    setToast(reply);
    if (voice.speakReplies && !voice.muted && !settings.doNotDisturb) {
      getTtsProvider("windows").speak(reply, {
        voiceName: voice.voiceName,
        rate: voice.rate,
      });
    }

    if (voice.retainTranscripts) {
      setVoiceHistory((current) =>
        [
          {
            id: makeId("voice"),
            at: new Date().toISOString(),
            transcript,
            reply,
          },
          ...current,
        ].slice(0, MAX_VOICE_HISTORY),
      );
    }
  }

  const voiceInput = usePushToTalk({
    config: voice,
    windowVisible,
    compact,
    onCommand: handleVoiceCommand,
    onNotice: setToast,
  });

  function updateVoice(patch: Partial<VoiceConfig>) {
    if (patch.enabled === true && !voice.consentAccepted) {
      setVoiceConsentOpen(true);
      return;
    }
    if (patch.muted === true || patch.speakReplies === false) {
      getTtsProvider("windows").cancel();
    }
    if (patch.enabled === false) {
      voiceInput.abort();
    }
    setVoice((current) => ({ ...current, ...patch }));
    if (patch.enabled !== undefined && inTauri()) {
      void setPushToTalkHotkey(voice.pttHotkey, patch.enabled).catch((error) => {
        setToast(errorMessage(error));
        if (patch.enabled) {
          setVoice((current) => ({ ...current, enabled: false }));
        }
      });
    }
  }

  async function updatePttHotkey(hotkey: string): Promise<string | null> {
    try {
      if (voice.enabled && inTauri()) {
        await setPushToTalkHotkey(hotkey, true);
      }
      setVoice((current) => ({ ...current, pttHotkey: hotkey }));
      return null;
    } catch (error) {
      return errorMessage(error);
    }
  }

  function acceptVoiceConsent() {
    setVoice((current) => ({
      ...current,
      enabled: true,
      consentAccepted: true,
    }));
    setVoiceConsentOpen(false);
    setToast("Voice armed. Hold push-to-talk, speak, and release.");
    if (inTauri()) {
      void setPushToTalkHotkey(voice.pttHotkey, true).catch((error) => {
        setToast(errorMessage(error));
        setVoice((current) => ({ ...current, enabled: false }));
      });
    }
  }

  function cancelVoiceConsent() {
    setVoiceConsentOpen(false);
  }

  function testVoice() {
    const provider = getTtsProvider("windows");
    if (!provider.isSupported()) {
      setToast("No speech voices are available in this WebView.");
      return;
    }
    const played = provider.speak(
      "Tomo here. Loud, local, and not cloning anybody.",
      { voiceName: voice.voiceName, rate: voice.rate },
    );
    setToast(played ? "Voice test playing." : "No speech voices are available.");
  }

  function clearVoiceHistory() {
    setVoiceHistory([]);
    setToast("Saved transcripts cleared. Audio was never stored.");
  }

  useEffect(() => {
    if (compact) voiceInput.abort();
  }, [compact, voiceInput.abort]);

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

  async function updateAutostart(enabled: boolean) {
    try {
      await setAutostart(enabled);
      setSettings((current) => ({ ...current, autostart: enabled }));
      setToast(
        enabled
          ? "Tomo will start with Windows. One Run entry, nothing hidden."
          : "Tomo will not start with Windows.",
      );
    } catch (error) {
      setToast(errorMessage(error));
    }
  }

  async function updateStartHidden(enabled: boolean) {
    try {
      await setStartHidden(enabled);
      setSettings((current) => ({ ...current, startHidden: enabled }));
      setToast(
        enabled
          ? "Next launch stays in the tray until you call him."
          : "Next launch follows your visibility mode.",
      );
    } catch (error) {
      setToast(errorMessage(error));
    }
  }

  function updatePomodoroConfig(next: PomodoroConfig) {
    setPomodoro(next);
    const preset = getActivePreset(next);
    if (preset.focusMinutes !== settings.focusMinutes) {
      updateSettings({ focusMinutes: preset.focusMinutes });
    }
  }

  function selectPomodoroPreset(id: string) {
    const preset = pomodoro.presets.find((item) => item.id === id);
    if (!preset) return;
    updatePomodoroConfig({ ...pomodoro, activePresetId: id });
  }

  function skipPhase() {
    const wasFocus = timer.phase === "focus";
    timer.skip();
    setToast(
      wasFocus
        ? "Focus skipped. No penalty, no lost round."
        : "Break skipped. Back to it when you're ready.",
    );
  }

  function endEarly() {
    const fullSeconds = timer.durationMinutes * 60;
    const untouched =
      !timer.running && timer.remainingSeconds === fullSeconds;
    if (untouched) {
      setToast("No session running. Nothing to end.");
      return;
    }
    timer.endEarly();
    setToast("Session ended early. No penalty, no guilt.");
  }

  async function updateHotkey(hotkey: string): Promise<string | null> {
    try {
      await setSummonHotkey(hotkey);
      updateSettings({ summonHotkey: hotkey });
      setHotkeyNotice(null);
      setToast(`Summon hotkey set to ${formatHotkey(hotkey)}.`);
      return null;
    } catch (error) {
      return errorMessage(error);
    }
  }

  function exportData() {
    try {
      const backup = createBackup(getAppStorage(), {
        appVersion: APP_VERSION,
      });
      if (Object.keys(backup.values).length === 0) {
        setToast("No local data to export yet. Add a task or start a session first.");
        return;
      }
      downloadTextFile(backupFileName(), serializeBackup(backup));
      setToast(
        `Backup exported · ${describeBackup(summarizeBackupFile(backup))}.`,
      );
    } catch (error) {
      setToast(`Export failed · ${errorMessage(error)}`);
    }
  }

  async function importData(file: File) {
    let text: string;
    try {
      text = await file.text();
    } catch {
      setToast("Import failed · Tomo could not read that file.");
      return;
    }

    const parsed = parseBackup(text);
    if (!parsed.ok) {
      setToast(`Import failed · ${parsed.error}`);
      return;
    }

    const exportedAt = Date.parse(parsed.file.exportedAt);
    const when = Number.isNaN(exportedAt)
      ? "an unknown date"
      : new Date(exportedAt).toLocaleString();
    const confirmed = window.confirm(
      `Import ${parsed.summary.keys} Tomo records from ${when}?\n\n${describeBackup(parsed.summary)}\n\nThis replaces matching local records. Export a backup first if you need the current data.`,
    );
    if (!confirmed) {
      setToast("Import canceled. Nothing changed.");
      return;
    }

    await flushAppStorage();
    const result = await importAppData(parsed.values);
    if (!result.ok) {
      const failed = result.failedKey
        ? result.failedKey.replace(/^tomo\./, "").replace(/\.v\d+$/, "")
        : "local data";
      setToast(
        result.rolledBack
          ? `Import failed while saving ${failed}. Previous data was restored.`
          : `Import failed while saving ${failed}. Check Tomo's storage and try again.`,
      );
      return;
    }

    // Reload immediately so no old in-memory state can write over the imported
    // values. The short-lived notice is handed across the reload in local
    // storage, which survives a WebView reload more reliably than session
    // storage. It expires so a stale notice never hides a later normal launch.
    try {
      window.localStorage.setItem(
        IMPORT_NOTICE_KEY,
        JSON.stringify({
          text: `Imported ${result.written} records. Tomo is using the imported data now.`,
          at: Date.now(),
        }),
      );
    } catch {
      // The import still succeeded if the notice cannot be saved.
    }
    window.location.reload();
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
      await flushAppStorage();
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
    // "Start focus" always means a focus round. A running break is skipped
    // first instead of quietly starting the next clock as break time.
    if (timer.phase !== "focus") timer.skip();
    if (!timer.running) timer.start();
  }

  async function clearData() {
    const confirmed = window.confirm(
      "Clear all local tasks, sessions, study path, ranks, looks, schedules, Pomodoro presets, voice preferences, saved transcripts, startup preferences, and preferences? This cannot be undone.",
    );
    if (!confirmed) return;

    const report = await clearAppData();

    setTasks(defaultTasks.map((task) => ({ ...task })));
    setSessions([]);
    setSettings({ ...defaultSettings });
    setStudyPath(pathModel.normalizePath(pathModel.DEFAULT_PATH));
    setGrowth({ ...pathModel.DEFAULT_GROWTH });
    setSuggestions([]);
    setUndoStack([]);
    setPomodoro(normalizePomodoroConfig(DEFAULT_POMODORO_CONFIG));
    setSchedules([]);
    setVoice({ ...DEFAULT_VOICE_CONFIG });
    setVoiceHistory([]);
    setVoiceConsentOpen(false);
    setHotkeyNotice(null);
    voiceInput.abort();
    getTtsProvider("windows").cancel();
    setPendingSession(null);
    setFocusTopicId("");
    setScheduleNotice(null);
    setBreakBubble(null);
    setIntention("");
    timer.endEarly();
    if (timer.phase !== "focus") timer.skip();
    if (sessionStuntTimer.current !== null) {
      window.clearTimeout(sessionStuntTimer.current);
      sessionStuntTimer.current = null;
    }
    budget.reset();
    director.cancel();

    const nativeResults = await Promise.allSettled([
      setVisibilityMode("always"),
      setSummonHotkey(DEFAULT_SUMMON_HOTKEY),
      setPushToTalkHotkey(DEFAULT_PTT_HOTKEY, false),
      setStartHidden(false),
      setAutostart(false),
    ]);
    const nativeFailed = nativeResults.some(
      (result) => result.status === "rejected",
    );

    if (report.remaining > 0) {
      setToast(
        "Some local records could not be removed. Restart Tomo and try again.",
      );
    } else if (nativeFailed) {
      setToast(
        `Local data cleared and verified · ${report.removed} records removed. A native setting could not be reset.`,
      );
    } else {
      setToast(
        `Local data cleared and verified · ${report.removed} records removed.`,
      );
    }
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
              {scheduleNotice ? (
                <div
                  className={`schedule-notice ${scheduleNotice.quiet ? "is-quiet" : ""}`}
                  role="status"
                >
                  <span className="schedule-notice__dot" />
                  <div className="schedule-notice__copy">
                    <strong>
                      {scheduleNotice.quiet
                        ? `Holding a note · ${scheduleNotice.title}`
                        : scheduleNotice.title}
                    </strong>
                    <p>{scheduleNotice.message}</p>
                  </div>
                  <div className="schedule-notice__actions">
                    {scheduleNotice.presetId ? (
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() => {
                          const preset = pomodoro.presets.find(
                            (item) => item.id === scheduleNotice.presetId,
                          );
                          if (preset) {
                            // Offering selects the preset; it never starts it.
                            setPomodoro((state) => ({
                              ...state,
                              activePresetId: preset.id,
                            }));
                            setSettings((state) => ({
                              ...state,
                              focusMinutes: preset.focusMinutes,
                            }));
                          }
                          setView("focus");
                          setScheduleNotice(null);
                        }}
                      >
                        Use preset
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="button button--ghost button--icon"
                      aria-label="Dismiss schedule note"
                      onClick={() => setScheduleNotice(null)}
                    >
                      <Icon name="x" size={14} />
                    </button>
                  </div>
                </div>
              ) : null}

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
                  presets={pomodoro.presets}
                  activePresetId={pomodoro.activePresetId}
                  onPresetChange={selectPomodoroPreset}
                  topics={focusTopics}
                  focusTopicId={focusTopicId}
                  onFocusTopicChange={setFocusTopicId}
                  intention={intention}
                  onIntentionChange={setIntention}
                  onSkip={skipPhase}
                  onEndEarly={endEarly}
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
                  pomodoro={pomodoro}
                  schedules={schedules}
                  awareness={awareness}
                  voice={voice}
                  speechVoices={speechVoices}
                  voiceListening={voiceInput.listening}
                  voiceHistoryCount={voiceHistory.length}
                  onChange={updateSettings}
                  onClearData={() => void clearData()}
                  onExportData={exportData}
                  onImportData={(file) => void importData(file)}
                  hotkeyNotice={hotkeyNotice}
                  onHotkeyChange={updateHotkey}
                  onPreviewStunt={director.preview}
                  onQuit={() => void quit()}
                  onAutostartChange={(enabled) => void updateAutostart(enabled)}
                  onStartHiddenChange={(enabled) =>
                    void updateStartHidden(enabled)
                  }
                  onPomodoroChange={updatePomodoroConfig}
                  onSchedulesChange={setSchedules}
                  onVoiceChange={updateVoice}
                  onPttHotkeyChange={updatePttHotkey}
                  onTestVoice={testVoice}
                  onClearVoiceHistory={clearVoiceHistory}
                />
              ) : null}
            </main>
          </div>
        </>
      )}

      {breakBubble && !compact ? (
        <div className="break-bubble" role="status">
          <span className="break-bubble__mark">
            <Icon name="leaf" size={18} />
          </span>
          <div>
            <strong>Break cue</strong>
            <p>{breakBubble}</p>
          </div>
          <button
            type="button"
            className="button button--ghost button--icon"
            aria-label="Dismiss break cue"
            onClick={() => setBreakBubble(null)}
          >
            <Icon name="x" size={14} />
          </button>
        </div>
      ) : null}

      {!compact ? (
        <VoiceDock
          enabled={voice.enabled}
          listening={voiceInput.listening}
          interim={voiceInput.interim}
          error={voiceInput.error}
          hotkey={voice.pttHotkey}
          onStart={voiceInput.start}
          onStop={voiceInput.stop}
          onDismissError={voiceInput.clearError}
        />
      ) : null}

      <StuntOverlay stunt={director.current} />

      {voiceConsentOpen ? (
        <VoiceConsent
          onAccept={acceptVoiceConsent}
          onCancel={cancelVoiceConsent}
        />
      ) : null}

      {pendingSession ? (
        <SessionConfirm
          session={pendingSession}
          topics={focusTopics}
          onConfirm={confirmSession}
          onCancel={cancelSession}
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
