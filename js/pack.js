'use strict';
// Dessin du paquet de booster (et de sa déchirure).
// Le paquet fait 210 x 300 "unités" : tout est multiplié par s = w / 210.

function packPath(g, x, y, w, h) {
  const s = w / 210, teeth = 14, tooth = w / teeth, zh = 6 * s;
  g.beginPath();
  g.moveTo(x, y + zh);
  for (let i = 0; i < teeth; i++) { g.lineTo(x + i * tooth + tooth / 2, y); g.lineTo(x + (i + 1) * tooth, y + zh); }
  g.lineTo(x + w, y + h - zh);
  for (let i = teeth - 1; i >= 0; i--) { g.lineTo(x + i * tooth + tooth / 2, y + h); g.lineTo(x + i * tooth, y + h - zh); }
  g.closePath();
}

/** Dégradé « métal doré » vertical */
function goldMetal(g, y0, y1) {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  gr.addColorStop(0, '#FFF1CC'); gr.addColorStop(.35, '#E8B865'); gr.addColorStop(.55, '#B07E2C');
  gr.addColorStop(.75, '#F4D896'); gr.addColorStop(1, '#8C621C');
  return gr;
}
/** Texte avec des lettres espacées, centré sur cx */
function spacedText(g, txt, cx, y, sp) {
  const ws = [...txt].map(ch => g.measureText(ch).width);
  let x = cx - (ws.reduce((a, b) => a + b, 0) + sp * (txt.length - 1)) / 2;
  g.textAlign = 'left';
  [...txt].forEach((ch, i) => { g.fillText(ch, x, y); x += ws[i] + sp; });
  g.textAlign = 'center';
}
function diamond(g, x, y, r) {
  g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath();
}

