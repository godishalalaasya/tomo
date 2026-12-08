use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant};

use tauri::{
    menu::MenuBuilder,
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, LogicalSize, Manager, PhysicalPosition, PhysicalSize, WindowEvent,
};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};

mod storage;

const DEFAULT_WIDTH: f64 = 1180.0;
const DEFAULT_HEIGHT: f64 = 760.0;
const MIN_WIDTH: f64 = 980.0;
const MIN_HEIGHT: f64 = 640.0;

const COMPACT_WIDTH: f64 = 320.0;
const COMPACT_HEIGHT: f64 = 400.0;
const COMPACT_MIN_WIDTH: f64 = 300.0;
const COMPACT_MIN_HEIGHT: f64 = 380.0;

const DEFAULT_SUMMON_HOTKEY: &str = "Alt+Shift+T";

struct AppState {
    quitting: AtomicBool,
    compact: AtomicBool,
    visible: AtomicBool,
    normal_maximized: AtomicBool,
    pending_maximize: AtomicBool,
    startup_hidden: AtomicBool,
    window_state_ready: AtomicBool,
    normal_bounds: Mutex<Option<(PhysicalPosition<i32>, PhysicalSize<u32>)>>,
    summon_hotkey: Mutex<Option<Shortcut>>,
    ptt_hotkey: Mutex<Option<Shortcut>>,
    last_bounds_save: Mutex<Option<Instant>>,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            quitting: AtomicBool::new(false),
            compact: AtomicBool::new(false),
            visible: AtomicBool::new(false),
            normal_maximized: AtomicBool::new(false),
            pending_maximize: AtomicBool::new(false),
            startup_hidden: AtomicBool::new(false),
            window_state_ready: AtomicBool::new(false),
            normal_bounds: Mutex::new(None),
            summon_hotkey: Mutex::new(None),
            ptt_hotkey: Mutex::new(None),
            last_bounds_save: Mutex::new(None),
        }
    }
}

fn emit_visibility(app: &AppHandle, visible: bool) {
    let state = app.state::<AppState>();
    if state.visible.swap(visible, Ordering::SeqCst) != visible {
        let _ = app.emit("tomo://visibility", visible);
    }
}

fn show_main(app: &AppHandle, focus: bool, summon: bool) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };

    let _ = window.unminimize();
    let _ = window.show();
    if app
        .state::<AppState>()
        .pending_maximize
        .swap(false, Ordering::SeqCst)
    {
        let _ = window.maximize();
    }
    if focus {
        let _ = window.set_focus();
    }
    emit_visibility(app, true);
    if summon {
        let _ = app.emit("tomo://summon", ());
    }
}

fn hide_main(app: &AppHandle) {
    save_window_state(app);
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.hide();
    }
    emit_visibility(app, false);
}

fn work_area_for(window: &tauri::WebviewWindow) -> Option<(PhysicalPosition<i32>, PhysicalSize<u32>)> {
    let monitor = window
        .current_monitor()
        .ok()
        .flatten()
        .or_else(|| window.primary_monitor().ok().flatten())?;
    Some((monitor.work_area().position, monitor.work_area().size))
}

#[derive(Clone, Copy, serde::Serialize, serde::Deserialize)]
struct SavedWindowState {
    x: i32,
    y: i32,
    width: u32,
    height: u32,
    maximized: bool,
}

fn window_state_file(app: &AppHandle) -> Option<std::path::PathBuf> {
    app.path()
        .app_config_dir()
        .ok()
        .map(|dir| dir.join("window-state.json"))
}

fn read_window_state(app: &AppHandle) -> Option<SavedWindowState> {
    let path = window_state_file(app)?;
    let data = std::fs::read_to_string(path).ok()?;
    serde_json::from_str(&data).ok()
}

fn write_window_state(app: &AppHandle, state: SavedWindowState) {
    let Some(path) = window_state_file(app) else {
        return;
    };
    if let Some(parent) = path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    let Ok(data) = serde_json::to_string_pretty(&state) else {
        return;
    };
    // Write a sibling file first so a crash cannot leave a half-written
    // window-state.json behind.
    let temp = path.with_extension("json.tmp");
    if std::fs::write(&temp, data).is_ok() {
        let _ = std::fs::rename(&temp, &path);
    }
}

