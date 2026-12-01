'use strict';
// Dessin des cartes : face, dos, carte verrouillée, badges.

function borderPaint(g, r, x, y, w, h, t) {
  const c = RAR[r].c;
  const gr = g.createLinearGradient(x, y, x + w, y + h);
  if (r === 'MYTHIQUE') {
    for (let i = 0; i <= 6; i++) gr.addColorStop(i / 6, hsl(t * .3 + i / 6));
  } else if (r === 'DIVIN') { // or et blanc qui défilent
    for (let i = 0; i <= 8; i++) gr.addColorStop(i / 8, hsl(.12 + .03 * Math.sin(t * 2 + i), 100, 60 + 32 * (.5 + .5 * Math.sin(t * 4 + i * 1.3))));
  } else if (r === 'LEGENDAIRE' || r === 'EPIQUE') {
    const p = ((t * (r === 'LEGENDAIRE' ? .45 : .28)) % 1.6) - .3;
    const dark = rgb(mix(c, BLACK, .35)), base = rgb(c), light = rgb(mix(c, WHITE, r === 'LEGENDAIRE' ? .75 : .5));
    gr.addColorStop(0, dark);
    if (p > .02 && p < .98) {
      gr.addColorStop(clamp(p - .18, .01, .99), base);
      gr.addColorStop(p, light);
      gr.addColorStop(clamp(p + .18, .01, .99), base);
    } else gr.addColorStop(.5, base);
    gr.addColorStop(1, dark);
  } else {
    gr.addColorStop(0, rgb(mix(c, WHITE, .35)));
    gr.addColorStop(1, rgb(mix(c, BLACK, .35)));
  }
  return gr;
}
function staticPillPaint(g, r, x, y, w, h) {
  const c = RAR[r].c;
  const gr = g.createLinearGradient(x, y, x + w, y + h);
  if (r === 'MYTHIQUE') for (let i = 0; i <= 6; i++) gr.addColorStop(i / 6, hsl(i / 6));
  else if (r === 'DIVIN') { gr.addColorStop(0, '#FFC72C'); gr.addColorStop(.5, '#FFFFFF'); gr.addColorStop(1, '#FFC72C'); }
  else { gr.addColorStop(0, rgb(mix(c, WHITE, .35))); gr.addColorStop(1, rgb(mix(c, BLACK, .15))); }
  return gr;
}

function drawArt(g, card, x, y, w, h, r) {
  g.save();
  rr(g, x, y, w, h, r);
  g.clip();
  const im = IMGS[card.id], bl = BLURS[card.id];
  if (!im || !im.complete || !im.naturalWidth || !bl) {
    const gr = g.createLinearGradient(x, y, x + w, y + h);
    gr.addColorStop(0, '#3A1C78'); gr.addColorStop(1, '#FF3B6B');
    g.fillStyle = gr; g.fillRect(x, y, w, h);
  } else {
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    const bs = Math.max(w / bl.width, h / bl.height);
    g.drawImage(bl, x + (w - bl.width * bs) / 2, y + (h - bl.height * bs) / 2, bl.width * bs, bl.height * bs);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y, w, h);
    const iw = im.naturalWidth, ih = im.naturalHeight;
    const s = card.whole ? Math.min(w / iw, h / ih) : Math.max(w / iw, h / ih);
    const dw = iw * s, dh = ih * s;
    g.drawImage(im, x + (w - dw) * card.fx, y + (h - dh) * card.fy, dw, dh);
    const sh = g.createLinearGradient(0, y, 0, y + h * .25);
    sh.addColorStop(0, 'rgba(0,0,0,.28)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sh; g.fillRect(x, y, w, h);
  }
  g.restore();
}

function rarityPill(g, r, cx, top, h, s) {
  const R = RAR[r];
  const label = R.label.toUpperCase();
  g.font = font(800, 10.5 * s);
  const tw = g.measureText(label).width;
  const sr = 4.3 * s, step = sr * 2.3;
  const pw = 10 * s + tw + 6 * s + R.stars * step + 6 * s;
  const px = cx - pw / 2;
  rr(g, px, top, pw, h, h / 2);
  g.fillStyle = staticPillPaint(g, r, px, top, pw, h);
  g.fill();
  g.lineWidth = 1 * s; g.strokeStyle = 'rgba(255,255,255,.5)'; g.stroke();
  g.fillStyle = INKS; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillText(label, px + 10 * s, top + h / 2 + .8 * s);
  for (let i = 0; i < R.stars; i++) {
    star(g, px + 10 * s + tw + 6 * s + step / 2 + i * step, top + h / 2, sr, sr * .45, 5, 0);
    g.fill();
  }
}

