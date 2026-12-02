# Antimatter

A calm, Antigravity-native **Second Brain** and **per-game Kanban** desktop app built with **Tauri v2 (Rust) + React + TypeScript** for **Windows** and **Linux**.

Backed 100% by your private GitHub repository (`iveezor/antigravity-cloud-brain`), with zero Electron overhead.

---

## Features

- **Per-Game Boards Grouped by Game Type**: Organize games by genre (*Simulator & Defense*, *Action & Combat*, etc.). Each game has its own dedicated board (`games/<slug>/board.json`) and notes (`games/<slug>/context.md`, `systems/*.md`).
- **Single-Axis Horizontal Kanban**: Clean horizontal scrolling columns, native drag-and-drop, inline `+ Add column`, and a slide-over card inspector with checklists and linked Second Brain notes.
- **Human-Friendly Second Brain**: Browse and edit your persistent training cleanly grouped into **Instructions**, **Skills**, **Games**, **Memory & Preferences**, **Processes**, and **Ideas** — enforcing strict non-overwriting placement and auto-rebuilding `brain-index.json`.
- **Automatic Antigravity Integration** (under **Sync & Specs** next to *Antimatter* at the bottom of the sidebar):
  - Installs a silent startup hook in `~/.gemini/config/hooks.json` so Antigravity pulls the latest updates from GitHub when opened.
  - Mirrors `instructions/GEMINI.md`, `skills/`, and the machine-local vault pointer (`~/.agents/rules/cloud-brain-location.md`).
  - Built-in Rust secret scanner blocks Roblox `.ROBLOSECURITY` cookies, GitHub PATs, API keys, and private keys before pushing.
  - Built-in **Smart Context Test** previews which notes Gemini will pull by name for any prompt.

---

## Running Locally

### Prerequisites

- **Node.js 20+** and **Rust (stable)**
- **Windows**: Visual Studio C++ Build Tools & WebView2 (preinstalled on Windows 10/11)
- **Linux (Ubuntu/Debian)**:
  ```bash
  sudo apt-get update
  sudo apt-get install -y libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev libssl-dev patchelf
  ```

### Development

```bash
npm install
npm run tauri dev
```

### Build Native Installer

```bash
npm run tauri build
```

- **Windows output**: `src-tauri/target/release/bundle/nsis/` (`.exe`) and `msi/` (`.msi`)
- **Linux output**: `src-tauri/target/release/bundle/deb/` (`.deb`) and `appimage/` (`.AppImage`)