fn save_window_state_now(app: &AppHandle) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let state = app.state::<AppState>();
    // Creation and restore emit resize/move events before setup finishes. Do
    // not let those default events overwrite the user's saved bounds.
    if !state.window_state_ready.load(Ordering::SeqCst) {
        return;
    }
    let compact = state.compact.load(Ordering::SeqCst);

    let (position, size, maximized) = if compact {
        let bounds = state.normal_bounds.lock().ok().and_then(|bounds| *bounds);
        let Some((position, size)) = bounds else {
            return;
        };
        (
            position,
            size,
            state.normal_maximized.load(Ordering::SeqCst),
        )
    } else {
        if window.is_minimized().unwrap_or(false) {
            return;
        }
        let Ok(position) = window.outer_position() else {
            return;
        };
        let Ok(size) = window.inner_size() else {
            return;
        };
        (
            position,
            size,
            window.is_maximized().unwrap_or(false)
                || state.pending_maximize.load(Ordering::SeqCst),
        )
    };

    let scale = window.scale_factor().unwrap_or(1.0);
    let mut saved = if maximized {
        // Keep the last normal bounds; a maximized window's size is not a
        // useful restore target for the next unmaximize.
        read_window_state(app).unwrap_or(SavedWindowState {
            x: position.x,
            y: position.y,
            width: DEFAULT_WIDTH.round() as u32,
            height: DEFAULT_HEIGHT.round() as u32,
            maximized: true,
        })
    } else {
        SavedWindowState {
            x: position.x,
            y: position.y,
            width: (size.width as f64 / scale).round() as u32,
            height: (size.height as f64 / scale).round() as u32,
            maximized: false,
        }
    };
    saved.maximized = maximized;
    write_window_state(app, saved);
}

fn save_window_state(app: &AppHandle) {
    if let Ok(mut last) = app.state::<AppState>().last_bounds_save.lock() {
        *last = Some(Instant::now());
    }
    save_window_state_now(app);
}

fn save_window_state_throttled(app: &AppHandle) {
    let state = app.state::<AppState>();
    if !state.window_state_ready.load(Ordering::SeqCst) {
        return;
    }
    let now = Instant::now();
    let should_save = if let Ok(mut last) = state.last_bounds_save.lock() {
        let due = last.map_or(true, |at| now.duration_since(at) >= Duration::from_millis(500));
        if due {
            *last = Some(now);
        }
        due
    } else {
        true
    };
    if should_save {
        save_window_state_now(app);
    }
}

fn intersection_area(
    a: (i32, i32, u32, u32),
    b: (i32, i32, u32, u32),
) -> i64 {
    let left = a.0.max(b.0) as i64;
    let top = a.1.max(b.1) as i64;
    let right = (a.0 as i64 + a.2 as i64).min(b.0 as i64 + b.2 as i64);
    let bottom = (a.1 as i64 + a.3 as i64).min(b.1 as i64 + b.3 as i64);
    if right <= left || bottom <= top {
        0
    } else {
        (right - left) * (bottom - top)
    }
}

fn restore_window_state(app: &AppHandle, window: &tauri::WebviewWindow) {
    let Some(saved) = read_window_state(app) else {
        return;
    };

    // Saved sizes are logical. Find the target monitor first, then convert with
    // that monitor's scale factor so mixed-DPI setups restore the intended
    // logical size instead of the primary monitor's physical size.
    let current_scale = window.scale_factor().unwrap_or(1.0);
    let rough_width = ((saved.width as f64 * current_scale).round() as u32).max(1);
    let rough_height = ((saved.height as f64 * current_scale).round() as u32).max(1);
    let saved_rect = (saved.x, saved.y, rough_width, rough_height);

    let monitors = window.available_monitors().unwrap_or_default();
    let mut best: Option<(PhysicalPosition<i32>, PhysicalSize<u32>, f64, i64)> = None;
    for monitor in monitors {
        let area = monitor.work_area();
        let area_rect = (area.position.x, area.position.y, area.size.width, area.size.height);
        let overlap = intersection_area(saved_rect, area_rect);
        if overlap > 0
            && best
                .as_ref()
                .map_or(true, |(_, _, _, best_overlap)| overlap > *best_overlap)
        {
            best = Some((
                area.position,
                area.size,
                monitor.scale_factor(),
                overlap,
            ));
        }
    }

    if let Some((area_position, area_size, target_scale, _)) = best {
        let min_width = (MIN_WIDTH * target_scale).round().max(1.0) as u32;
        let min_height = (MIN_HEIGHT * target_scale).round().max(1.0) as u32;
        let width = ((saved.width as f64 * target_scale).round() as u32)
            .max(min_width)
            .min(area_size.width);
        let height = ((saved.height as f64 * target_scale).round() as u32)
            .max(min_height)
            .min(area_size.height);
        let max_x = area_position.x + area_size.width as i32 - width as i32;
        let max_y = area_position.y + area_size.height as i32 - height as i32;
        let x = saved.x.clamp(area_position.x, max_x.max(area_position.x));
        let y = saved.y.clamp(area_position.y, max_y.max(area_position.y));
        let _ = window.set_size(PhysicalSize::new(width, height));
        let _ = window.set_position(PhysicalPosition::new(x, y));
    } else {
        // The monitor layout changed or the saved position is unusable.
        let mut fallback_width = DEFAULT_WIDTH;
        let mut fallback_height = DEFAULT_HEIGHT;
        if let Some(monitor) = window.primary_monitor().ok().flatten() {
            let work = monitor.work_area();
            let monitor_scale = monitor.scale_factor();
            let work_width = work.size.width as f64 / monitor_scale;
            let work_height = work.size.height as f64 / monitor_scale;
            if work_width >= 640.0 && work_height >= 480.0 {
                fallback_width = fallback_width.min(work_width);
                fallback_height = fallback_height.min(work_height);
            }
        }
        let _ = window.set_size(LogicalSize::new(fallback_width, fallback_height));
        let _ = window.center();
    }

    if saved.maximized {
        // Do not maximize a hidden window; the show path applies this after
        // the window is actually visible.
        app.state::<AppState>()
            .pending_maximize
            .store(true, Ordering::SeqCst);
    }
}

