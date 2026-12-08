import { invoke } from "@tauri-apps/api/core";
import type { VisibilityMode } from "../types";
import { inTauri } from "./tauri";

export const VISIBILITY_EVENT = "tomo://visibility";
export const SUMMON_EVENT = "tomo://summon";
export const COMPACT_EVENT = "tomo://compact";
export const QUIT_EVENT = "tomo://quit-requested";
export const PTT_START_EVENT = "tomo://ptt-start";
export const PTT_STOP_EVENT = "tomo://ptt-stop";

export type ActivitySnapshot = {
  fullscreen: boolean;
  osDnd: boolean;
  idleSeconds: number;
  state: string;
  checkedAt: number;
};

export type LaunchPreferences = {
  autostart: boolean;
  startHidden: boolean;
};

export async function applyLaunchVisibility(
  mode: VisibilityMode,
  startHidden = false,
) {
  if (!inTauri()) return;
  await invoke("apply_launch_visibility", { mode, startHidden });
}

export async function getLaunchPreferences(): Promise<LaunchPreferences> {
  if (!inTauri()) return { autostart: false, startHidden: false };
  return invoke<LaunchPreferences>("launch_preferences");
}

export async function setAutostart(enabled: boolean) {
  if (!inTauri()) return;
  await invoke("set_autostart", { enabled });
}

export async function setStartHidden(enabled: boolean) {
  if (!inTauri()) return;
  await invoke("set_start_hidden", { enabled });
}

export async function summonWindow(focus = true) {
  if (!inTauri()) return;
  await invoke("summon_window", { focus });
}

export async function hideWindow() {
  if (!inTauri()) return;
  await invoke("hide_window");
}

export async function setCompactWindow(compact: boolean) {
  if (!inTauri()) return;
  await invoke("set_compact_window", { compact });
}

export async function setSummonHotkey(hotkey: string) {
  if (!inTauri()) return;
  await invoke("set_summon_hotkey", { hotkey });
}

/**
 * Registers or removes the push-to-talk accelerator. The native side emits
 * press/release events only; it never opens the microphone itself.
 */
export async function setPushToTalkHotkey(hotkey: string, enabled: boolean) {
  if (!inTauri()) return;
  await invoke("set_ptt_hotkey", { hotkey, enabled });
}

export async function setVisibilityMode(mode: VisibilityMode) {
  if (!inTauri()) return;
  await invoke("set_visibility_mode", { mode });
}

export async function quitTomo() {
  if (!inTauri()) return;
  await invoke("quit_tomo");
}

/**
 * True when the foreground Windows app covers its whole monitor. Stunts use
 * this to stay quiet behind games, video players, and borderless fullscreen
 * apps. Outside Tauri (or on non-Windows) it is always false.
 */
export async function foregroundIsFullscreen() {
  if (!inTauri()) return false;
  try {
    return await invoke<boolean>("foreground_is_fullscreen");
  } catch {
    return false;
  }
}

/**
 * Opt-in activity snapshot. The native side reads only the foreground
 * fullscreen state, the Windows notification state, and the last-input tick.
 * It never reads keys, screen pixels, window titles, or content.
 */
export async function activitySnapshot(): Promise<ActivitySnapshot | null> {
  if (!inTauri()) return null;
  try {
    const result = await invoke<{
      fullscreen: boolean;
      osDnd: boolean;
      idleSeconds: number;
      state: string;
    }>("activity_snapshot");
    return { ...result, checkedAt: Date.now() };
  } catch {
    return null;
  }
}

export function errorMessage(error: unknown) {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  return "Tomo could not finish that request.";
}
