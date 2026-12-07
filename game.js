'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const COLORS = [
  null,
  '#4dd0e1', // I - cyan
  '#ffd54f', // O - yellow
  '#ba68c8', // T - purple
  '#81c784', // S - green
  '#e57373', // Z - red
  '#90caf9', // J - pale blue
  '#ffb74d', // L - orange
  '#b0bec5', // N - tuerca (gris acero)
];

// Paleta para fondo claro (mismos índices 1-8 que COLORS)
const COLORS_LIGHT = [
  null,
  '#00acc1', // I
  '#f9a825', // O
  '#8e24aa', // T
  '#43a047', // S
  '#e53935', // Z
  '#1e88e5', // J
  '#fb8c00', // L
  '#607d8b', // N
];

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                               // O
  [[0,3,0],[3,3,3],[0,0,0]],                  // T
  [[0,4,4],[4,4,0],[0,0,0]],                  // S
  [[5,5,0],[0,5,5],[0,0,0]],                  // Z
  [[6,0,0],[6,6,6],[0,0,0]],                  // J
  [[0,0,7],[7,7,7],[0,0,0]],                  // L
  [[8,8,8],[8,0,8],[8,8,8]],                  // N - tuerca (pieza reto, hueco central)
];

const NUT = 8; // índice de la tuerca

const LINE_SCORES = [0, 100, 300, 500, 800];

// Skins: cada una aporta sus paletas (índices 1-8, como PIECES), el color de
// rejilla (null = variable CSS --grid) y cómo pinta un bloque. El fondo propio
// de una skin se define en style.css con :root[data-skin="..."].
const NEON_COLORS = [null, '#00f0ff', '#fff200', '#d400ff', '#39ff14', '#ff1744', '#2979ff', '#ff9100', '#e0e7ff'];

const SKINS = {
  retro: {
    colors: { dark: COLORS, light: COLORS_LIGHT },
    grid: null,
    drawBlock: drawRetroBlock,
  },
  neon: {
    colors: { dark: NEON_COLORS, light: NEON_COLORS },
    grid: '#16162a', // el tablero es negro también en tema claro
    glow: true,
    drawBlock: drawNeonBlock,
  },
  pastel: {
    colors: {
      dark: [null, '#a8e6ef', '#fdeaa7', '#d7bde2', '#b8e6c1', '#f5b7b1', '#b3cdf6', '#fad7a0', '#cfd8dc'],
      light: [null, '#7fd3e0', '#f7d774', '#c39bd3', '#93d5a2', '#f1948a', '#92b4ec', '#f5bd75', '#aab7bf'],
    },
    grid: null,
    drawBlock: drawPastelBlock,
  },
  pixel: {
    colors: {
      dark: [null, '#29adff', '#ffcc27', '#a349a4', '#00b844', '#e8283c', '#3f5fd9', '#f77f00', '#8b9bb4'],
      light: [null, '#1c93e0', '#e6ac00', '#8b2f8c', '#009636', '#c81e30', '#2f49b5', '#d96c00', '#6b7a92'],
    },
    grid: null,
    drawBlock: drawPixelBlock,
  },
};

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const restartBtn = document.getElementById('restart-btn');
const themeToggle = document.getElementById('theme-toggle');
const themeLabel = document.getElementById('theme-label');
const skinSelect = document.getElementById('skin-select');

const THEME_KEY = 'tetris-theme';
let theme = 'dark';
let gridColor = '#22222e';
let palette = COLORS;
const SKIN_KEY = 'tetris-skin';
let activeSkin = SKINS.retro;

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function randomPiece() {
  const type = Math.floor(Math.random() * (PIECES.length - 1)) + 1;
  const shape = PIECES[type].map(row => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
}

function collide(shape, ox, oy) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function rotateCW(shape) {
  const rows = shape.length, cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      result[c][rows - 1 - r] = shape[r][c];
  return result;
}

function tryRotate() {
  const rotated = rotateCW(current.shape);
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collide(rotated, current.x + kick, current.y)) {
      current.shape = rotated;
      current.x += kick;
      return;
    }
  }
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        board[current.y + r][current.x + c] = current.shape[r][c];
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(v => v !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  if (cleared) {
    lines += cleared;
    score += (LINE_SCORES[cleared] || 0) * level;
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(100, 1000 - (level - 1) * 90);
    updateHUD();
  }
}

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const gy = ghostY();
  score += (gy - current.y) * 2;
  current.y = gy;
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

function lockPiece() {
  merge();
  clearLines();
  spawn();
}

function spawn() {
  current = next;
  next = randomPiece();
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
  drawNext();
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
}

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  context.globalAlpha = alpha ?? 1;
  activeSkin.drawBlock(context, x * size, y * size, size, palette[colorIndex]);
  resetEffects(context);
}