function statBox(g, atk, value, x, y, w, h, s) {
  const c = atk ? [255, 77, 94] : [77, 168, 255];
  rr(g, x, y, w, h, 10 * s);
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, rgb(c, .35)); gr.addColorStop(1, rgb(c, .12));
  g.fillStyle = gr; g.fill();
  g.lineWidth = 1.5 * s; g.strokeStyle = rgb(c); g.stroke();
  const ix = x + 13 * s, iy = y + h / 2;
  g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineCap = 'round';
  if (atk) {
    g.lineWidth = 2.4 * s;
    const gx = ix - 2.5 * s, gy = iy + 2.5 * s;
    g.beginPath();
    g.moveTo(gx, gy); g.lineTo(ix + 6.5 * s, iy - 6.5 * s);
    g.moveTo(gx - 3 * s, gy - 3 * s); g.lineTo(gx + 3 * s, gy + 3 * s);
    g.moveTo(gx, gy); g.lineTo(ix - 6.5 * s, iy + 6.5 * s);
    g.stroke();
  } else {
    g.beginPath();
    g.moveTo(ix - 6 * s, iy - 7 * s); g.lineTo(ix + 6 * s, iy - 7 * s); g.lineTo(ix + 6 * s, iy);
    g.quadraticCurveTo(ix + 6 * s, iy + 5 * s, ix, iy + 8 * s);
    g.quadraticCurveTo(ix - 6 * s, iy + 5 * s, ix - 6 * s, iy);
    g.closePath(); g.fill();
  }
  g.textBaseline = 'middle';
  g.font = font(700, 9.5 * s); g.fillStyle = 'rgba(255,255,255,.75)'; g.textAlign = 'left';
  g.fillText(atk ? 'ATK' : 'DEF', x + 25 * s, y + h / 2 + 1 * s);
  g.font = font(800, 19 * s); g.fillStyle = '#fff'; g.textAlign = 'right';
  g.fillText(String(value), x + w - 8 * s, y + h / 2 + 1.5 * s);
}

/** Tout l'intérieur de la carte (statique, mis en cache). */
function cardFace(g, card, w, h) {
  const s = w / 240, b = 9 * s, arc = 22 * s, c = RAR[card.r].c;
  rr(g, b, b, w - 2 * b, h - 2 * b, arc * .6);
  const gr = g.createLinearGradient(0, b, 0, h * .75);
  gr.addColorStop(0, rgb(mix(c, BLACK, .7))); gr.addColorStop(1, '#120c1e');
  g.fillStyle = gr; g.fill();
  g.lineWidth = 1.2 * s; g.strokeStyle = 'rgba(0,0,0,.5)'; g.stroke();

  const pad = 8 * s, ix = b + pad, iw = w - 2 * b - 2 * pad;
  const nTop = b + 5 * s, nH = 28 * s;
  rr(g, ix, nTop, iw, nH, 10 * s); g.fillStyle = rgb(c, .22); g.fill();
  fitFont(g, card.name, 800, 16 * s, iw - 14 * s);
  g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillText(card.name, ix + 7 * s, nTop + nH / 2 + 1.5 * s);

  const aTop = nTop + nH + 4 * s, aH = 140 * s;
  drawArt(g, card, ix, aTop, iw, aH, 10 * s);
  rr(g, ix, aTop, iw, aH, 10 * s); g.lineWidth = 2 * s; g.strokeStyle = rgb(mix(c, WHITE, .2)); g.stroke();

  const bTop = aTop + aH + 6 * s, bH = 20 * s;
  rarityPill(g, card.r, w / 2, bTop, bH, s);

  const sTop = h - b - 38 * s, dTop = bTop + bH + 5 * s;
  paragraph(g, card.desc, ix + 2 * s, dTop, iw - 4 * s, sTop - dTop - 3 * s, 10.5 * s, 'rgb(222,216,238)');

  const bw = (iw - 6 * s) / 2;
  statBox(g, true, card.atk, ix, sTop, bw, 32 * s, s);
  statBox(g, false, card.def, ix + bw + 6 * s, sTop, bw, 32 * s, s);
}

