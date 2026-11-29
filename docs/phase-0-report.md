# Phase 0 — Spike Report

Status: **in progress** (measurements being collected on the target machine).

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
| Window region applied | ✅ | `COMPLEXREGION`, box `(37, 35)-(321, 348)` at 360px physical |
| Body center interactive | ✅ | `WindowFromPoint` resolves to Tomo |
| Transparent corner click-through | ✅ | Resolves to Spotify, not Tomo |
| Gap above HUD click-through | ✅ | Resolves to Spotify, not Tomo |
| HUD interactive | ✅ | Resolves to Tomo |
| Drag | pending | to verify |
| Hidden/minimized pause | pending | to verify |
| Idle RAM | pending | to measure |
| Idle CPU | pending | to measure |

## Measurements

### Debug build, continuous CSS animations (before optimization)

- Window: 360×360 physical at 150% DPI (clamped by min/max).
- Private working set (process tree): **118.7 MB**
- CPU over 10.1 s: **11.90% of all cores** (47.59% of one core)
- Hot processes: WebView2 GPU/renderer.

### Debug build, periodic transition animation (after optimization)

_To be filled._

### Release build

_To be filled._

## Known limitations / risks

- The click-through region is hand-tuned to the Phase 0 character, not generated from the final animation asset. It will need to be regenerated when the character art changes.
- The debug HUD is temporary and is included in the interactive region.
- Window position memory, tray icon, global hotkey, autostart, SQLite, AI chat, and activity tracking are later phases.
- WebView2 has a non-trivial memory floor. The <100 MB target is a stretch goal; actual numbers are reported honestly.
- Transparent WebView2 windows may reduce GPU acceleration on some systems; animation strategy must stay lightweight.

## Phase 1 recommendations

_To be filled after measurements._