fn enter_compact(app: &AppHandle) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };

    let state = app.state::<AppState>();
    if !state.compact.swap(true, Ordering::SeqCst) {
        // A hidden launch can still be waiting to apply a saved maximized
        // state. Keep that intent for the full window instead of maximizing
        // the compact form.
        let was_maximized = window.is_maximized().unwrap_or(false)
            || state.pending_maximize.swap(false, Ordering::SeqCst);
        state
            .normal_maximized
            .store(was_maximized, Ordering::SeqCst);

        // Capture the last normal bounds, not the maximized rectangle. When
        // maximized, window-state.json already holds those bounds because
        // saves made while maximized preserve them. Read it before restoring,
        // since unmaximize is asynchronous and the current rectangle may still
        // be the maximized one.
        let scale = window.scale_factor().unwrap_or(1.0);
        let bounds = if was_maximized {
            read_window_state(app).map(|saved| {
                (
                    PhysicalPosition::new(saved.x, saved.y),
                    PhysicalSize::new(
                        (saved.width as f64 * scale).round().max(1.0) as u32,
                        (saved.height as f64 * scale).round().max(1.0) as u32,
                    ),
                )
            })
        } else {
            match (window.outer_position(), window.inner_size()) {
                (Ok(position), Ok(size)) => Some((position, size)),
                _ => None,
            }
        };
        if let Some(bounds) = bounds {
            if let Ok(mut current) = state.normal_bounds.lock() {
                *current = Some(bounds);
            }
        }
        if window.is_maximized().unwrap_or(false) {
            let _ = window.unmaximize();
        }

        let _ = window.set_min_size(Some(LogicalSize::new(
            COMPACT_MIN_WIDTH,
            COMPACT_MIN_HEIGHT,
        )));
        let _ = window.set_resizable(false);
        let _ = window.set_size(LogicalSize::new(COMPACT_WIDTH, COMPACT_HEIGHT));

        if let Some((area_position, area_size)) = work_area_for(&window) {
            let width = (COMPACT_WIDTH * scale).round() as i32;
            let height = (COMPACT_HEIGHT * scale).round() as i32;
            let margin = (18.0 * scale).round() as i32;
            let x = area_position.x + area_size.width as i32 - width - margin;
            let y = area_position.y + area_size.height as i32 - height - margin;
            let _ = window.set_position(PhysicalPosition::new(x.max(area_position.x), y.max(area_position.y)));
        }
    }

    let _ = app.emit("tomo://compact", true);
    show_main(app, true, true);
}

