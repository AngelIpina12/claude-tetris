'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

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

const MAX_START_LEVEL = 10;
const RECORDS_KEY = 'tetris-records';
const MAX_RECORDS = 5;
const MAX_NAME = 12;
const DEFAULT_NAME = 'Anónimo';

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
const resumeBtn = document.getElementById('resume-btn');
const pauseExtra = document.getElementById('pause-extra');
const controlsBtn = document.getElementById('controls-btn');
const pauseControls = document.getElementById('pause-controls');
const startLevelSelect = document.getElementById('start-level');
const recordsSection = document.getElementById('records');
const recordMessage = document.getElementById('record-message');
const recordForm = document.getElementById('record-form');
const nameInput = document.getElementById('name-input');
const recordsBody = document.getElementById('records-body');
const recordsEmpty = document.getElementById('records-empty');
const recordsTable = document.getElementById('records-table');
const bestComboEl = document.getElementById('best-combo');
const maxLinesEl = document.getElementById('max-lines');
const resetRecordsBtn = document.getElementById('reset-records-btn');
const themeToggle = document.getElementById('theme-toggle');
const themeLabel = document.getElementById('theme-label');

const THEME_KEY = 'tetris-theme';
let theme = 'dark';
let gridColor = '#22222e';
let palette = COLORS;

const SKIN_KEY = 'tetris-skin';
const skinSelector = document.getElementById('skin-selector');
const skinButtons = skinSelector.querySelectorAll('button');
let skin = 'retro';

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;
let startLevel = 1; // nivel con el que arrancó la partida en curso

// Teclas pulsadas durante el juego: su auto-repeat solo vale si no hubo pausa o reinicio
const heldKeys = new Set();

function dropIntervalFor(lvl) {
  return Math.max(100, 1000 - (lvl - 1) * 90);
}

let combo, maxCombo; // piezas consecutivas que limpian línea (racha actual y mejor de la partida)
let records = loadRecords();
let pendingRecord = null; // puntuación que entra en el top y aún no se ha guardado
let savedRank = -1;       // fila de la puntuación recién guardada (para resaltarla)

// ---- Menú de pausa ----
const START_LEVEL_KEY = 'tetris-start-level';
const MAX_START_LEVEL = 10;
const RESUME_LOCK_MS = 150;
const GAME_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'KeyX', 'Space'];

const pauseMenu = document.getElementById('pause-menu');
const resumeBtn = document.getElementById('resume-btn');
const pauseRestartBtn = document.getElementById('pause-restart-btn');
const controlsBtn = document.getElementById('controls-btn');
const pauseControls = document.getElementById('pause-controls');
const startLevelSelect = document.getElementById('start-level');

let startLevel = 1;         // nivel inicial de la partida en curso
let selectedStartLevel = 1; // elegido en el menú; se aplica en la próxima partida
let inputLockUntil = 0;
let blockRepeat = false;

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
  // el combo no afecta a la puntuación, solo a los récords
  combo = cleared ? combo + 1 : 0;
  maxCombo = Math.max(maxCombo, combo);
  if (cleared) {
    lines += cleared;
    score += (LINE_SCORES[cleared] || 0) * level;
    level = startLevel + Math.floor(lines / 10);
    dropInterval = dropIntervalFor(level);
    updateHUD();
  }
}

function dropIntervalFor(lvl) {
  return Math.max(100, 1000 - (lvl - 1) * 90);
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
  context.save();
  context.globalAlpha = alpha ?? 1;
  SKINS[skin].paint(context, x * size, y * size, size, palette[colorIndex], theme);
  context.restore();
}

// Dibuja el agujero redondo de la tuerca (solo contorno) en la celda (x, y)
function drawNutHole(context, x, y, size, alpha) {
  context.save();
  context.globalAlpha = alpha ?? 1;
  if (SKINS[skin].glow) {
    context.shadowColor = palette[NUT];
    context.shadowBlur = size * 0.4;
  }
  context.strokeStyle = palette[NUT];
  context.lineWidth = Math.max(2, size / 10);
  context.beginPath();
  context.arc(x * size + size / 2, y * size + size / 2, size * 0.32, 0, Math.PI * 2);
  context.stroke();
  context.restore();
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

  // ghost
  const gy = ghostY();
  const { ghostAlpha } = SKINS[skin];
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, ghostAlpha);
  if (current.type === NUT) drawNutHole(ctx, current.x + 1, gy + 1, BLOCK, ghostAlpha);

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

// ---- Récords ----

function emptyRecords() {
  return { top: [], bestCombo: 0, maxLines: 0 };
}