const frac = v => Math.abs(v - Math.floor(v));

function drawFront(g, card, x, y, w, h, t) {
  const s = w / 240, arc = 22 * s, k = rank(card.r);
  rr(g, x + 3 * s, y + 8 * s, w, h, arc); g.fillStyle = 'rgba(0,0,0,.35)'; g.fill();
  const pulse = .5 + .5 * Math.sin(t * 3);
  const gs = [0, .35, .5 + .25 * pulse, .7 + .3 * pulse, .85 + .15 * pulse, 1.3 + .4 * pulse][k];
  glowRR(g, x, y, w, h, arc, a => glowStyle(card.r, t, a), gs, (k === 5 ? 24 : 16) * s);
  rr(g, x, y, w, h, arc); g.fillStyle = borderPaint(g, card.r, x, y, w, h, t); g.fill();
  g.drawImage(cached('f:' + card.id, w, h, gg => cardFace(gg, card, w, h)), x, y, w, h);

  if (k >= 2) { // reflet holographique
    g.save();
    rr(g, x, y, w, h, arc); g.clip();
    const per = [0, 0, 3.4, 3.4, 2.4, 1.8][k], p = (t % per) / per, bx = x - w * 1.2 + p * w * 3.4;
    const gr = g.createLinearGradient(bx, y, bx + w * .7, y + h * .45);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, `rgba(255,255,255,${k === 5 ? .45 : .3})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    if (k === 4) {
      const rb = g.createLinearGradient(x, y, x + w, y + h);
      for (let i = 0; i <= 6; i++) rb.addColorStop(i / 6, hsl(t * .2 + i / 6, 90, 60, .1));
      g.fillStyle = rb; g.fillRect(x, y, w, h);
    } else if (k === 5) { // lumière divine qui descend d'en haut
      const dv = g.createLinearGradient(0, y, 0, y + h);
      dv.addColorStop(0, `rgba(255,236,160,${.22 + .1 * pulse})`); dv.addColorStop(.5, 'rgba(255,236,160,0)');
      g.fillStyle = dv; g.fillRect(x, y, w, h);
    }
    g.restore();
  }
  if (k >= 3) { // étoiles qui scintillent
    const n = [0, 0, 0, 5, 8, 12][k];
    for (let i = 0; i < n; i++) {
      const tw = Math.sin(t * 2.6 + i * 2.1);
      if (tw <= .05) continue;
      const px = x + 12 * s + frac(Math.sin(i * 12.9898 + 1.3) * 43758.5453) * (w - 24 * s);
      const py = y + 12 * s + frac(Math.sin(i * 78.233 + 4.1) * 12543.123) * (h - 24 * s);
      g.fillStyle = `rgba(255,255,255,${tw * .9})`;
      star(g, px, py, 8 * s * tw, 1.6 * s * tw, 4, t * .5); g.fill();
    }
  }
}

function backBase(g, w, h) {
  const s = w / 240, arc = 22 * s, b = 9 * s;
  rr(g, 0, 0, w, h, arc);
  const bg = g.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#9A6CFF'); bg.addColorStop(1, '#FF4FA3');
  g.fillStyle = bg; g.fill();
  rr(g, b, b, w - 2 * b, h - 2 * b, arc * .6);
  const ig = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * .8);
  ig.addColorStop(0, '#3E1E80'); ig.addColorStop(1, '#140A2E');
  g.fillStyle = ig; g.fill();
  g.save(); g.clip();
  g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 1 * s;
  g.beginPath();
  for (let i = -h; i < w + h; i += 16 * s) { g.moveTo(i, 0); g.lineTo(i + h, h); g.moveTo(i, h); g.lineTo(i + h, 0); }
  g.stroke(); g.restore();
  const cx = w / 2, cy = h / 2 - 10 * s, L = 50 * s;
  const lg = g.createLinearGradient(cx - L, cy - L, cx + L, cy + L);
  lg.addColorStop(0, '#FF4FA3'); lg.addColorStop(1, '#7B3CFF');
  g.beginPath(); g.arc(cx, cy, L, 0, Math.PI * 2); g.fillStyle = lg; g.fill();
  g.lineWidth = 2 * s; g.strokeStyle = 'rgba(255,255,255,.6)'; g.stroke();
  g.font = font(800, 26 * s); otext(g, 'SIGMA', cx, cy + 2 * s, '#fff', INKS, 5 * s);
  g.font = font(800, 24 * s); otext(g, '67 RNG', cx, h / 2 + 95 * s, '#FFD24D', INKS, 5 * s);
  g.fillStyle = 'rgba(255,255,255,.55)';
  const m = b + 18 * s;
  for (const [px, py] of [[m, m], [w - m, m], [m, h - m], [w - m, h - m]]) { star(g, px, py, 7 * s, 2.5 * s, 4, 0); g.fill(); }
}
function drawBack(g, x, y, w, h, t, hintR, strength) {
  const s = w / 240, arc = 22 * s;
  rr(g, x + 3 * s, y + 8 * s, w, h, arc); g.fillStyle = 'rgba(0,0,0,.35)'; g.fill();
  if (strength > 0) glowRR(g, x, y, w, h, arc, a => glowStyle(hintR, t, a), Math.min(1.6, strength * 1.7), 26 * s);
  g.drawImage(cached('back', w, h, gg => backBase(gg, w, h)), x, y, w, h);
  g.save();
  g.translate(x + w / 2, y + h / 2 - 10 * s); g.rotate(t * .6);
  g.setLineDash([10 * s, 8 * s]); g.lineWidth = 3 * s; g.lineCap = 'round'; g.strokeStyle = '#FFD24D';
  g.beginPath(); g.arc(0, 0, 64 * s, 0, Math.PI * 2); g.stroke();
  g.restore();
}
function drawLocked(g, r, x, y, w, h, t) {
  const s = w / 240, arc = 22 * s, b = 9 * s, c = RAR[r].c;
  rr(g, x + 3 * s, y + 8 * s, w, h, arc); g.fillStyle = 'rgba(0,0,0,.3)'; g.fill();
  rr(g, x, y, w, h, arc); g.fillStyle = rgb(mix(c, [42, 36, 56], .65)); g.fill();
  rr(g, x + b, y + b, w - 2 * b, h - 2 * b, arc * .6); g.fillStyle = '#15101f'; g.fill();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = font(800, 120 * s); g.fillStyle = `rgba(255,255,255,${.1 + .08 * (.5 + .5 * Math.sin(t * 2))})`;
  g.fillText('?', x + w / 2, y + h * .5);
  g.font = font(800, 17 * s); g.fillStyle = 'rgba(255,255,255,.35)';
  g.fillText('???', x + w / 2, y + b + 22 * s);
  const label = RAR[r].label.toUpperCase();
  g.font = font(800, 12 * s);
  const pw = g.measureText(label).width + 22 * s, ph = 22 * s, py = y + h - b - 36 * s;
  rr(g, x + w / 2 - pw / 2, py, pw, ph, ph / 2); g.fillStyle = rgb(c, .35); g.fill();
  g.fillStyle = rgb(c, .95); g.fillText(label, x + w / 2, py + ph / 2 + 1 * s);
}
function badge(g, text, c1, c2, x, y, w, t) {
  const s = w / 240;
  g.save();
  g.translate(x + w - 38 * s, y - 2 * s); g.rotate(.22);
  const p = 1 + .07 * Math.sin(t * 7); g.scale(p, p);
  g.font = font(800, 14 * s);
  const bw = g.measureText(text).width + 22 * s, bh = 26 * s;
  glowRR(g, -bw / 2, -bh / 2, bw, bh, bh / 2, a => rgb(c1, a), .8, 8 * s);
  rr(g, -bw / 2, -bh / 2, bw, bh, bh / 2);
  const gr = g.createLinearGradient(-bw / 2, 0, bw / 2, 0);
  gr.addColorStop(0, rgb(c1)); gr.addColorStop(1, rgb(c2));
  g.fillStyle = gr; g.fill();
  g.lineWidth = 1.5 * s; g.strokeStyle = '#fff'; g.stroke();
  g.fillStyle = INKS; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 0, 1.5 * s);
  g.restore();
}
function countBadge(g, n, r, x, y, w) {
  const s = w / 240, rad = 21 * s, cx = x + w - 10 * s, cy = y + 10 * s;
  g.beginPath(); g.arc(cx, cy, rad, 0, Math.PI * 2);
  g.fillStyle = INKS; g.fill();
  g.lineWidth = 3 * s; g.strokeStyle = rgb(RAR[r].c); g.stroke();
  g.font = font(800, 17 * s); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('x' + n, cx, cy + 1.5 * s);
}
