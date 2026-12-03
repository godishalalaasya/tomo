use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;

use tauri::{
    menu::MenuBuilder,
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, LogicalSize, Manager, PhysicalPosition, PhysicalSize, WindowEvent,
};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};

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
    normal_bounds: Mutex<Option<(PhysicalPosition<i32>, PhysicalSize<u32>)>>,
    summon_hotkey: Mutex<Option<Shortcut>>,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            quitting: AtomicBool::new(false),
            compact: AtomicBool::new(false),
            visible: AtomicBool::new(false),
            normal_bounds: Mutex::new(None),
            summon_hotkey: Mutex::new(None),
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
    if focus {
        let _ = window.set_focus();
    }
    emit_visibility(app, true);
    if summon {
        let _ = app.emit("tomo://summon", ());
    }
}

fn hide_main(app: &AppHandle) {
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

fn enter_compact(app: &AppHandle) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };

    let state = app.state::<AppState>();
    if !state.compact.swap(true, Ordering::SeqCst) {
        let position = window.outer_position().ok();
        let size = window.inner_size().ok();
        if let (Some(position), Some(size)) = (position, size) {
            if let Ok(mut bounds) = state.normal_bounds.lock() {
                *bounds = Some((position, size));
            }
        }

        let scale = window.scale_factor().unwrap_or(1.0);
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
    let was_compact = state.compact.swap(false, Ordering::SeqCst);

    let _ = window.unminimize();
    let _ = window.set_min_size(Some(LogicalSize::new(MIN_WIDTH, MIN_HEIGHT)));
    let _ = window.set_resizable(true);

    if was_compact {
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
        let _ = app.emit("tomo://compact", false);
    }
}

fn summon(app: &AppHandle) {
    restore_full(app);
    show_main(app, true, true);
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

#[tauri::command]
async fn apply_launch_visibility(app: AppHandle, mode: String) -> Result<(), String> {
    persist_visibility(&app, &mode);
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

#[tauri::command]
async fn quit_tomo(app: AppHandle) -> Result<(), String> {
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

/// The only activity-awareness signal the native shell exposes: seconds since
/// the last keyboard/mouse input and whether Windows is in a quiet state (busy,
/// presentation, fullscreen D3D, or quiet hours). It never reads keys, content,
/// window titles, or screen pixels. Called at most every eight seconds, and only
/// after the user opts in. Non-Windows builds return the safe active state.
#[tauri::command]
fn system_awareness() -> (u64, bool) {
    #[cfg(windows)]
    {
        windows_awareness::snapshot()
    }
    #[cfg(not(windows))]
    {
        (0, false)
    }
}

#[cfg(windows)]
mod windows_awareness {
    use std::mem::size_of;

    use windows_sys::Win32::System::SystemInformation::GetTickCount;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
        GetLastInputInfo, LASTINPUTINFO,
    };
    use windows_sys::Win32::UI::Shell::{
        SHQueryUserNotificationState, QUNS_BUSY, QUNS_PRESENTATION_MODE, QUNS_QUIET_TIME,
        QUNS_RUNNING_D3D_FULL_SCREEN, QUERY_USER_NOTIFICATION_STATE,
    };

    pub fn snapshot() -> (u64, bool) {
        unsafe {
            let mut input: LASTINPUTINFO = std::mem::zeroed();
            input.cbSize = size_of::<LASTINPUTINFO>() as u32;
            let idle_ms = if GetLastInputInfo(&mut input) != 0 {
                GetTickCount().wrapping_sub(input.dwTime)
            } else {
                0
            };

            let mut notification_state: QUERY_USER_NOTIFICATION_STATE = 0;
            let result = SHQueryUserNotificationState(&mut notification_state);
            let do_not_disturb = result >= 0
                && matches!(
                    notification_state,
                    QUNS_BUSY
                        | QUNS_RUNNING_D3D_FULL_SCREEN
                        | QUNS_PRESENTATION_MODE
                        | QUNS_QUIET_TIME
                );

            (u64::from(idle_ms) / 1000, do_not_disturb)
        }
    }

    #[cfg(test)]
    mod tests {
        use super::*;

        #[test]
        fn snapshot_reads_presence_and_quiet_state() {
            unsafe {
                let mut input: LASTINPUTINFO = std::mem::zeroed();
                input.cbSize = size_of::<LASTINPUTINFO>() as u32;
                assert_ne!(
                    GetLastInputInfo(&mut input),
                    0,
                    "GetLastInputInfo failed"
                );

                let mut notification_state: QUERY_USER_NOTIFICATION_STATE = 0;
                let result = SHQueryUserNotificationState(&mut notification_state);
                assert!(
                    result >= 0,
                    "SHQueryUserNotificationState failed: {result}"
                );
                assert!(
                    (1..=7).contains(&notification_state),
                    "unexpected notification state: {notification_state}"
                );
            }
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
            quit_tomo,
            foreground_is_fullscreen,
            system_awareness
        ])
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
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
            let _ = window.set_size(LogicalSize::new(width, height));
            let _ = window.unmaximize();
            let _ = window.center();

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
                        app.state::<AppState>()
                            .quitting
                            .store(true, Ordering::SeqCst);
                        app.exit(0);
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
            // finishes booting. Hidden modes stay out of sight with no flash.
            if !matches!(launch_mode(app.handle()).as_str(), "summon" | "scheduled") {
                let _ = window.show();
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
                let minimized = window.is_minimized().unwrap_or(false);
                let visible = window.is_visible().unwrap_or(false);
                emit_visibility(app, visible && !minimized);
            }
            _ => {}
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