/** Tout ce qui ne bouge pas : dessiné une fois puis mis en cache. */
function packBase(g, w, h) {
  const s = w / 210, cx = w / 2, cr = 22 * s, ly = 112 * s, R = 50 * s;

  // Corps : métal anthracite brossé
  packPath(g, 0, 0, w, h);
  const body = g.createLinearGradient(0, 0, w, h);
  body.addColorStop(0, '#363D49'); body.addColorStop(.4, '#1D2128'); body.addColorStop(.7, '#262B34'); body.addColorStop(1, '#121419');
  g.fillStyle = body; g.fill();
  g.save(); g.clip();
  for (let y = 0; y < h; y += 1.5 * s) { // brossé
    const a = .015 + .025 * frac(Math.sin(y * 12.9898) * 43758.5453);
    g.fillStyle = `rgba(255,255,255,${a})`; g.fillRect(0, y, w, .6 * s);
  }
  // Guilloché (motif de billet de banque) autour de l'emblème
  g.strokeStyle = 'rgba(232,184,101,.09)'; g.lineWidth = .8 * s;
  for (let i = 0; i < 48; i++) {
    const a = i / 48 * Math.PI * 2;
    g.beginPath(); g.arc(cx + Math.cos(a) * 34 * s, ly + Math.sin(a) * 34 * s, 70 * s, 0, Math.PI * 2); g.stroke();
  }
  // Vignette sur les bords
  const vg = g.createRadialGradient(cx, h * .45, w * .2, cx, h * .45, w * .85);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)');
  g.fillStyle = vg; g.fillRect(0, 0, w, h);

  // Soudures dorées en haut et en bas
  for (const [y0, y1] of [[0, cr], [h - cr, h]]) {
    g.fillStyle = goldMetal(g, y0, y1); g.fillRect(0, y0, w, y1 - y0);
    g.strokeStyle = 'rgba(60,40,10,.45)'; g.lineWidth = 1 * s; g.beginPath();
    for (let i = 3 * s; i < w; i += 4.5 * s) { g.moveTo(i, y0 + 6 * s); g.lineTo(i, y1 - 5 * s); }
    g.stroke();
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, y0 === 0 ? y1 - 1.5 * s : y0, w, 1.5 * s);
  }
  g.restore();

  // Cadre doré intérieur (double filet + coins en losange)
  const fx = 12 * s, fy = cr + 9 * s, fw = w - 24 * s, fh = h - 2 * cr - 18 * s;
  g.strokeStyle = 'rgba(232,184,101,.75)'; g.lineWidth = 1.4 * s;
  rr(g, fx, fy, fw, fh, 8 * s); g.stroke();
  g.strokeStyle = 'rgba(232,184,101,.3)'; g.lineWidth = .8 * s;
  rr(g, fx + 4 * s, fy + 4 * s, fw - 8 * s, fh - 8 * s, 6 * s); g.stroke();
  g.fillStyle = goldMetal(g, fy - 5 * s, fy + fh + 5 * s);
  for (const [px, py] of [[fx, fy], [fx + fw, fy], [fx, fy + fh], [fx + fw, fy + fh]]) { diamond(g, px, py, 5 * s); g.fill(); }

  // Petite mention en haut
  g.font = font(700, 8.5 * s); g.fillStyle = 'rgba(184,192,206,.75)'; g.textBaseline = 'middle';
  spacedText(g, 'SÉRIE 01  •  ÉDITION LIMITÉE', cx, fy + 14 * s, 1.2 * s);

  // Emblème Σ : anneau doré, graduations, médaillon sombre
  radialGlow(g, cx, ly, R * 1.7, a => `rgba(232,184,101,${a})`, .22);
  g.beginPath(); g.arc(cx, ly, R, 0, Math.PI * 2);
  g.fillStyle = goldMetal(g, ly - R, ly + R); g.fill();
  g.beginPath(); g.arc(cx, ly, R - 5 * s, 0, Math.PI * 2);
  const med = g.createRadialGradient(cx - 12 * s, ly - 14 * s, 0, cx, ly, R);
  med.addColorStop(0, '#3A414E'); med.addColorStop(1, '#0F1114');
  g.fillStyle = med; g.fill();
  g.strokeStyle = 'rgba(232,184,101,.55)'; g.lineWidth = 1 * s;
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * Math.PI * 2, r0 = R - 10 * s, r1 = R - (i % 5 ? 13 : 17) * s;
    g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, ly + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r1, ly + Math.sin(a) * r1); g.stroke();
  }
  g.font = font(800, 62 * s); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(0,0,0,.6)'; g.fillText('Σ', cx + 2 * s, ly + 6 * s);
  otext(g, 'Σ', cx, ly + 3 * s, goldMetal(g, ly - 26 * s, ly + 26 * s), 'rgba(40,26,6,.9)', 3 * s);

  // Titre
  g.font = font(800, 30 * s); g.fillStyle = '#fff'; g.textBaseline = 'middle';
  g.save(); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowOffsetY = 2 * s; g.shadowBlur = 4 * s;
  spacedText(g, 'SIGMA', cx, 188 * s, 4 * s);
  g.restore();
  g.font = font(800, 34 * s);
  otext(g, '67 RNG', cx, 218 * s, goldMetal(g, 204 * s, 232 * s), INKS, 6 * s);

  // Séparateur
  g.strokeStyle = 'rgba(232,184,101,.6)'; g.lineWidth = 1 * s;
  g.beginPath(); g.moveTo(cx - 60 * s, 240 * s); g.lineTo(cx - 8 * s, 240 * s); g.moveTo(cx + 8 * s, 240 * s); g.lineTo(cx + 60 * s, 240 * s); g.stroke();
  g.fillStyle = '#E8B865'; diamond(g, cx, 240 * s, 4 * s); g.fill();

  // Étiquette
  const label = `BOOSTER  •  ${PER_BOOSTER} CARTES`;
  g.font = font(800, 10.5 * s);
  const pw = g.measureText(label).width + 30 * s, ph = 19 * s, py = 251 * s;
  rr(g, cx - pw / 2, py, pw, ph, ph / 2); g.fillStyle = 'rgba(10,11,14,.85)'; g.fill();
  g.lineWidth = 1 * s; g.strokeStyle = 'rgba(232,184,101,.8)'; g.stroke();
  g.fillStyle = '#F4D896'; g.textAlign = 'center'; g.textBaseline = 'middle';
  spacedText(g, label, cx, py + ph / 2 + .8 * s, .6 * s);

  // Contour
  packPath(g, 0, 0, w, h); g.lineWidth = 1.5 * s; g.strokeStyle = 'rgba(244,216,150,.55)'; g.stroke();
}

/**
 * Dessine le paquet centré sur (cx, cy).
 * ready = booster disponible (sinon assombri), tilt = inclinaison -1..1 (reflets qui suivent la souris)
 */