function resetEffects(context) {
  context.globalAlpha = 1;
  context.shadowBlur = 0;
  context.shadowColor = 'transparent';
}

function drawRetroBlock(context, px, py, size, color) {
  context.fillStyle = color;
  context.fillRect(px + 1, py + 1, size - 2, size - 2);
  // highlight
  context.fillStyle = theme === 'light' ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.12)';
  context.fillRect(px + 1, py + 1, size - 2, 4);
}

function drawNeonBlock(context, px, py, size, color) {
  context.shadowColor = color;
  context.shadowBlur = size * 0.5;
  context.fillStyle = color;
  context.fillRect(px + 3, py + 3, size - 6, size - 6);
  // núcleo oscuro para que se vea como un tubo de neón
  context.shadowBlur = 0;
  context.fillStyle = 'rgba(0,0,0,0.55)';
  context.fillRect(px + 6, py + 6, size - 12, size - 12);
}

// Rectángulo redondeado con arcTo (ctx.roundRect no está en todos los navegadores)
function roundedPath(context, x, y, w, h, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + w, y, x + w, y + h, radius);
  context.arcTo(x + w, y + h, x, y + h, radius);
  context.arcTo(x, y + h, x, y, radius);
  context.arcTo(x, y, x + w, y, radius);
  context.closePath();
}

function drawPastelBlock(context, px, py, size, color) {
  context.fillStyle = color;
  roundedPath(context, px + 1.5, py + 1.5, size - 3, size - 3, size * 0.28);
  context.fill();
  context.fillStyle = 'rgba(255,255,255,0.4)';
  roundedPath(context, px + 5, py + 4, size - 10, size * 0.22, size * 0.11);
  context.fill();
}

// Textura sobre una rejilla de 7x7 "píxeles": [columna, fila]
const PIXEL_LIGHTS = [[1, 1], [2, 1], [1, 2], [4, 3], [2, 4]];
const PIXEL_SHADOWS = [[4, 1], [3, 2], [5, 4], [4, 5], [1, 5]];

function drawPixelBlock(context, px, py, size, color) {
  const full = size - 2;
  const u = full / 7;
  const x0 = px + 1;
  const y0 = py + 1;
  context.fillStyle = color;
  context.fillRect(x0, y0, full, full);
  // bordes iluminados (arriba e izquierda)
  context.fillStyle = 'rgba(255,255,255,0.45)';
  context.fillRect(x0, y0, full, u);
  context.fillRect(x0, y0 + u, u, full - u);
  // bordes en sombra (abajo y derecha)
  context.fillStyle = 'rgba(0,0,0,0.35)';
  context.fillRect(x0 + u, y0 + full - u, full - u, u);
  context.fillRect(x0 + full - u, y0 + u, u, full - 2 * u);
  // textura interior
  context.fillStyle = 'rgba(255,255,255,0.3)';
  for (const [c, r] of PIXEL_LIGHTS) context.fillRect(x0 + c * u, y0 + r * u, u, u);
  context.fillStyle = 'rgba(0,0,0,0.2)';
  for (const [c, r] of PIXEL_SHADOWS) context.fillRect(x0 + c * u, y0 + r * u, u, u);
}

// Dibuja el agujero redondo de la tuerca (solo contorno) en la celda (x, y)
function drawNutHole(context, x, y, size, alpha) {
  context.globalAlpha = alpha ?? 1;
  context.strokeStyle = palette[NUT];
  context.lineWidth = Math.max(2, size / 10);
  if (activeSkin.glow) {
    context.shadowColor = palette[NUT];
    context.shadowBlur = size * 0.5;
  }
  context.beginPath();
  context.arc(x * size + size / 2, y * size + size / 2, size * 0.32, 0, Math.PI * 2);
  context.stroke();
  resetEffects(context);
}

function drawGrid() {
  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * BLOCK, 0);
    ctx.lineTo(c * BLOCK, ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * BLOCK);
    ctx.lineTo(COLS * BLOCK, r * BLOCK);
    ctx.stroke();
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      drawBlock(ctx, c, r, board[r][c], BLOCK);

  // en Game Over solo queda el tablero (la pieza que no cabía lo taparía)
  if (gameOver) return;

  // ghost
  const gy = ghostY();
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, 0.2);
  if (current.type === NUT) drawNutHole(ctx, current.x + 1, gy + 1, BLOCK, 0.2);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);
  if (current.type === NUT) drawNutHole(ctx, current.x + 1, current.y + 1, BLOCK);
}