function toCount(value) {
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

function cleanName(value) {
  const name = typeof value === 'string' ? value.trim() : '';
  return Array.from(name).slice(0, MAX_NAME).join('') || DEFAULT_NAME;
}

// Tolera localStorage no disponible y datos ausentes o corruptos
function loadRecords() {
  try {
    const data = JSON.parse(localStorage.getItem(RECORDS_KEY));
    const top = (Array.isArray(data?.top) ? data.top : [])
      .filter(entry => toCount(entry?.score) > 0)
      .map(entry => ({
        name: cleanName(entry.name),
        score: toCount(entry.score),
        lines: toCount(entry.lines),
        combo: toCount(entry.combo),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_RECORDS);
    return { top, bestCombo: toCount(data?.bestCombo), maxLines: toCount(data?.maxLines) };
  } catch (e) {
    return emptyRecords();
  }
}

function saveRecords() {
  // si falla, los récords se conservan en memoria hasta cerrar la página
  try { localStorage.setItem(RECORDS_KEY, JSON.stringify(records)); } catch (e) { /* almacenamiento no disponible */ }
}

// Posición (0-4) que ocuparía la puntuación en el top, o -1 si no entra.
// En caso de empate se mantiene delante la puntuación más antigua.
function recordRank(points) {
  if (points <= 0) return -1;
  let rank = records.top.findIndex(entry => points > entry.score);
  if (rank === -1) rank = records.top.length;
  return rank < MAX_RECORDS ? rank : -1;
}

function commitPendingRecord() {
  if (!pendingRecord) return;
  const rank = recordRank(pendingRecord.score);
  if (rank !== -1) {
    records.top.splice(rank, 0, { name: cleanName(nameInput.value), ...pendingRecord });
    records.top.length = Math.min(records.top.length, MAX_RECORDS);
    saveRecords();
  }
  savedRank = rank;
  pendingRecord = null;
}

function renderRecords() {
  const rows = [...records.top];
  let highlight = savedRank;
  if (pendingRecord) {
    highlight = recordRank(pendingRecord.score);
    rows.splice(highlight, 0, { name: 'Tú', score: pendingRecord.score });
    rows.length = Math.min(rows.length, MAX_RECORDS);
  }

  recordsBody.replaceChildren(...rows.map((entry, i) => {
    const row = document.createElement('tr');
    if (i === highlight) row.className = 'highlight';
    for (const text of [i + 1, entry.name, entry.score.toLocaleString()]) {
      const cell = document.createElement('td');
      cell.textContent = text; // nunca innerHTML: el nombre lo escribe el usuario
      row.appendChild(cell);
    }
    return row;
  }));

  recordsTable.hidden = rows.length === 0;
  recordsEmpty.hidden = rows.length > 0;
  bestComboEl.textContent = records.bestCombo;
  maxLinesEl.textContent = records.maxLines;
  recordForm.hidden = !pendingRecord;
  recordMessage.hidden = highlight === -1;
  recordMessage.textContent = highlight === -1 ? '' : `¡Entras en el top ${MAX_RECORDS}! Puesto ${highlight + 1}`;
}

// ---- Overlay (inicio, pausa y game over) ----

function showOverlay(mode, title, subtitle) {
  overlay.dataset.mode = mode;
  overlayTitle.textContent = title;
  overlayScore.textContent = subtitle;
  restartBtn.textContent = mode === 'start' ? 'Jugar' : 'Reiniciar';
  const isPause = mode === 'pause';
  resumeBtn.hidden = !isPause;
  pauseExtra.hidden = !isPause;
  recordsSection.hidden = isPause;
  resetRecordsBtn.hidden = isPause;
  if (isPause) setControlsVisible(false);
  else renderRecords();
  overlay.classList.remove('hidden');
  themeToggle.inert = isPause; // en pausa solo siguen activos el menú y las skins
  if (isPause) resumeBtn.focus();
}

function hideOverlay() {
  // suelta el foco para que las teclas del juego no vayan a un control oculto
  if (overlay.contains(document.activeElement)) document.activeElement.blur();
  overlay.classList.add('hidden');
  themeToggle.inert = false;
}

function showStartScreen() {
  showOverlay('start', 'RÉCORDS', '');
  restartBtn.focus();
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  records.bestCombo = Math.max(records.bestCombo, maxCombo);
  records.maxLines = Math.max(records.maxLines, lines);
  saveRecords();
  pendingRecord = recordRank(score) === -1 ? null : { score, lines, combo: maxCombo };
  nameInput.value = '';
  showOverlay('gameover', 'GAME OVER', `Puntuación: ${score.toLocaleString()}`);
  if (pendingRecord) nameInput.focus();
}

function setControlsVisible(visible) {
  pauseControls.hidden = !visible;
  controlsBtn.setAttribute('aria-expanded', String(visible));
  controlsBtn.textContent = visible ? 'Ocultar controles' : 'Ver controles';
}

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  heldKeys.clear();
  if (!paused) {
    hideOverlay();
    lastTime = performance.now(); // descarta el tiempo en pausa
    loop(lastTime);
  } else {
    cancelAnimationFrame(animId);
    showOverlay('pause', 'PAUSA', '');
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
  commitPendingRecord(); // reiniciar sin pulsar Guardar no pierde el récord
  savedRank = -1;
  board = createBoard();
  combo = 0;
  maxCombo = 0;
  score = 0;
  lines = 0;
  startLevel = Number(startLevelSelect.value);
  level = startLevel;
  paused = false;
  gameOver = false;
  dropInterval = dropIntervalFor(level);
  dropAccum = 0;
  lastTime = performance.now();
  heldKeys.clear();
  next = randomPiece();
  spawn();
  updateHUD();
  hideOverlay();
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  if (e.target instanceof HTMLInputElement) return; // escribiendo el nombre
  if (!board) return; // pantalla de inicio: aún no hay partida
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (!e.repeat) togglePause();
    return;
  }
  if (paused || gameOver) {
    // el menú se maneja con los botones nativos; una tecla mantenida no los activa
    if (e.repeat && ['Space', 'Enter', 'NumpadEnter'].includes(e.code)) e.preventDefault();
    return;
  }
  if (!e.repeat) {
    heldKeys.add(e.code);
  } else if (!heldKeys.has(e.code)) {
    e.preventDefault();
    return;
  }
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

document.addEventListener('keyup', () => { blockRepeat = false; });

restartBtn.addEventListener('click', init);
resumeBtn.addEventListener('click', togglePause);
controlsBtn.addEventListener('click', () => setControlsVisible(pauseControls.hidden));

for (let i = 1; i <= MAX_START_LEVEL; i++) startLevelSelect.add(new Option(i, i));
startLevelSelect.value = '1';

// la lista del menú se copia del panel lateral para no mantener dos
pauseControls.innerHTML = document.querySelector('.controls ul').innerHTML;

recordForm.addEventListener('submit', e => {
  e.preventDefault();
  commitPendingRecord();
  renderRecords();
  restartBtn.focus();
});

resetRecordsBtn.addEventListener('click', () => {
  if (!confirm('¿Borrar todos los récords? Esta acción no se puede deshacer.')) return;
  records = emptyRecords();
  pendingRecord = null;
  savedRank = -1;
  saveRecords();
  renderRecords();
});

resumeBtn.addEventListener('click', () => {
  resumeBtn.blur();
  if (paused) togglePause();
});

pauseRestartBtn.addEventListener('click', () => {
  pauseRestartBtn.blur();
  lockInput();
  init();
});

controlsBtn.addEventListener('click', () => {
  setControlsVisible(pauseControls.classList.contains('hidden'));
  controlsBtn.blur();
});

function parseStartLevel(value) {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= MAX_START_LEVEL ? n : 1;
}

for (let i = 1; i <= MAX_START_LEVEL; i++) startLevelSelect.add(new Option(i, i));

startLevelSelect.addEventListener('change', () => {
  selectedStartLevel = parseStartLevel(startLevelSelect.value);
  try { localStorage.setItem(START_LEVEL_KEY, selectedStartLevel); } catch (e) { /* almacenamiento no disponible */ }
  startLevelSelect.blur();
});

try { selectedStartLevel = parseStartLevel(localStorage.getItem(START_LEVEL_KEY)); } catch (e) { /* ignorar */ }
startLevelSelect.value = selectedStartLevel;

function applyTheme(name) {
  theme = name === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', theme);
  const isLight = theme === 'light';
  themeToggle.setAttribute('aria-checked', String(isLight));
  themeLabel.textContent = isLight ? 'Modo oscuro' : 'Modo claro';
  themeToggle.setAttribute('aria-label', themeLabel.textContent);
  refreshCanvases();
}

// Recalcula paleta y rejilla según skin + tema y redibuja
function refreshCanvases() {
  palette = SKINS[skin].colors[theme];
  // cachea el color de la rejilla (evita getComputedStyle en cada frame)
  gridColor = getComputedStyle(document.documentElement).getPropertyValue('--grid').trim() || gridColor;
  // el loop no corre en pausa ni en game over
  if (current && next) { draw(); drawNext(); return; }
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid(); // pantalla de inicio
}

function applySkin(name) {
  skin = Object.prototype.hasOwnProperty.call(SKINS, name) ? name : 'retro';
  document.documentElement.setAttribute('data-skin', skin);
  skinButtons.forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.skin === skin)));
  refreshCanvases();
}

// el clic no da foco al selector, para que no se quede con las teclas del juego
skinSelector.addEventListener('mousedown', e => e.preventDefault());
// Space es la caída: no debe activar un botón enfocado con Tab (Enter sí lo activa)
['keydown', 'keyup'].forEach(type => skinSelector.addEventListener(type, e => {
  if (e.code === 'Space') e.preventDefault();
}));
skinButtons.forEach(btn => btn.addEventListener('click', () => {
  applySkin(btn.dataset.skin);
  try { localStorage.setItem(SKIN_KEY, skin); } catch (e) { /* almacenamiento no disponible */ }
  btn.blur();
}));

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

showStartScreen();