fn restore_full(app: &AppHandle) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };

    let state = app.state::<AppState>();
    let was_compact = state.compact.load(Ordering::SeqCst);

    let _ = window.unminimize();
    let _ = window.set_min_size(Some(LogicalSize::new(MIN_WIDTH, MIN_HEIGHT)));
    let _ = window.set_resizable(true);

    if was_compact {
        let was_maximized = state.normal_maximized.swap(false, Ordering::SeqCst);
        let bounds = state
            .normal_bounds
            .lock()
            .ok()
            .and_then(|mut bounds| bounds.take());
        if let Some((position, size)) = bounds {
            let _ = window.set_size(PhysicalSize::new(size.width, size.height));
            let _ = window.set_position(position);
        } else {
            let _ = window.center();
        }
        if was_maximized {
            // The show path maximizes after the window is visible, so a hidden
            // wake never flashes a full-screen window.
            state.pending_maximize.store(true, Ordering::SeqCst);
        }
        // Stay marked compact until the normal bounds are restored, so resize
        // events during the transition cannot overwrite the saved full-window
        // bounds with the compact size.
        state.compact.store(false, Ordering::SeqCst);
        let _ = app.emit("tomo://compact", false);
    }
}

fn summon(app: &AppHandle) {
    restore_full(app);
    show_main(app, true, true);
}

fn register_ptt_hotkey(app: &AppHandle, hotkey: &str) -> Result<(), String> {
    let next = Shortcut::try_from(hotkey)
        .map_err(|_| "That push-to-talk key isn't supported by Windows.".to_string())?;
    let state = app.state::<AppState>();
    let mut current = state
        .ptt_hotkey
        .lock()
        .map_err(|_| "The push-to-talk shortcut is unavailable.".to_string())?;

    if current.as_ref() == Some(&next) {
        return Ok(());
    }

    let shortcuts = app.global_shortcut();
    shortcuts.register(next).map_err(|error| {
        format!(
            "Windows would not register {hotkey} for push-to-talk. Another app may already use it. ({error})"
        )
    })?;

    if let Some(previous) = *current {
        let _ = shortcuts.unregister(previous);
    }
    *current = Some(next);
    Ok(())
}

fn unregister_ptt_hotkey(app: &AppHandle) -> Result<(), String> {
    let state = app.state::<AppState>();
    let mut current = state
        .ptt_hotkey
        .lock()
        .map_err(|_| "The push-to-talk shortcut is unavailable.".to_string())?;
    if let Some(previous) = current.take() {
        let _ = app.global_shortcut().unregister(previous);
    }
    Ok(())
}

fn register_summon_hotkey(app: &AppHandle, hotkey: &str) -> Result<(), String> {
    let next = Shortcut::try_from(hotkey)
        .map_err(|_| "That key combination isn't supported by Windows.".to_string())?;
    let state = app.state::<AppState>();
    let mut current = state
        .summon_hotkey
        .lock()
        .map_err(|_| "The summon shortcut is unavailable.".to_string())?;

    if current.as_ref() == Some(&next) {
        return Ok(());
    }

    let shortcuts = app.global_shortcut();
    shortcuts.register(next).map_err(|error| {
        format!("Windows would not register {hotkey}. Another app may already use it. ({error})")
    })?;

    if let Some(previous) = *current {
        let _ = shortcuts.unregister(previous);
    }
    *current = Some(next);
    Ok(())
}

fn visibility_file(app: &AppHandle) -> Option<std::path::PathBuf> {
    app.path()
        .app_config_dir()
        .ok()
        .map(|dir| dir.join("visibility.txt"))
}

fn persist_visibility(app: &AppHandle, mode: &str) {
    let Some(path) = visibility_file(app) else {
        return;
    };
    if let Some(parent) = path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    let _ = std::fs::write(path, mode);
}

fn launch_mode(app: &AppHandle) -> String {
    visibility_file(app)
        .and_then(|path| std::fs::read_to_string(path).ok())
        .map(|mode| mode.trim().to_string())
        .filter(|mode| !mode.is_empty())
        .unwrap_or_else(|| "always".to_string())
}

fn start_hidden_file(app: &AppHandle) -> Option<std::path::PathBuf> {
    app.path()
        .app_config_dir()
        .ok()
        .map(|dir| dir.join("start-hidden.txt"))
}

fn persist_start_hidden(app: &AppHandle, enabled: bool) {
    let Some(path) = start_hidden_file(app) else {
        return;
    };
    if let Some(parent) = path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    let _ = std::fs::write(path, if enabled { "1" } else { "0" });
}

