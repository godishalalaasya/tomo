use std::io::Write;

use windows_sys::Win32::Foundation::{HWND, LPARAM, POINT, RECT, TRUE};
use windows_sys::Win32::Graphics::Gdi::{
    CombineRgn, CreateEllipticRgn, CreatePolygonRgn, CreateRectRgn, CreateRoundRectRgn,
    DeleteObject, SetWindowRgn, HRGN, RGN_OR, WINDING,
};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    EnumChildWindows, GetClassNameW, GetClientRect, GetWindowRect,
};

// The click-through region is deliberately tied to the Phase 0 character layout.
// It is expressed as fractions of the window so it follows DPI scaling.
const BODY_CX: f64 = 0.5;
const BODY_CY: f64 = 0.56;
const BODY_RX: f64 = 0.29;
const BODY_RY: f64 = 0.275;

const LEFT_LEAF: &[(f64, f64)] = &[
    (0.500, 0.333),
    (0.444, 0.292),
    (0.375, 0.208),
    (0.333, 0.125),
    (0.389, 0.097),
    (0.458, 0.167),
    (0.500, 0.278),
];

const RIGHT_LEAF: &[(f64, f64)] = &[
    (0.500, 0.333),
    (0.556, 0.292),
    (0.625, 0.208),
    (0.667, 0.125),
    (0.611, 0.097),
    (0.542, 0.167),
    (0.500, 0.278),
];

pub fn apply_to_window(window: &tauri::WebviewWindow) -> Result<(), String> {
    let hwnd = window.hwnd().map_err(|e| e.to_string())?.0;
    apply_to_hwnd(hwnd)
}

pub fn apply_to_hwnd(hwnd: HWND) -> Result<(), String> {
    unsafe { apply_one(hwnd) }
}

/// Experimental: also apply the region to WebView2's child windows.
/// Kept behind a separate command so we can compare behavior on real hardware.
pub fn apply_to_hwnd_with_children(hwnd: HWND) -> Result<(), String> {
    unsafe {
        apply_one(hwnd)?;
        EnumChildWindows(hwnd, Some(enum_apply_child), 0);
        Ok(())
    }
}

pub fn debug_info(window: &tauri::WebviewWindow) -> Result<String, String> {
    let hwnd = window.hwnd().map_err(|e| e.to_string())?.0;
    let mut out = String::new();

    unsafe {
        append_info(hwnd, &mut out);
        EnumChildWindows(
            hwnd,
            Some(enum_debug_child),
            &mut out as *mut String as LPARAM,
        );
    }

    let path = std::env::temp_dir().join("tomo-window-info.txt");
    if let Ok(mut file) = std::fs::File::create(&path) {
        let _ = writeln!(file, "{out}");
    }

    Ok(format!("{out}\n(saved to {})", path.display()))
}

unsafe extern "system" fn enum_apply_child(hwnd: HWND, _lparam: LPARAM) -> i32 {
    if let Err(error) = unsafe { apply_one(hwnd) } {
        eprintln!("window region child error: {error}");
    }
    TRUE
}

unsafe extern "system" fn enum_debug_child(hwnd: HWND, lparam: LPARAM) -> i32 {
    unsafe {
        let out = &mut *(lparam as *mut String);
        append_info(hwnd, out);
    }
    TRUE
}

unsafe fn apply_one(hwnd: HWND) -> Result<(), String> {
    let mut rect = RECT {
        left: 0,
        top: 0,
        right: 0,
        bottom: 0,
    };

    if unsafe { GetClientRect(hwnd, &mut rect) } == 0 {
        return Err("GetClientRect failed".to_string());
    }

    let width = rect.right - rect.left;
    let height = rect.bottom - rect.top;
    if width <= 0 || height <= 0 {
        return Ok(());
    }

    let region = unsafe { build_region(width, height)? };
    if unsafe { SetWindowRgn(hwnd, region, TRUE) } == 0 {
        unsafe { DeleteObject(region) };
        return Err("SetWindowRgn failed".to_string());
    }

    Ok(())
}

unsafe fn build_region(width: i32, height: i32) -> Result<HRGN, String> {
    let w = width as f64;
    let h = height as f64;

    let body = unsafe {
        CreateEllipticRgn(
            ((BODY_CX - BODY_RX) * w) as i32,
            ((BODY_CY - BODY_RY) * h) as i32,
            ((BODY_CX + BODY_RX) * w) as i32,
            ((BODY_CY + BODY_RY) * h) as i32,
        )
    };
    if body.is_null() {
        return Err("CreateEllipticRgn failed".to_string());
    }

    let mut region = body;

    for poly in [LEFT_LEAF, RIGHT_LEAF] {
        let points: Vec<POINT> = poly
            .iter()
            .map(|(x, y)| POINT {
                x: (x * w) as i32,
                y: (y * h) as i32,
            })
            .collect();

        let leaf = unsafe { CreatePolygonRgn(points.as_ptr(), points.len() as i32, WINDING) };
        if !leaf.is_null() {
            region = unsafe { union(region, leaf) };
        }
    }

    // Small stem bridge between the leaves and the body.
    let stem = unsafe {
        CreateRoundRectRgn(
            (0.480 * w) as i32,
            (0.250 * h) as i32,
            (0.520 * w) as i32,
            (0.340 * h) as i32,
            8,
            8,
        )
    };
    if !stem.is_null() {
        region = unsafe { union(region, stem) };
    }

    // The Phase 0 debug HUD is intentionally interactive, so it is part of the region.
    let hud = unsafe {
        CreateRoundRectRgn(
            (0.105 * w) as i32,
            (0.855 * h) as i32,
            (0.895 * w) as i32,
            (0.970 * h) as i32,
            16,
            16,
        )
    };
    if !hud.is_null() {
        region = unsafe { union(region, hud) };
    }

    Ok(region)
}

unsafe fn union(region: HRGN, other: HRGN) -> HRGN {
    if region.is_null() {
        return other;
    }
    if other.is_null() {
        return region;
    }

    let combined = unsafe { CreateRectRgn(0, 0, 0, 0) };
    if combined.is_null() {
        unsafe { DeleteObject(other) };
        return region;
    }

    let result = unsafe { CombineRgn(combined, region, other, RGN_OR) };
    unsafe {
        DeleteObject(region);
        DeleteObject(other);
    }

    if result == 0 {
        unsafe { DeleteObject(combined) };
        std::ptr::null_mut()
    } else {
        combined
    }
}

unsafe fn append_info(hwnd: HWND, out: &mut String) {
    let mut class_buffer = [0u16; 256];
    let class_len = unsafe { GetClassNameW(hwnd, class_buffer.as_mut_ptr(), class_buffer.len() as i32) };
    let class_name = if class_len > 0 {
        String::from_utf16_lossy(&class_buffer[..class_len as usize])
    } else {
        "<unknown>".to_string()
    };

    let mut window_rect = RECT {
        left: 0,
        top: 0,
        right: 0,
        bottom: 0,
    };
    let mut client_rect = RECT {
        left: 0,
        top: 0,
        right: 0,
        bottom: 0,
    };

    unsafe {
        GetWindowRect(hwnd, &mut window_rect);
        GetClientRect(hwnd, &mut client_rect);
    }

    out.push_str(&format!(
        "hwnd=0x{:X} class={} window=({}, {}) {}x{} client={}x{}\n",
        hwnd as usize,
        class_name,
        window_rect.left,
        window_rect.top,
        window_rect.right - window_rect.left,
        window_rect.bottom - window_rect.top,
        client_rect.right - client_rect.left,
        client_rect.bottom - client_rect.top
    ));
}
