use tauri::{LogicalSize, Manager};

const DEFAULT_WIDTH: f64 = 1180.0;
const DEFAULT_HEIGHT: f64 = 760.0;
const MIN_WIDTH: f64 = 980.0;
const MIN_HEIGHT: f64 = 640.0;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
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
            let _ = window.show();

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
