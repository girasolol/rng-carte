'use strict';
// Petits outils de dessin : couleurs, textes, halos, étoiles, pièces.

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const eoc = t => 1 - Math.pow(1 - t, 3);
const eic = t => t * t * t;
const eio = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const eob = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const approach = (c, tg, sp, dt) => c + (tg - c) * Math.min(1, sp * dt);

const WHITE = [255, 255, 255], BLACK = [0, 0, 0], INK = [14, 16, 20];
const INKS = 'rgb(14,16,20)';
const GOLD = [255, 210, 77]; // MemeCoins

// Thème du site : fond anthracite + 2 teintes, or et gris acier (les raretés gardent leurs propres couleurs).
// Pour changer l'ambiance du site, c'est ici.
const THEME = {
  gold: [214, 162, 64], goldDark: [140, 98, 28], goldLight: [244, 216, 150],
  steel: [96, 108, 128], steelDark: [46, 52, 64], steelLight: [184, 192, 206],
};
const STEEL_L = '#B8C0CE', GOLD_L = '#F4D896', GOLD_TXT = '#E8B865';
const BG_TOP = '#0B0D11', BG_BOTTOM = '#181B22';   // fond
const PANEL = 'rgba(22,25,31,.9)';                 // panneaux, messages, compteurs
/** Couleurs des boutons : [haut-gauche, bas-droite] */
const BTN = {
  main: [THEME.gold, THEME.goldDark],        // action principale
  alt: [THEME.steel, THEME.steelDark],       // navigation
  sell: [[226, 186, 100], [120, 84, 26]],    // vendre / acheter
};
const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const mix = (a, b, t) => [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t));
const hsl = (h, s = 85, l = 62, a = 1) => `hsla(${(((h % 1) + 1) % 1) * 360},${s}%,${l}%,${a})`;
const glowStyle = (r, t, a) => r === 'MYTHIQUE' ? hsl(t * .25, 85, 62, a)
  : r === 'DIVIN' ? hsl(.13, 100, 72 + 16 * Math.sin(t * 3), a) // or qui pulse vers le blanc
  : rgb(RAR[r].c, a);
/** Couleur des particules d'une rareté (null = arc-en-ciel) */
const partCol = r => r === 'MYTHIQUE' ? null : RAR[r].c;

const FONT = '"Baloo 2", "Arial Rounded MT Bold", system-ui, sans-serif';
const font = (w, s) => `${w} ${s}px ${FONT}`;

function rr(g, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function star(g, cx, cy, ro, ri, n, rot) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? ri : ro, a = rot + i * Math.PI / n - Math.PI / 2;
    const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
    i ? g.lineTo(px, py) : g.moveTo(px, py);
  }
  g.closePath();
}
/** Halo : plusieurs contours transparents de plus en plus larges */
function glowRR(g, x, y, w, h, r, styleFn, strength, spread) {
  if (strength <= 0) return;
  g.save();
  g.lineJoin = 'round';
  for (let i = 6; i >= 1; i--) {
    g.lineWidth = spread * 2 * i / 6;
    g.strokeStyle = styleFn(Math.min(1, strength * .09));
    rr(g, x, y, w, h, r);
    g.stroke();
  }
  g.restore();
}
function radialGlow(g, cx, cy, rad, colFn, a) {
  if (rad <= 1 || a <= 0) return;
  const gr = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
  gr.addColorStop(0, colFn(a));
  gr.addColorStop(1, colFn(0));
  g.fillStyle = gr;
  g.beginPath(); g.arc(cx, cy, rad, 0, Math.PI * 2); g.fill();
}
function rays(g, cx, cy, rad, ang, colFn, a, n) {
  if (rad <= 1 || a <= 0) return;
  const half = Math.PI / n * .45;
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const b = ang + i * Math.PI * 2 / n;
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(b - half) * rad, cy + Math.sin(b - half) * rad);
    g.lineTo(cx + Math.cos(b + half) * rad, cy + Math.sin(b + half) * rad);
    g.closePath();
  }
  const gr = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
  gr.addColorStop(0, colFn(a));
  gr.addColorStop(1, colFn(0));
  g.fillStyle = gr;
  g.fill();
}
function otext(g, txt, x, y, fill, outline, lw, align = 'center') {
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.miterLimit = 2;
  g.lineWidth = lw;
  g.strokeStyle = outline;
  g.strokeText(txt, x, y);
  g.fillStyle = fill;
  g.fillText(txt, x, y);
}
function fitFont(g, txt, weight, size, maxW) {
  g.font = font(weight, size);
  const w = g.measureText(txt).width;
  if (w > maxW) g.font = font(weight, size * maxW / w);
}
function wrap(g, text, maxW) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const cand = line ? line + ' ' + word : word;
    if (g.measureText(cand).width > maxW && line) { lines.push(line); line = word; } else line = cand;
  }
  if (line) lines.push(line);
  return lines;
}
function paragraph(g, text, x, y, maxW, maxH, size, color, weight = 500) {
  let sz = size, lines, lh;
  for (;;) {
    g.font = font(weight, sz);
    lines = wrap(g, text, maxW);
    lh = sz * 1.22;
    if (lines.length * lh <= maxH || sz <= size * .7) break;
    sz -= size * .05;
  }
  g.fillStyle = color;
  g.textAlign = 'left';
  g.textBaseline = 'top';
  const maxLines = Math.max(1, Math.floor(maxH / lh));
  lines.slice(0, maxLines).forEach((l, i) => g.fillText(l, x, y + i * lh));
  return lines.length * lh;
}
function coin(g, cx, cy, r) {
  const gr = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  gr.addColorStop(0, '#FFF1A8'); gr.addColorStop(.5, '#FFC72C'); gr.addColorStop(1, '#E08A00');
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fillStyle = gr; g.fill();
  g.lineWidth = r * .16; g.strokeStyle = '#A65E00'; g.stroke();
  g.beginPath(); g.arc(cx, cy, r * .68, 0, Math.PI * 2);
  g.lineWidth = r * .1; g.strokeStyle = 'rgba(166,94,0,.55)'; g.stroke();
  g.fillStyle = '#A65E00'; g.font = font(800, r * 1.05);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('M', cx, cy + r * .1);
}
