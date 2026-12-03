import type {
  AppearanceSchedule,
  ScheduleDecision,
} from "../schedule/model";
import { Icon } from "./Icon";

export type DeliverDecision = Extract<ScheduleDecision, { type: "deliver" }>;

export type AppearanceNoticeState = {
  schedule: AppearanceSchedule;
  decision: DeliverDecision;
} | null;

const ACTION_KEYS = {
  show: "TOMO APPEARED",
  prompt: "A SCHEDULED PROMPT",
  pomodoro: "POMODORO OFFER",
} as const;

const ACTION_COPY = {
  show: "Tomo showed up because this was on your schedule.",
  prompt: "A prompt from your schedule. Nothing is running.",
  pomodoro: "A preset is ready. Opening it never starts a session.",
} as const;

/**
 * One calm card for a delivered schedule. The primary action never starts a
 * timer; Pomodoro offers open the focus room with the preset selected and wait
 * for the user to press Start.
 */
export function ScheduleNotice({
  notice,
  presetName,
  onDismiss,
  onOpenFocus,
}: {
  notice: NonNullable<AppearanceNoticeState>;
  presetName: string | null;
  onDismiss: () => void;
  onOpenFocus: () => void;
}) {
  const { schedule } = notice;
  const opensFocus = schedule.action !== "show";
  const primaryLabel =
    schedule.action === "pomodoro"
      ? "Open focus room"
      : schedule.action === "prompt"
        ? "Open focus room"
        : "Got it";

  return (
    <aside className="appearance-notice" role="status" aria-live="polite">
      <div className="appearance-notice__top">
        <span className="appearance-notice__badge">
          <Icon name="calendar" size={13} />
          {ACTION_KEYS[schedule.action]}
        </span>
        <button
          type="button"
          className="button button--ghost button--icon appearance-notice__close"
          onClick={onDismiss}
          aria-label="Dismiss scheduled appearance"
          title="Dismiss"
        >
          <Icon name="x" size={14} />
        </button>
      </div>
      <strong>{schedule.title}</strong>
      <p>{schedule.message || ACTION_COPY[schedule.action]}</p>
      {schedule.action === "pomodoro" ? (
        <small>
          {presetName
            ? `Preset: ${presetName}. You choose when to start.`
            : "Choose a preset in the focus room. You choose when to start."}
        </small>
      ) : (
        <small>You choose whether to start. Schedules never start a session.</small>
      )}
      <div className="appearance-notice__actions">
        <button
          type="button"
          className="button button--primary button--small"
          onClick={opensFocus ? onOpenFocus : onDismiss}
        >
          {primaryLabel}
        </button>
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={onDismiss}
        >
          {opensFocus ? "Not now" : "Dismiss"}
        </button>
      </div>
    </aside>
  );
}
