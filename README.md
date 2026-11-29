# Tomo

Tomo is a small, original leaf-sprout study companion for Windows 11. It floats on your desktop, keeps you company while you work, and is designed to grow with your learning without guilt-based streaks or nagging.

> **Status: Phase 0 spike complete.** The current build validates the Windows desktop shell: a frameless, transparent, always-on-top, draggable window with a lightweight idle animation and a click-through window region. It is intentionally not feature-complete yet.

## What is in Phase 0

- Tauri v2 + React + TypeScript + Vite desktop app.
- Frameless, transparent, always-on-top window (no taskbar entry).
- Draggable leaf-sprout character.
- Lightweight CSS/SVG idle animation: float, breathing, leaf sway, blinking.
- Windows click-through region around the character and the Phase 0 debug HUD.
- Reduced-motion support via `prefers-reduced-motion`.
- Animation pause when the window is hidden or minimized.
- Temporary debug HUD for pause, hide/resume, always-on-top, and window inspection.

## Stack

- **Shell:** Tauri v2 (Rust backend, system WebView2)
- **UI:** React 19 + TypeScript + Vite
- **Native Windows:** `windows-sys` + Win32 `SetWindowRgn`
- **Data/AI:** not included in Phase 0 (planned for later phases)

## Prerequisites (Windows)

- Windows 11 with WebView2 runtime (already present on this machine).
- Visual Studio 2022 Build Tools with the C++ workload.
- Rust stable (`x86_64-pc-windows-msvc`).
- Node.js LTS (includes npm).

## Run in development

```powershell
npm install
npm run tauri dev
```

## Releases

- **[v0.1.0-phase0](https://github.com/godishalalaasya/tomo/releases/tag/v0.1.0-phase0)** — Phase 0 desktop shell spike. Includes the release executable (`tomo.exe`) for Windows x64.

## Build a release binary

```powershell
npm run tauri build -- --no-bundle
```

The executable is written to `src-tauri/target/release/tomo.exe`. Installer packaging is planned for Phase 6.

## Privacy

Phase 0 does **not** include AI chat, activity tracking, screen capture, keystroke capture, or network calls. All rendering is local. Future phases will keep activity tracking opt-in and off by default, with API keys in Windows Credential Manager.

## Known Phase 0 limitations

- The click-through region is a hand-tuned union of ellipses/polygons matching the Phase 0 character. It is not yet generated from the final animation asset.
- Expanded chat/dashboard mode, tray icon, global hotkey, position memory, autostart, and SQLite are later phases.
- The debug HUD is temporary and will be replaced in Phase 1.
- Measured idle RAM/CPU numbers for this machine are recorded in `docs/phase-0-report.md`.

## Project layout

```text
src/                  React UI
  components/         Character and UI components
src-tauri/            Rust/Tauri backend
  src/lib.rs          Window setup, commands, visibility events
  src/window_region.rs Win32 click-through region
docs/                 Phase reports and design notes
```