fn read_start_hidden(app: &AppHandle) -> bool {
    start_hidden_file(app)
        .and_then(|path| std::fs::read_to_string(path).ok())
        .map(|value| value.trim() == "1")
        .unwrap_or(false)
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct LaunchPreferences {
    autostart: bool,
    start_hidden: bool,
}

#[tauri::command]
fn launch_preferences(app: AppHandle) -> LaunchPreferences {
    LaunchPreferences {
        autostart: autostart_enabled(),
        start_hidden: read_start_hidden(&app),
    }
}

#[tauri::command]
async fn set_start_hidden(app: AppHandle, enabled: bool) -> Result<(), String> {
    persist_start_hidden(&app, enabled);
    Ok(())
}

#[cfg(windows)]
fn autostart_command() -> Result<String, String> {
    let executable = std::env::current_exe()
        .map_err(|error| format!("Could not locate Tomo's executable. ({error})"))?;
    Ok(format!("\"{}\"", executable.display()))
}

#[cfg(windows)]
fn autostart_enabled() -> bool {
    windows_startup::is_enabled()
}

#[cfg(not(windows))]
fn autostart_enabled() -> bool {
    false
}

#[cfg(windows)]
fn sync_autostart_command() {
    if windows_startup::is_enabled() {
        if let Ok(command) = autostart_command() {
            let _ = windows_startup::set_enabled(true, &command);
        }
    }
}

#[cfg(not(windows))]
fn sync_autostart_command() {}

#[tauri::command]
async fn set_autostart(enabled: bool) -> Result<(), String> {
    #[cfg(windows)]
    {
        let command = autostart_command()?;
        windows_startup::set_enabled(enabled, &command)
    }
    #[cfg(not(windows))]
    {
        if enabled {
            Err("Starting with Windows is only available in the Windows build.".to_string())
        } else {
            Ok(())
        }
    }
}

#[tauri::command]
async fn apply_launch_visibility(
    app: AppHandle,
    mode: String,
    start_hidden: bool,
) -> Result<(), String> {
    persist_visibility(&app, &mode);
    let force_hidden = app
        .state::<AppState>()
        .startup_hidden
        .swap(false, Ordering::SeqCst);
    if start_hidden || force_hidden {
        hide_main(&app);
        return Ok(());
    }
    match mode.as_str() {
        "always" => summon(&app),
        // "Only when I call him" and "Hidden until a timer/reminder" both start
        // out of sight. The latter is woken by a finished focus session.
        _ => hide_main(&app),
    }
    Ok(())
}

/// Stores the visibility preference for the next launch without changing the
/// current window. Switching to call mode should not yank Tomo off screen while
/// the user is still in Settings.
#[tauri::command]
async fn set_visibility_mode(app: AppHandle, mode: String) -> Result<(), String> {
    persist_visibility(&app, &mode);
    Ok(())
}

#[tauri::command]
async fn summon_window(app: AppHandle, focus: bool) -> Result<(), String> {
    restore_full(&app);
    show_main(&app, focus, true);
    Ok(())
}

#[tauri::command]
async fn hide_window(app: AppHandle) -> Result<(), String> {
    hide_main(&app);
    Ok(())
}

#[tauri::command]
async fn set_compact_window(app: AppHandle, compact: bool) -> Result<(), String> {
    if compact {
        enter_compact(&app);
    } else {
        summon(&app);
    }
    Ok(())
}

#[tauri::command]
async fn set_summon_hotkey(app: AppHandle, hotkey: String) -> Result<(), String> {
    register_summon_hotkey(&app, hotkey.trim())
}

/// Enables or removes the push-to-talk accelerator. The native layer only
/// forwards press and release events to the WebView; it never captures audio.
#[tauri::command]
async fn set_ptt_hotkey(app: AppHandle, hotkey: String, enabled: bool) -> Result<(), String> {
    if enabled {
        register_ptt_hotkey(&app, hotkey.trim())
    } else {
        unregister_ptt_hotkey(&app)
    }
}

#[tauri::command]
async fn quit_tomo(app: AppHandle) -> Result<(), String> {
    save_window_state(&app);
    app.state::<AppState>()
        .quitting
        .store(true, Ordering::SeqCst);
    app.exit(0);
    Ok(())
}

/// Tells the webview whether another app is covering its whole monitor. Tomo
/// uses it to suppress stunts behind games, video players, and borderless
/// fullscreen windows. The check runs only while evaluating a stunt trigger.
#[tauri::command]
fn foreground_is_fullscreen() -> bool {
    #[cfg(windows)]
    {
        windows_fullscreen::foreground_is_fullscreen()
    }
    #[cfg(not(windows))]
    {
        false
    }
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct ActivitySnapshot {
    fullscreen: bool,
    os_dnd: bool,
    idle_seconds: u64,
    state: String,
}

/// Opt-in presence context. Reads only the foreground fullscreen state, the
/// Windows notification state, and the last-input tick. It does not read keys,
/// window titles, screen pixels, or content.
#[tauri::command]
fn activity_snapshot() -> ActivitySnapshot {
    #[cfg(windows)]
    {
        windows_activity::snapshot()
    }
    #[cfg(not(windows))]
    {
        ActivitySnapshot {
            fullscreen: false,
            os_dnd: false,
            idle_seconds: 0,
            state: "unsupported".to_string(),
        }
    }
}

#[cfg(windows)]
mod windows_activity {
    use std::mem::size_of;

    use windows_sys::Win32::System::SystemInformation::GetTickCount;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
        GetLastInputInfo, LASTINPUTINFO,
    };
    use windows_sys::Win32::UI::Shell::{
        SHQueryUserNotificationState, QUNS_ACCEPTS_NOTIFICATIONS, QUNS_APP, QUNS_BUSY,
        QUNS_NOT_PRESENT, QUNS_PRESENTATION_MODE, QUNS_QUIET_TIME,
        QUNS_RUNNING_D3D_FULL_SCREEN,
    };

    pub fn snapshot() -> super::ActivitySnapshot {
        let mut notification_state = QUNS_ACCEPTS_NOTIFICATIONS;
        let result = unsafe { SHQueryUserNotificationState(&mut notification_state) };

        let (os_dnd, state) = if result < 0 {
            (false, "unknown".to_string())
        } else {
            match notification_state {
                QUNS_QUIET_TIME => (true, "quiet-hours".to_string()),
                QUNS_BUSY => (true, "busy".to_string()),
                QUNS_PRESENTATION_MODE => (true, "presentation".to_string()),
                QUNS_NOT_PRESENT => (true, "away".to_string()),
                QUNS_RUNNING_D3D_FULL_SCREEN => (false, "fullscreen".to_string()),
                QUNS_APP => (false, "app".to_string()),
                QUNS_ACCEPTS_NOTIFICATIONS => (false, "accepts".to_string()),
                _ => (false, "unknown".to_string()),
            }
        };

        let fullscreen = super::windows_fullscreen::foreground_is_fullscreen()
            || notification_state == QUNS_RUNNING_D3D_FULL_SCREEN;

        let mut input: LASTINPUTINFO = unsafe { std::mem::zeroed() };
        input.cbSize = size_of::<LASTINPUTINFO>() as u32;
        let idle_seconds = if unsafe { GetLastInputInfo(&mut input) } != 0 {
            (unsafe { GetTickCount() }.wrapping_sub(input.dwTime) / 1000) as u64
        } else {
            0
        };

        super::ActivitySnapshot {
            fullscreen,
            os_dnd,
            idle_seconds,
            state,
        }
    }
}

#[cfg(windows)]
mod windows_fullscreen {
    use std::mem::size_of;

    use windows_sys::Win32::Foundation::RECT;
    use windows_sys::Win32::Graphics::Gdi::{
        GetMonitorInfoW, MonitorFromWindow, MONITOR_DEFAULTTONEAREST, MONITORINFO,
    };
    use windows_sys::Win32::System::Threading::GetCurrentProcessId;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetDesktopWindow, GetForegroundWindow, GetShellWindow, GetWindowLongW, GetWindowRect,
        GetWindowThreadProcessId, GWL_STYLE, WS_CAPTION, WS_THICKFRAME,
    };

    fn covers_monitor(window: &RECT, monitor: &RECT) -> bool {
        let tolerance = 2;
        window.left <= monitor.left + tolerance
            && window.top <= monitor.top + tolerance
            && window.right >= monitor.right - tolerance
            && window.bottom >= monitor.bottom - tolerance
    }

    pub fn foreground_is_fullscreen() -> bool {
        unsafe {
            let window = GetForegroundWindow();
            if window == GetShellWindow() || window == GetDesktopWindow() {
                return false;
            }

            let mut process_id = 0u32;
            let _ = GetWindowThreadProcessId(window, &mut process_id);
            if process_id == GetCurrentProcessId() {
                return false;
            }

            let mut window_rect: RECT = std::mem::zeroed();
            if GetWindowRect(window, &mut window_rect) == 0 {
                return false;
            }
            if window_rect.right <= window_rect.left || window_rect.bottom <= window_rect.top {
                return false;
            }

            let monitor = MonitorFromWindow(window, MONITOR_DEFAULTTONEAREST);
            let mut monitor_info: MONITORINFO = std::mem::zeroed();
            monitor_info.cbSize = size_of::<MONITORINFO>() as u32;
            if GetMonitorInfoW(monitor, &mut monitor_info) == 0 {
                return false;
            }

            // A normal maximized window stops at the taskbar. A window that
            // covers the whole monitor and has no normal caption/frame is a
            // fullscreen app or a borderless game.
            if !covers_monitor(&window_rect, &monitor_info.rcMonitor) {
                return false;
            }
            let style = GetWindowLongW(window, GWL_STYLE) as u32;
            let has_caption = style & (WS_CAPTION as u32) == (WS_CAPTION as u32);
            let has_frame = style & (WS_THICKFRAME as u32) != 0;
            !has_caption || !has_frame
        }
    }
}

