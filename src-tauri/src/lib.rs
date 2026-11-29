mod window_region;

use std::io;
use std::time::Duration;

use tauri::{Emitter, Manager, PhysicalSize, WebviewWindow};
use windows_sys::Win32::Foundation::HWND;
use windows_sys::Win32::UI::HiDpi::GetDpiForWindow;

#[tauri::command]
fn apply_logical_size(window: WebviewWindow, logical: f64) -> Result<(), String> {
    let hwnd = window.hwnd().map_err(|error| error.to_string())?.0;
    let dpi = unsafe { GetDpiForWindow(hwnd) };
    let scale = dpi as f64 / 96.0;
    let physical = (logical * scale).round() as u32;
    window
        .set_size(PhysicalSize::new(physical, physical))
        .map_err(|error| error.to_string())?;
    window.center().map_err(|error| error.to_string())?;
    Ok(())
}

#[tauri::command]
fn apply_window_region(window: WebviewWindow) -> Result<(), String> {
    window_region::apply_to_window(&window)
}

/// Experimental comparison path. Applies the same region to WebView2 child windows.
#[tauri::command]
fn apply_window_region_children(window: WebviewWindow) -> Result<(), String> {
    let hwnd = window.hwnd().map_err(|error| error.to_string())?.0;
    window_region::apply_to_hwnd_with_children(hwnd)
}

#[tauri::command]
fn debug_window_info(window: WebviewWindow) -> Result<String, String> {
    window_region::debug_info(&window)
}

/// Phase 0 only: hide for a fixed duration so we can measure paused idle behavior.
/// Phase 1 replaces this with the real tray/hotkey visibility flow.
#[tauri::command]
fn hide_for_test(window: WebviewWindow, ms: u64) -> Result<(), String> {
    let window = window.clone();
    std::thread::spawn(move || {
        let _ = window.emit("tomo://visibility", false);
        if let Err(error) = window.hide() {
            eprintln!("hide_for_test: hide failed: {error}");
        }

        std::thread::sleep(Duration::from_millis(ms));

        if let Err(error) = window.show() {
            eprintln!("hide_for_test: show failed: {error}");
        }
        let _ = window.set_focus();
        let _ = window.emit("tomo://visibility", true);
    });

    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            apply_logical_size,
            apply_window_region,
            apply_window_region_children,
            debug_window_info,
            hide_for_test
        ])
        .setup(|app| {
            let window = app.get_webview_window("main").ok_or_else(|| {
                io::Error::new(io::ErrorKind::NotFound, "main window not found")
            })?;

            // Tauri's config size is treated as physical pixels on this Windows build.
            // Use the Win32 DPI for the actual window, then convert 360 logical px.
            let hwnd = window.hwnd()?.0;
            let dpi = unsafe { GetDpiForWindow(hwnd) };
            let scale = dpi as f64 / 96.0;
            let physical = (360.0 * scale).round() as u32;
            #[cfg(debug_assertions)]
            eprintln!("Tomo window DPI: {dpi}, scale: {scale}, physical size: {physical}");
            window.set_size(PhysicalSize::new(physical, physical))?;
            window.center()?;

            // The frontend shows the window after it has applied the final size and region.
            // This fallback makes sure the companion appears even if the frontend is slow.
            let show_window = window.clone();
            std::thread::spawn(move || {
                std::thread::sleep(Duration::from_millis(2000));
                let _ = show_window.show();
            });

            // Keep the frontend's animation pause state in sync with minimize/restore.
            let visibility_window = window.clone();
            window.on_window_event(move |event| {
                if let tauri::WindowEvent::Resized(_) = event {
                    if let Ok(minimized) = visibility_window.is_minimized() {
                        let _ = visibility_window.emit("tomo://visibility", !minimized);
                    }
                }
            });

            // Apply a conservative region early; the frontend reapplies it once WebView2 is ready.
            // Raw pointers are not Send, so carry the handle as usize across the thread boundary.
            let hwnd = window.hwnd()?.0 as usize;
            std::thread::spawn(move || {
                std::thread::sleep(Duration::from_millis(1200));
                let hwnd = hwnd as HWND;
                if let Err(error) = window_region::apply_to_hwnd(hwnd) {
                    eprintln!("initial window region error: {error}");
                }
            });

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
