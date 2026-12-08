# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Vanilla JavaScript Tetris (HTML5 Canvas + CSS). No dependencies, no `package.json`, no build step, no linter, no tests. UI text and README are in Spanish; keep user-facing strings in Spanish.

## Running

Open `index.html` directly in a browser, or serve the folder statically (preferred):

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

There is no automated test suite; verify changes by playing the game in the browser.

## Architecture

Four files: `index.html` (DOM: board canvas, side panel, overlay), `style.css` (themes and skins via CSS variables), `skins.js` (block palettes and painters) and `game.js` (all game logic, module-level mutable state). Both scripts are classic `'use strict'` scripts (no modules/classes); `skins.js` must load before `game.js`.

Key concepts in `game.js`:

- **State** is a set of top-level `let` globals (`board`, `current`, `next`, `score`, `lines`, `level`, `paused`, `gameOver`, `dropInterval`, `animId`, ...) reset by `init()`, which is the handler of the overlay button ("Jugar" / "Reiniciar"). On page load only `showStartScreen()` runs, so `board`/`current` are undefined until the first game.
- **Board** is a `ROWS × COLS` matrix; cells hold `0` or a piece type index `1–8`. The same index is used in `PIECES` (shape matrices whose non-zero cells equal the type) and in every palette in `skins.js` (`COLORS*`), so they must all stay aligned. Index 8 (`NUT`) is the challenge "tuerca": a 3×3 ring with an empty centre; `drawNutHole` paints a circle outline in that centre for the falling piece, ghost and preview only (on the board the hole is just an empty cell).
- **Pieces** are `{ type, shape, x, y }`; rotation is `rotateCW` (transpose + reverse) with simple horizontal wall kicks `[0, -1, 1, -2, 2]` in `tryRotate`. No SRS.
- **Collision** (`collide(shape, ox, oy)`) is the single source of truth for movement, rotation, gravity, ghost piece (`ghostY`) and game-over detection (a freshly spawned piece colliding triggers `endGame`).
- **Piece lifecycle**: `lockPiece()` → `merge()` → `clearLines()` (scoring, level, speed) → `spawn()` (promotes `next` to `current`, redraws the preview).
- **Game loop** (`loop`) runs on `requestAnimationFrame`, accumulates `dt` into `dropAccum` and applies gravity when it exceeds `dropInterval`. Pause/game over work by cancelling `animId`; resuming calls `loop` again.
- **Rendering** is immediate-mode: `draw()` redraws grid, board, ghost (per-skin `ghostAlpha`) and current piece every frame; the next-piece preview (`drawNext`) is only redrawn on spawn. HUD DOM updates go through `updateHUD()`.
- **Skins and theme** are independent (`data-skin` and `data-theme` on `<html>`). A skin is an entry in `SKINS` (palette per theme, `paint`, `ghostAlpha`, `glow`) plus optional CSS variable overrides and a button in `#skin-selector`. `drawBlock` wraps `paint` in `save()`/`restore()` so painters may set any context state. `applyTheme`/`applySkin` both end in `refreshCanvases()`, which also re-reads `--grid`. Neon keeps the canvases black in both themes. Saved in `localStorage` (`tetris-skin`), falling back to `retro`.
- **Overlay** is shared by the start screen, pause and game over: go through `showOverlay(mode, title, subtitle)` / `hideOverlay()`. Mode `pause` shows the pause menu (resume, controls, start level) and hides the records block; the others do the opposite. While paused the theme toggle is `inert` but the skin selector stays usable.
- **Records** live in `records` (`{ top, bestCombo, maxLines }`), persisted under `localStorage` key `tetris-records`; `loadRecords` must keep tolerating missing/corrupt data and unavailable storage. A qualifying score stays in `pendingRecord` until the name form is submitted or `init()` runs. Names are user input: render with `textContent` only. The `keydown` handler ignores events from inputs.
- **Combo** is the number of consecutive locked pieces that cleared at least one line (`combo`/`maxCombo`, updated in `clearLines`); it only feeds the records, not the score.

Scoring: `LINE_SCORES[cleared] * level`; soft drop +1/row, hard drop +2/row. Level = `startLevel + floor(lines / 10)` (`startLevel` is read from the pause menu selector in `init()`); `dropInterval = dropIntervalFor(level) = max(100, 1000 - (level - 1) * 90)`.

## Gotchas

- Changing `COLS`, `ROWS` or `BLOCK` requires updating the `<canvas id="board">` `width`/`height` in `index.html` (`COLS × BLOCK` by `ROWS × BLOCK`). The preview canvas assumes a 4×4 grid of 30px cells (120×120).
- Controls are listed in four places: the `keydown` handler in `game.js`, the controls panel and the pause-menu list (`#pause-controls`) in `index.html`, and the README table. Keep them in sync.
