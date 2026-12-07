'use strict';

// Skins: paletas y funciones de dibujo de bloques. Se carga antes que game.js.
// Todas las paletas usan los mismos índices 1-8 que PIECES (game.js).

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

// Paleta para fondo claro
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

// Neon usa la misma paleta en ambos temas: su tablero siempre es negro
const COLORS_NEON = [null, '#00f5ff', '#fff200', '#d94bff', '#39ff14', '#ff2d55', '#3d8bff', '#ff9100', '#d6f4ff'];

const COLORS_PASTEL = [null, '#a8e6ef', '#fff0a8', '#d9b8f0', '#bfe8b8', '#f7b2b2', '#b8cdf7', '#ffd3a8', '#cfd8dc'];

// Algo más saturada para que no se pierda sobre fondo claro
const COLORS_PASTEL_LIGHT = [null, '#8fd8e6', '#f5da72', '#caa2e8', '#a3d899', '#f29c9c', '#9dbbf2', '#fcbf85', '#aebfca'];

// Textura 7×7: l = luz, s = trama, d = sombra, . = color base
const PIXEL_PATTERN = [
  'lllllld',
  'lll.s.d',
  'll.s.sd',
  'l.s.s.d',
  'ls.s.sd',
  'l.s.s.d',
  'ddddddd',
];
const PIXEL_SHADES = {
  l: 'rgba(255,255,255,0.45)',
  s: 'rgba(0,0,0,0.16)',
  d: 'rgba(0,0,0,0.4)',
};

// Las funciones de dibujo reciben la esquina (px, py) de la celda en píxeles.
// drawBlock (game.js) las envuelve en save()/restore(), así que el estado del
// contexto (alpha, sombra, trazo...) no se filtra a otros dibujos.

function paintRetro(context, px, py, size, color, theme) {
  context.fillStyle = color;
  context.fillRect(px + 1, py + 1, size - 2, size - 2);
  // highlight
  context.fillStyle = theme === 'light' ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.12)';
  context.fillRect(px + 1, py + 1, size - 2, 4);
}

function paintNeon(context, px, py, size, color) {
  const alpha = context.globalAlpha;
  context.fillStyle = color;
  context.globalAlpha = alpha * 0.25;
  context.fillRect(px + 3, py + 3, size - 6, size - 6);
  context.globalAlpha = alpha;
  context.shadowColor = color;
  context.shadowBlur = size * 0.4;
  context.strokeStyle = color;
  context.lineWidth = 2;
  context.strokeRect(px + 3, py + 3, size - 6, size - 6);
}

function roundedPath(context, x, y, w, h, r) {
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + w, y, x + w, y + h, r);
  context.arcTo(x + w, y + h, x, y + h, r);
  context.arcTo(x, y + h, x, y, r);
  context.arcTo(x, y, x + w, y, r);
  context.closePath();
}

function paintPastel(context, px, py, size, color, theme) {
  roundedPath(context, px + 1.5, py + 1.5, size - 3, size - 3, size * 0.28);
  context.fillStyle = color;
  context.fill();
  context.strokeStyle = theme === 'light' ? 'rgba(70,45,90,0.3)' : 'rgba(255,255,255,0.35)';
  context.lineWidth = 1;
  context.stroke();
  // brillo
  roundedPath(context, px + 6, py + 5, size - 12, size * 0.2, size * 0.1);
  context.fillStyle = 'rgba(255,255,255,0.45)';
  context.fill();
}

function paintPixel(context, px, py, size, color) {
  const unit = (size - 2) / PIXEL_PATTERN.length;
  context.fillStyle = color;
  context.fillRect(px + 1, py + 1, size - 2, size - 2);
  PIXEL_PATTERN.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      const shade = PIXEL_SHADES[row[c]];
      if (!shade) continue;
      context.fillStyle = shade;
      context.fillRect(px + 1 + c * unit, py + 1 + r * unit, unit, unit);
    }
  });
}

const SKINS = {
  retro: { colors: { dark: COLORS, light: COLORS_LIGHT }, paint: paintRetro, ghostAlpha: 0.2, glow: false },
  neon: { colors: { dark: COLORS_NEON, light: COLORS_NEON }, paint: paintNeon, ghostAlpha: 0.35, glow: true },
  pastel: { colors: { dark: COLORS_PASTEL, light: COLORS_PASTEL_LIGHT }, paint: paintPastel, ghostAlpha: 0.35, glow: false },
  pixel: { colors: { dark: COLORS, light: COLORS_LIGHT }, paint: paintPixel, ghostAlpha: 0.25, glow: false },
};