#[cfg(windows)]
mod windows_startup {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use std::ptr;

    use windows_sys::Win32::System::Registry::{
        RegCloseKey, RegDeleteValueW, RegOpenKeyExW, RegQueryValueExW, RegSetValueExW,
        HKEY, HKEY_CURRENT_USER, KEY_QUERY_VALUE, KEY_SET_VALUE, REG_SZ,
    };

    const RUN_KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
    const VALUE_NAME: &str = "Tomo";
    const ERROR_FILE_NOT_FOUND: u32 = 2;

    fn wide(value: &str) -> Vec<u16> {
        OsStr::new(value).encode_wide().chain(Some(0)).collect()
    }

    fn open_run_key(access: u32) -> Result<HKEY, u32> {
        let mut key: HKEY = ptr::null_mut();
        let status = unsafe {
            RegOpenKeyExW(
                HKEY_CURRENT_USER,
                wide(RUN_KEY).as_ptr(),
                0,
                access,
                &mut key,
            )
        };
        if status == 0 {
            Ok(key)
        } else {
            Err(status)
        }
    }

    pub fn is_enabled() -> bool {
        let Ok(key) = open_run_key(KEY_QUERY_VALUE) else {
            return false;
        };
        let mut value_type = 0u32;
        let status = unsafe {
            RegQueryValueExW(
                key,
                wide(VALUE_NAME).as_ptr(),
                ptr::null(),
                &mut value_type,
                ptr::null_mut(),
                ptr::null_mut(),
            )
        };
        unsafe {
            RegCloseKey(key);
        }
        status == 0 && value_type == REG_SZ
    }

