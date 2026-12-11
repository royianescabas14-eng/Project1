# Digital Notebook

A lightweight, always-on-top notebook for Windows. Put text, free-hand ink,
images, video and graphs on an infinite canvas — then get back to whatever you
were doing.

![Digital Notebook](docs/screenshots/01-ideas-dark.png)

## Download

Grab the latest Windows build from
[Releases](https://github.com/royianescabas14-eng/Project1/releases/latest):

- **Portable** — run the `.exe` directly, no install.
- **Setup** — installer with Start Menu shortcut and an uninstaller.

The builds are unsigned, so Windows SmartScreen may warn on first launch
(**More info → Run anyway**).

## Features

- Frameless, always-on-top overlay with optional click-through mode
- Infinite canvas with pan, zoom, and per-page view memory
- Text blocks with headings, lists, checklists, highlights, links and colors
- Pressure-aware ink with pen, highlighter, eraser and paper styles
- Images and video from local files, drag & drop, paste, or a direct URL
- Function plots and data charts powered by `mathjs`
- Undo/redo, autosave, dark/light themes, opacity and tray support
- Portable notebooks: `notebook.json` plus an `assets` folder that can be copied
  between machines

## Requirements

- Node.js 20.19 or newer (22 LTS recommended)
- Windows 10/11

## Run it

```bash
npm install
npm run dev
```

To run the production build directly:

```bash
npm run build
npx electron .
```

## Build a Windows installer

```bash
npm run package
```

Outputs:

- `dist/Digital Notebook-Setup-<version>-x64.exe`
- `dist/Digital Notebook-Portable-<version>-x64.exe`

The build is unsigned, so Windows may show a SmartScreen warning on first run.

## How to use

| Action | How |
| --- | --- |
| Show / hide the overlay from any app | `Ctrl + Alt + N` |
| Click-through (use apps behind it) | `Ctrl + Alt + L` |
| Add text | **Text** button, or double-click the canvas |
| Add ink | **Draw** button, then draw; tools appear in the bottom bar |
| Add image / video | Toolbar buttons, drag & drop, paste an image, or use a video URL |
| Add a graph | **Graph** button → edit functions or chart data |
| Move a block | Hover it and drag the grip on its left |
| Resize | Select, then drag any handle |
| Pan / zoom | Drag empty canvas, or `Ctrl + wheel` |
| Search blocks | `Ctrl + K` |
| Undo / redo | `Ctrl + Z` / `Ctrl + Shift + Z` |
| Duplicate / delete block | `Ctrl + D` / `Del` |
| Fit page / zoom / reset zoom | Fit button, `+` / `-` buttons, or `Ctrl + 0` |
| Collapse to a bar | Chevron in the title bar |
| Keep above other windows | Pin icon |
| Opacity | Droplet icon |
| Quit | Tray icon → Quit |

Everything is saved automatically. Notebooks live in
`%APPDATA%\Digital Notebook\notebooks\<id>\` as `notebook.json` plus an `assets`
folder, so a notebook folder can be copied between machines.

## Development checks

```bash
npm run typecheck
npm run build
```

## Stack

Electron + Vite + React + TypeScript, Canvas 2D with `perfect-freehand`, and
`mathjs` for function plotting. Media is served through a range-capable `nb://`
protocol.