function drawNext() {
  const NB = 30;
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  const shape = next.shape;
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB);
  if (next.type === NUT) drawNutHole(nextCtx, offX + 1, offY + 1, NB);
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()}`;
  overlay.classList.remove('hidden');
}

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  if (!paused) {
    lastTime = performance.now();
    loop(lastTime);
  } else {
    cancelAnimationFrame(animId);
    overlayTitle.textContent = 'PAUSA';
    overlayScore.textContent = '';
    overlay.classList.remove('hidden');
  }
}

function loop(ts) {
  if (gameOver || paused) return;
  const dt = ts - lastTime;
  lastTime = ts;
  dropAccum += dt;
  if (dropAccum >= dropInterval) {
    dropAccum = 0;
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
    } else {
      lockPiece();
    }
  }
  draw();
  // endGame() can't cancel the frame that is currently running, so stop here
  if (gameOver) return;
  animId = requestAnimationFrame(loop);
}

function init() {
  board = createBoard();
  score = 0;
  lines = 0;
  level = 1;
  paused = false;
  gameOver = false;
  dropInterval = 1000;
  dropAccum = 0;
  lastTime = performance.now();
  next = randomPiece();
  spawn();
  updateHUD();
  overlay.classList.add('hidden');
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  if (e.code === 'KeyP') { togglePause(); return; }
  if (paused || gameOver) return;
  switch (e.code) {
    case 'ArrowLeft':
      if (!collide(current.shape, current.x - 1, current.y)) current.x--;
      break;
    case 'ArrowRight':
      if (!collide(current.shape, current.x + 1, current.y)) current.x++;
      break;
    case 'ArrowDown':
      softDrop();
      break;
    case 'ArrowUp':
    case 'KeyX':
      tryRotate();
      break;
    case 'Space':
      e.preventDefault();
      hardDrop();
      break;
  }
  updateHUD();
});

restartBtn.addEventListener('click', init);

function applyTheme(name) {
  theme = name === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', theme);
  const isLight = theme === 'light';
  themeToggle.setAttribute('aria-checked', String(isLight));
  themeLabel.textContent = isLight ? 'Modo oscuro' : 'Modo claro';
  themeToggle.setAttribute('aria-label', themeLabel.textContent);
  refreshLook();
}

// Combina tema y skin: paleta, color de rejilla y repintado
function refreshLook() {
  palette = activeSkin.colors[theme];
  // cachea el color de la rejilla (evita getComputedStyle en cada frame)
  gridColor = activeSkin.grid
    || getComputedStyle(document.documentElement).getPropertyValue('--grid').trim()
    || gridColor;
  // refresca los canvas (el loop no corre en pausa ni en game over)
  if (current && next) { draw(); drawNext(); }
}

function applySkin(name) {
  const skin = Object.prototype.hasOwnProperty.call(SKINS, name) ? name : 'retro';
  activeSkin = SKINS[skin];
  document.documentElement.setAttribute('data-skin', skin);
  skinSelect.value = skin;
  refreshLook();
}

skinSelect.addEventListener('change', () => {
  applySkin(skinSelect.value);
  try { localStorage.setItem(SKIN_KEY, skinSelect.value); } catch (e) { /* almacenamiento no disponible */ }
  skinSelect.blur(); // evita que las flechas cambien la skin mientras se juega
});

// Si el select conserva el foco tras usarlo con el ratón (se abrió y se cerró
// sin cambiar), las teclas son del juego (la "P" elegiría "Pastel"). Si se llegó
// con el teclado, son del select y no deben mover la pieza.
let skinUsedByPointer = false;
skinSelect.addEventListener('pointerdown', () => { skinUsedByPointer = true; });
skinSelect.addEventListener('blur', () => { skinUsedByPointer = false; });
skinSelect.addEventListener('keydown', e => {
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyP', 'KeyX'].includes(e.code)) return;
  if (skinUsedByPointer) {
    e.preventDefault();
    skinSelect.blur();
  } else {
    e.stopPropagation();
  }
});

themeToggle.addEventListener('click', () => {
  const nextTheme = theme === 'dark' ? 'light' : 'dark';
  applyTheme(nextTheme);
  try { localStorage.setItem(THEME_KEY, nextTheme); } catch (e) { /* almacenamiento no disponible */ }
  themeToggle.blur(); // evita que Space/Enter vuelvan a activar el botón
});

let savedTheme = 'dark';
try { savedTheme = localStorage.getItem(THEME_KEY) || 'dark'; } catch (e) { /* ignorar */ }
applyTheme(savedTheme);

let savedSkin = 'retro';
try { savedSkin = localStorage.getItem(SKIN_KEY) || 'retro'; } catch (e) { /* ignorar */ }
applySkin(savedSkin);

init();
