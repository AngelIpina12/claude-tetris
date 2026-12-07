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

Three files: `index.html` (DOM: board canvas, side panel, game-over overlay, pause menu), `style.css` (dark theme), and `game.js` (all logic, one script with module-level mutable state, `'use strict'`, no modules/classes).

Key concepts in `game.js`:

- **State** is a set of top-level `let` globals (`board`, `current`, `next`, `score`, `lines`, `level`, `paused`, `gameOver`, `dropInterval`, `animId`, ...) reset by `init()`, which is also the restart handler.
- **Board** is a `ROWS × COLS` matrix; cells hold `0` or a piece type index `1–8`. The same index is used in `PIECES` (shape matrices whose non-zero cells equal the type) and `COLORS`, so the three must stay aligned. Index 8 (`NUT`) is the challenge "tuerca": a 3×3 ring with an empty centre; `drawNutHole` paints a circle outline in that centre for the falling piece, ghost and preview only (on the board the hole is just an empty cell).
- **Pieces** are `{ type, shape, x, y }`; rotation is `rotateCW` (transpose + reverse) with simple horizontal wall kicks `[0, -1, 1, -2, 2]` in `tryRotate`. No SRS.
- **Collision** (`collide(shape, ox, oy)`) is the single source of truth for movement, rotation, gravity, ghost piece (`ghostY`) and game-over detection (a freshly spawned piece colliding triggers `endGame`).
- **Piece lifecycle**: `lockPiece()` → `merge()` → `clearLines()` (scoring, level, speed) → `spawn()` (promotes `next` to `current`, redraws the preview).
- **Game loop** (`loop`) runs on `requestAnimationFrame`, accumulates `dt` into `dropAccum` and applies gravity when it exceeds `dropInterval`. Pause/game over work by cancelling `animId`; resuming calls `loop` again.
- **Pause menu** (`#pause-menu`, separate from the game-over `#overlay`) is opened/closed by `togglePause` (`P` / `Esc`): resume, restart, controls list and start-level selector (1–10, `localStorage` key `tetris-start-level`). `selectedStartLevel` is the selector value; `init()` copies it into `startLevel`, so changes only apply to the next game. Game keys are ignored while paused; `lockInput()` (on resume and menu restart) also ignores them for 150 ms, plus `e.repeat` events until a `keyup` or a fresh press.
- **Rendering** is immediate-mode: `draw()` redraws grid, board, ghost (alpha 0.2) and current piece every frame; the next-piece preview (`drawNext`) is only redrawn on spawn. HUD DOM updates go through `updateHUD()`.

Scoring: `LINE_SCORES[cleared] * level`; soft drop +1/row, hard drop +2/row. Level = `max(startLevel, floor(lines / 10) + 1)`; `dropInterval = max(100, 1000 - (level - 1) * 90)` (`dropIntervalFor`).

## Gotchas

- Changing `COLS`, `ROWS` or `BLOCK` requires updating the `<canvas id="board">` `width`/`height` in `index.html` (`COLS × BLOCK` by `ROWS × BLOCK`). The preview canvas assumes a 4×4 grid of 30px cells (120×120).
- Controls are listed in four places: the `keydown` handler in `game.js`, the controls panel and the pause-menu list (`#pause-controls`) in `index.html`, and the README table. Keep them in sync.