function drawPack(g, cx, cy, w, h, t, ready, tilt = 0) {
  const x = cx - w / 2, y = cy - h / 2, s = w / 210, ly = y + 112 * s;
  // Ombre
  packPath(g, x + 6 * s, y + 12 * s, w, h); g.fillStyle = 'rgba(0,0,0,.45)'; g.fill();
  // Halo doré qui respire autour du paquet
  if (ready) {
    g.save();
    g.shadowColor = `rgba(232,184,101,${.45 + .25 * Math.sin(t * 3)})`;
    g.shadowBlur = 34 * s * SC * DPR;
    packPath(g, x, y, w, h); g.fillStyle = '#000'; g.fill();
    g.restore();
  }
  g.drawImage(cached('pack', w, h, gg => packBase(gg, w, h)), x, y, w, h);

  g.save();
  packPath(g, x, y, w, h); g.clip();
  // Film holographique : bandes or / acier / blanc qui glissent selon le temps et l'inclinaison
  const off = (t * .12 + tilt * .35) % 1;
  const holo = g.createLinearGradient(x - w * .5 + tilt * w * .4, y, x + w * 1.5 + tilt * w * .4, y + h);
  for (let i = 0; i <= 8; i++) {
    const k = (i / 8 + off) % 1, c = [[255, 241, 204], [96, 108, 128], [232, 184, 101], [184, 192, 206]][i % 4];
    holo.addColorStop(i / 8, rgb(c, .1 + .08 * Math.sin(k * Math.PI * 2)));
  }
  g.globalCompositeOperation = 'overlay';
  g.fillStyle = holo; g.fillRect(x, y, w, h);
  g.globalCompositeOperation = 'source-over';
  // Reflet qui traverse
  const p = ((t % 3.2) / 3.2) + tilt * .15, bx = x - w + p * w * 3;
  const sheen = g.createLinearGradient(bx, y, bx + w * .55, y + h * .35);
  sheen.addColorStop(0, 'rgba(255,255,255,0)'); sheen.addColorStop(.5, 'rgba(255,248,230,.32)'); sheen.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sheen; g.fillRect(x, y, w, h);
  // Anneau de pointillés qui tourne autour de l'emblème
  g.save();
  g.translate(cx, ly); g.rotate(t * (ready ? .5 : .12));
  g.setLineDash([3 * s, 5 * s]); g.lineWidth = 1.6 * s; g.strokeStyle = `rgba(244,216,150,${ready ? .8 : .35})`;
  g.beginPath(); g.arc(0, 0, 58 * s, 0, Math.PI * 2); g.stroke();
  g.restore();
  // Éclats qui scintillent sur le métal
  if (ready) {
    for (const [gx, gy, ph] of [[.22, .2, 0], [.8, .33, 2.1], [.3, .74, 4.2], [.74, .86, 1.3], [.62, .28, 3.3]]) {
      const tw = Math.sin(t * 2.4 + ph);
      if (tw <= .1) continue;
      g.fillStyle = `rgba(255,248,230,${tw})`;
      star(g, x + gx * w, y + gy * h, 9 * s * tw, 1.4 * s * tw, 4, t * .4); g.fill();
    }
  } else { g.fillStyle = 'rgba(8,9,12,.55)'; g.fillRect(x, y, w, h); }
  g.restore();
}

/** Paquet « en attente » dessiné derrière le principal (stock de boosters gratuits) */
function drawPackGhost(g, cx, cy, w, h, dark) {
  const x = cx - w / 2, y = cy - h / 2;
  packPath(g, x + 4, y + 8, w, h); g.fillStyle = 'rgba(0,0,0,.35)'; g.fill();
  g.drawImage(cached('pack', w, h, gg => packBase(gg, w, h)), x, y, w, h);
  packPath(g, x, y, w, h); g.fillStyle = `rgba(8,9,12,${dark})`; g.fill();
}

function tearClip(g, w, h, tearY, top) {
  const left = -w / 2 - 40, right = w / 2 + 40, teeth = 9, step = (right - left) / teeth, amp = 9 * w / 210;
  const far = top ? -h : h;
  g.beginPath(); g.moveTo(left, far); g.lineTo(left, tearY);
  for (let i = 0; i < teeth; i++) { g.lineTo(left + i * step + step / 2, tearY + (i % 2 ? amp : -amp)); g.lineTo(left + (i + 1) * step, tearY); }
  g.lineTo(right, far); g.closePath();
}

/** Petit hasard « fixe » : toujours le même nombre pour les mêmes (i, j) */
const hash2 = (i, j) => frac(Math.sin(i * 127.1 + j * 311.7) * 43758.5453);
/**
 * Fissures de lumière sur le paquet juste avant qu'il se déchire (paquet centré sur 0, 0).
 * k = 0 (rien) à 1 (fissuré de partout), colFn = couleur de la meilleure carte.
 */
function packCracks(g, w, h, k, colFn) {
  if (k <= .02) return;
  const s = w / 210, n = 10;
  g.save();
  packPath(g, -w / 2, -h / 2, w, h); g.clip();
  g.globalCompositeOperation = 'lighter';
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (let i = 0; i < n; i++) {
    const show = clamp(k * 1.6 - i / n * .9); // les fissures apparaissent l'une après l'autre
    if (show <= 0) continue;
    let a = i / n * Math.PI * 2 + hash2(i, 0), px = (hash2(i, 1) - .5) * 30 * s, py = -22 * s + (hash2(i, 2) - .5) * 20 * s;
    const pts = [[px, py]], steps = Math.ceil(9 * show);
    for (let j = 0; j < steps; j++) {
      a += (hash2(i, j + 3) - .5) * 1.1;
      const len = (10 + hash2(i, j + 40) * 12) * s;
      px += Math.cos(a) * len; py += Math.sin(a) * len;
      pts.push([px, py]);
    }
    for (const [lw, al] of [[9, .18], [4, .5], [1.6, 1]]) {
      g.lineWidth = lw * s * (.6 + .4 * show);
      g.strokeStyle = al === 1 ? `rgba(255,255,255,${show})` : colFn(al * show);
      g.beginPath(); pts.forEach(([x, y], j) => j ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
    }
  }
  g.restore();
}
