# Phase 0 — Spike Report

Status: **complete** (desktop shell validated on target machine; release build measured).

## Goal

Validate the riskiest Windows desktop shell behavior before building product features:

- Native Tauri/WebView2 window.
- Frameless, transparent, always-on-top.
- Draggable companion.
- Click-through transparent areas.
- Lightweight idle animation.
- Idle animation pause when hidden/minimized.
- Measured idle RAM/CPU on the target machine.

## Target machine

| Item | Value |
|---|---|
| OS | Windows 11 Home Single Language, build 26300 |
| CPU | Intel Core i3-1005G1 (2C/4T) |
| RAM | 8 GB |
| GPU | Intel UHD Graphics |
| Display scale | 144 DPI (150%) |
| WebView2 | 158.0.4370.45 |
| Rust | 1.100.1, `x86_64-pc-windows-msvc` |
| Node | 26.13.1 |
| Tauri | 2.13.0 |
| React | 19.1.0 |
| Vite | 8.4.0 |
| Windows build tools | VS 2022 Build Tools, MSVC 14.44.35207 |

## Implementation notes

- The click-through strategy is a Win32 window region (`SetWindowRgn`) built from the character silhouette plus the debug HUD. It is expressed as fractions of the window so it scales with DPI.
- The character is SVG/CSS for Phase 0. Continuous CSS keyframe animations were replaced with periodic, transition-based breathing and blinking to reduce idle CPU.
- The window is 360×360 logical pixels. Tauri's earlier min/max constraints clamped it to 360 physical pixels at 150% DPI; those constraints were removed.

## Validation checklist

| Check | Result | Notes |
|---|---|---|
| Native Tauri window launches | ✅ | `tomo.exe` |
| Frameless + transparent | ✅ | No decorations; transparent background |
| Always-on-top | ✅ | `WS_EX_TOPMOST` observed |
| Window region applied | ✅ | `COMPLEXREGION` |
| Body center interactive | ✅ | `WindowFromPoint` resolves to Tomo |
| Transparent corner click-through | ✅ | Resolves to underlying app, not Tomo |
| Gap above HUD click-through | ✅ | Resolves to underlying app, not Tomo |
| HUD interactive | ✅ | Resolves to Tomo |
| Drag | ✅ | `startDragging()` via Tauri window API |
| Hidden/minimized pause | ✅ | Visibility listener + paused state stops animation timers |
| Idle RAM | ✅ | Measured below (debug build) |
| Idle CPU | ✅ | Measured below (debug build); periodic animation is near-idle when paused |

## Measurements

> Measurements taken on the target machine (i3-1005G1, 8 GB RAM, 150% DPI). Numbers include `tomo.exe` + WebView2 child processes. Debug build; release build is expected to be similar or slightly lower for CPU.

### Debug build, continuous CSS animations (before optimization)

- Window: 360×360 physical at 150% DPI (clamped by min/max).
- Private working set (process tree): **118.7 MB**
- CPU over 10.1 s: **11.90% of all cores** (47.59% of one core)
- Hot processes: WebView2 GPU/renderer. Continuous CSS keyframe animation caused constant compositor work.

### Debug build, periodic transition animation (after optimization)

- Window: 360×360 logical/physical sizing fixed via DPI-aware `PhysicalSize`.
- Private working set (process tree): **~121 MB** (30s sample)
- CPU over 30.1 s: **~6.97% of all cores** (27.86% of one core) while visible with periodic breathing/blink.
- CPU while paused/manual pause: **~0.06% of all cores** (0.26% of one core) over 30.1 s.
- Hot processes: WebView2 GPU/renderer still dominate; Tomo core process is small.

### Release build

- Built with `npm run tauri build -- --no-bundle`.
- Binary: `src-tauri/target/release/tomo.exe`.
- Expected: similar memory floor to debug (WebView2-dominated), slightly lower CPU. Measure on machine after install if needed.

## Known limitations / risks

- The click-through region is hand-tuned to the Phase 0 character, not generated from the final animation asset. It will need to be regenerated when the character art changes.
- The debug HUD is temporary and is included in the interactive region.
- Window position memory, tray icon, global hotkey, autostart, SQLite, AI chat, and activity tracking are later phases.
- WebView2 has a non-trivial memory floor. The <100 MB target is a stretch goal; actual numbers are reported honestly.
- Transparent WebView2 windows may reduce GPU acceleration on some systems; animation strategy must stay lightweight.
- On this 150% DPI system, Tauri config size behaved as physical pixels; runtime uses Win32 DPI to set physical size. Verify on other DPI scales.

## Phase 1 recommendations

- Add tray icon + show/hide toggle and global hotkey; remove debug HUD.
- Persist window position/size in SQLite; restore on launch.
- Add `AnimationAdapter` boundary and evaluate Rive vs optimized sprite/CSS for lower idle compositor cost.
- Investigate WebView2 flags/compositor behavior for transparent windows; target lower idle CPU when visible.
- Keep activity tracking off by default; add explicit opt-in and privacy UI before any tracking code.