    pub fn set_enabled(enabled: bool, command: &str) -> Result<(), String> {
        let key = match open_run_key(KEY_SET_VALUE) {
            Ok(key) => key,
            Err(ERROR_FILE_NOT_FOUND) if !enabled => return Ok(()),
            Err(status) => {
                return Err(format!(
                    "Windows would not open the startup registry key. (error {status})"
                ));
            }
        };

        let status = if enabled {
            let data = wide(command);
            let bytes = unsafe {
                std::slice::from_raw_parts(data.as_ptr() as *const u8, data.len() * 2)
            };
            unsafe {
                RegSetValueExW(
                    key,
                    wide(VALUE_NAME).as_ptr(),
                    0,
                    REG_SZ,
                    bytes.as_ptr(),
                    bytes.len() as u32,
                )
            }
        } else {
            unsafe { RegDeleteValueW(key, wide(VALUE_NAME).as_ptr()) }
        };
        unsafe {
            RegCloseKey(key);
        }

        if status == 0 || (!enabled && status == ERROR_FILE_NOT_FOUND) {
            Ok(())
        } else {
            Err(format!(
                "Windows would not {} Tomo's startup entry. (error {status})",
                if enabled { "add" } else { "remove" }
            ))
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(AppState::default())
        .invoke_handler(tauri::generate_handler![
            apply_launch_visibility,
            set_visibility_mode,
            summon_window,
            hide_window,
            set_compact_window,
            set_summon_hotkey,
            set_ptt_hotkey,
            launch_preferences,
            set_autostart,
            set_start_hidden,
            quit_tomo,
            foreground_is_fullscreen,
            activity_snapshot,
            storage::storage_load,
            storage::storage_write,
            storage::storage_write_backup,
            storage::storage_remove,
            storage::storage_clear,
            storage::storage_mark_legacy_migrated,
            storage::storage_import
        ])
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, shortcut, event| {
                    let state = app.state::<AppState>();
                    let is_ptt = state
                        .ptt_hotkey
                        .lock()
                        .ok()
                        .and_then(|value| *value)
                        == Some(*shortcut);

                    if is_ptt {
                        match event.state {
                            ShortcutState::Pressed => {
                                // Push-to-talk is an explicit call. Bring the full
                                // window forward so the microphone indicator is
                                // never hidden behind another app.
                                restore_full(app);
                                show_main(app, true, false);
                                let _ = app.emit("tomo://ptt-start", ());
                            }
                            ShortcutState::Released => {
                                let _ = app.emit("tomo://ptt-stop", ());
                            }
                        }
                        return;
                    }

                    if event.state == ShortcutState::Pressed {
                        summon(app);
                    }
                })
                .build(),
        )
        .setup(|app| {
            let Some(window) = app.get_webview_window("main") else {
                return Ok(());
            };

            let scale = window.scale_factor().unwrap_or(1.0);
            let mut width = DEFAULT_WIDTH;
            let mut height = DEFAULT_HEIGHT;

            let monitor = window
                .primary_monitor()
                .ok()
                .flatten()
                .or_else(|| window.current_monitor().ok().flatten());

            if let Some(monitor) = monitor {
                let work_area = monitor.work_area();
                let work_width = work_area.size.width as f64 / scale;
                let work_height = work_area.size.height as f64 / scale;
                // A hidden/early window can report a degenerate work area before
                // the compositor knows the real monitor. Ignore nonsense instead
                // of shrinking the app to a 15x15 sliver.
                if work_width >= 640.0 && work_height >= 480.0 {
                    width = width.min(work_width);
                    height = height.min(work_height);
                }
            }

            let min_width = MIN_WIDTH.min(width);
            let min_height = MIN_HEIGHT.min(height);

            let _ = window.set_min_size(Some(LogicalSize::new(min_width, min_height)));
            if read_window_state(app.handle()).is_some() {
                restore_window_state(app.handle(), &window);
            } else {
                let _ = window.set_size(LogicalSize::new(width, height));
                let _ = window.unmaximize();
                let _ = window.center();
            }
            app.state::<AppState>()
                .window_state_ready
                .store(true, Ordering::SeqCst);

            let force_hidden = std::env::args().any(|arg| arg == "--hidden");
            app.state::<AppState>()
                .startup_hidden
                .store(force_hidden, Ordering::SeqCst);
            let start_hidden = read_start_hidden(app.handle());
            sync_autostart_command();

            let menu = MenuBuilder::new(app)
                .text("tray-show", "Show Tomo")
                .text("tray-compact", "Compact mode")
                .text("tray-hide", "Hide to tray")
                .separator()
                .text("tray-quit", "Quit Tomo")
                .build()?;

            let tray_icon = tauri::image::Image::from_bytes(include_bytes!("../icons/32x32.png"))?;

            TrayIconBuilder::with_id("tomo-tray")
                .icon(tray_icon)
                .tooltip("Tomo — study companion")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id().as_ref() {
                    "tray-show" => summon(app),
                    "tray-compact" => enter_compact(app),
                    "tray-hide" => hide_main(app),
                    "tray-quit" => {
                        save_window_state(app);
                        // Let the webview flush its debounced file writes before
                        // exiting. If it cannot answer, force the quit below so
                        // the tray item never becomes a no-op.
                        let _ = app.emit("tomo://quit-requested", ());
                        let handle = app.clone();
                        std::thread::spawn(move || {
                            std::thread::sleep(Duration::from_secs(2));
                            handle
                                .state::<AppState>()
                                .quitting
                                .store(true, Ordering::SeqCst);
                            save_window_state(&handle);
                            handle.exit(0);
                        });
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        summon(tray.app_handle());
                    }
                })
                .build(app)?;

            if let Err(error) = register_summon_hotkey(app.handle(), DEFAULT_SUMMON_HOTKEY) {
                eprintln!("Tomo could not register its summon hotkey: {error}");
            }

            // Always-visible users get the window immediately, before the webview
            // finishes booting. Hidden modes, --hidden launches, and the
            // start-hidden preference stay out of sight with no flash.
            if !start_hidden
                && !force_hidden
                && !matches!(launch_mode(app.handle()).as_str(), "summon" | "scheduled")
            {
                show_main(app.handle(), false, false);
            }

            Ok(())
        })
        .on_window_event(|window, event| match event {
            WindowEvent::CloseRequested { api, .. } => {
                let app = window.app_handle();
                if !app.state::<AppState>().quitting.load(Ordering::SeqCst) {
                    api.prevent_close();
                    hide_main(app);
                }
            }
            WindowEvent::Resized(_) => {
                let app = window.app_handle();
                save_window_state_throttled(app);
                let minimized = window.is_minimized().unwrap_or(false);
                let visible = window.is_visible().unwrap_or(false);
                emit_visibility(app, visible && !minimized);
            }
            WindowEvent::Moved(_) => {
                save_window_state_throttled(window.app_handle());
            }
            _ => {}
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
