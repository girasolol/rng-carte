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
    gr.addColorStop(0, '#2A2F38'); gr.addColorStop(1, '#4A5262');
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
  gr.addColorStop(0, rgb(mix(c, BLACK, .7))); gr.addColorStop(1, '#121418');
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

/** Fausse rotation 3D d'une carte : rx = penchée gauche/droite, ry = haut/bas (de -1 à 1) */
function tilt3d(g, rx, ry) {
  g.transform(1 - Math.abs(rx) * .1, rx * .07, -ry * .05, 1 - Math.abs(ry) * .07, 0, 0);
}
/** Inclinaison d'une carte vers la souris (si la souris est dessus), sinon 0 */
function tiltTo(cx, cy, w, h, k = 1) {
  if (!ptr.mouse || ptr.x < -900 || k <= .01) return null;
  return { x: clamp((ptr.x - cx) / (w / 2), -1, 1) * k, y: clamp((ptr.y - cy) / (h / 2), -1, 1) * k };
}
/** Lumière qui court le long du bord (n traits lumineux qui tournent autour de la carte) */
function borderRunner(g, x, y, w, h, arc, s, t, colFn, n, speed) {
  if (!g.createConicGradient) return; // vieux navigateur : tant pis
  const cg = g.createConicGradient(t * speed, x + w / 2, y + h / 2);
  for (let i = 0; i < n; i++) {
    const o = i / n, l = .09 / n * 2;
    cg.addColorStop(o, colFn(0)); cg.addColorStop(o + l * .5, colFn(1)); cg.addColorStop(o + l, colFn(0));
  }
  cg.addColorStop(1, colFn(0));
  g.save();
  g.globalCompositeOperation = 'lighter';
  rr(g, x + 2 * s, y + 2 * s, w - 4 * s, h - 4 * s, arc * .9);
  g.strokeStyle = cg;
  g.lineWidth = 9 * s; g.globalAlpha = .35; g.stroke();
  g.lineWidth = 3 * s; g.globalAlpha = 1; g.stroke();
  g.restore();
}
/** Paillettes holographiques (dessinées une fois, puis réutilisées) */
function glitter(w, h) {
  return cached('glit', w, h, gg => {
    for (let i = 0; i < w * h / 260; i++) {
      const px = Math.random() * w, py = Math.random() * h, r = Math.random() * 1.2 + .3;
      gg.fillStyle = hsl(Math.random(), 90, 80, .5 + Math.random() * .5);
      gg.fillRect(px, py, r, r);
    }
  });
}
/** Auréole dorée des cartes divines (front = moitié devant la carte, sinon moitié derrière) */
function halo(g, x, y, w, s, t, front) {
  const cx = x + w / 2, cy = y - 12 * s + Math.sin(t * 2.2) * 4 * s, rx = w * .3, ry = w * .07;
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const [lw, a] of [[12, .15], [6, .35], [2.5, 1]]) {
    g.lineWidth = lw * s; g.strokeStyle = `rgba(255,226,140,${a * (.8 + .2 * Math.sin(t * 4))})`;
    g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2); g.stroke();
  }
  g.restore();
}

/**
 * Dessine la face d'une carte. tilt = { x, y } (-1..1) pour les reflets qui suivent la souris (optionnel).
 */
function drawFront(g, card, x, y, w, h, t, tilt = null) {
  const s = w / 240, arc = 22 * s, k = rank(card.r), c = RAR[card.r].c;
  if (k === 5) halo(g, x, y, w, s, t, false);
  rr(g, x + 3 * s, y + 10 * s, w, h, arc); g.fillStyle = 'rgba(0,0,0,.4)'; g.fill();
  const pulse = .5 + .5 * Math.sin(t * 3);
  const gs = [0, .35, .5 + .25 * pulse, .7 + .3 * pulse, .85 + .15 * pulse, 1.3 + .4 * pulse][k];
  glowRR(g, x, y, w, h, arc, a => glowStyle(card.r, t, a), gs, (k === 5 ? 24 : 16) * s);
  rr(g, x, y, w, h, arc); g.fillStyle = borderPaint(g, card.r, x, y, w, h, t); g.fill();
  g.drawImage(cached('f:' + card.id, w, h, gg => cardFace(gg, card, w, h)), x, y, w, h);
  const tx = tilt ? tilt.x : Math.sin(t * .7) * .3, ty = tilt ? tilt.y : 0;

  if (k >= 1) { // reflets holographiques
    g.save();
    rr(g, x, y, w, h, arc); g.clip();
    // le reflet suit la souris si on penche la carte, sinon il passe tout seul
    const per = [0, 4.2, 3.4, 3.4, 2.4, 1.8][k];
    const p = tilt ? .5 - tx * .55 - ty * .25 : (t % per) / per;
    const bx = x - w * 1.2 + p * w * 3.4;
    const gr = g.createLinearGradient(bx, y, bx + w * .7, y + h * .45);
    const sa = [0, .16, .3, .32, .36, .45][k] * (tilt ? 1.4 : 1);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, `rgba(255,255,255,${sa})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    if (k >= 2) { // film arc-en-ciel qui glisse avec l'inclinaison
      const off = tx * .6 + ty * .3 + t * .05;
      const rb = g.createLinearGradient(x - w * .2, y, x + w * 1.2, y + h);
      for (let i = 0; i <= 8; i++) rb.addColorStop(i / 8, hsl(off + i / 8, 95, 62, [0, 0, .06, .08, .14, .1][k] * (tilt ? 1.6 : 1)));
      g.globalCompositeOperation = 'overlay';
      g.fillStyle = rb; g.fillRect(x, y, w, h);
      g.globalCompositeOperation = 'source-over';
    }
    if (k >= 3) { // paillettes qui brillent selon l'angle
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = .18 + .3 * Math.abs(Math.sin(t * 1.3 + tx * 3 + ty * 2));
      g.drawImage(glitter(w, h), x, y, w, h);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }
    if (k === 5) { // lumière divine qui descend d'en haut
      const dv = g.createLinearGradient(0, y, 0, y + h);
      dv.addColorStop(0, `rgba(255,236,160,${.22 + .1 * pulse})`); dv.addColorStop(.5, 'rgba(255,236,160,0)');
      g.fillStyle = dv; g.fillRect(x, y, w, h);
    }
    g.restore();
  }
  // lumière qui court sur le bord : 1 trait pour Rare, puis 2, et arc-en-ciel pour Mythique
  if (k >= 1) {
    const light = mix(c, WHITE, .55);
    const colFn = k === 4 ? (a => hsl(t * .5, 95, 72, a)) : (a => rgb(light, a));
    borderRunner(g, x, y, w, h, arc, s, t, colFn, k >= 3 ? 2 : 1, [0, .9, 1.3, 1.6, 2, 2.3][k]);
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
  if (k === 5) halo(g, x, y, w, s, t, true);
}

function backBase(g, w, h) {
  const s = w / 240, arc = 22 * s, b = 9 * s;
  rr(g, 0, 0, w, h, arc);
  const bg = g.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#F0CC7A'); bg.addColorStop(.45, '#B9852F'); bg.addColorStop(.7, '#E2B862'); bg.addColorStop(1, '#6E4A12');
  g.fillStyle = bg; g.fill();
  rr(g, b, b, w - 2 * b, h - 2 * b, arc * .6);
  const ig = g.createRadialGradient(w / 2, h * .42, 0, w / 2, h / 2, w * .85);
  ig.addColorStop(0, '#303643'); ig.addColorStop(1, '#0E1014');
  g.fillStyle = ig; g.fill();
  g.save(); g.clip();
  // guilloché (motif de billet de banque) autour de l'emblème
  const cx = w / 2, cy = h / 2 - 12 * s, L = 46 * s;
  g.strokeStyle = 'rgba(232,184,101,.08)'; g.lineWidth = .8 * s;
  for (let i = 0; i < 40; i++) {
    const a = i / 40 * Math.PI * 2;
    g.beginPath(); g.arc(cx + Math.cos(a) * 30 * s, cy + Math.sin(a) * 30 * s, 64 * s, 0, Math.PI * 2); g.stroke();
  }
  g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 1 * s;
  g.beginPath();
  for (let i = -h; i < w + h; i += 16 * s) { g.moveTo(i, 0); g.lineTo(i + h, h); g.moveTo(i, h); g.lineTo(i + h, 0); }
  g.stroke(); g.restore();
  // cadre fin
  g.strokeStyle = 'rgba(232,184,101,.55)'; g.lineWidth = 1.2 * s;
  rr(g, b + 7 * s, b + 7 * s, w - 2 * b - 14 * s, h - 2 * b - 14 * s, arc * .4); g.stroke();
  // médaillon Σ
  radialGlow(g, cx, cy, L * 1.8, a => `rgba(232,184,101,${a})`, .2);
  g.beginPath(); g.arc(cx, cy, L, 0, Math.PI * 2); g.fillStyle = goldMetal(g, cy - L, cy + L); g.fill();
  g.beginPath(); g.arc(cx, cy, L - 5 * s, 0, Math.PI * 2);
  const lg = g.createRadialGradient(cx - 10 * s, cy - 12 * s, 0, cx, cy, L);
  lg.addColorStop(0, '#3A414E'); lg.addColorStop(1, '#101216');
  g.fillStyle = lg; g.fill();
  g.font = font(800, 58 * s); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(0,0,0,.6)'; g.fillText('Σ', cx + 2 * s, cy + 6 * s);
  otext(g, 'Σ', cx, cy + 3 * s, goldMetal(g, cy - 24 * s, cy + 24 * s), 'rgba(40,26,6,.9)', 3 * s);
  g.font = font(800, 24 * s); g.fillStyle = '#fff';
  g.save(); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowOffsetY = 2 * s; g.shadowBlur = 3 * s;
  spacedText(g, 'SIGMA', cx, h / 2 + 72 * s, 3 * s);
  g.restore();
  g.font = font(800, 22 * s); otext(g, '67 RNG', cx, h / 2 + 99 * s, goldMetal(g, h / 2 + 88 * s, h / 2 + 110 * s), INKS, 5 * s);
  g.fillStyle = 'rgba(244,216,150,.6)';
  const m = b + 20 * s;
  for (const [px, py] of [[m, m], [w - m, m], [m, h - m], [w - m, h - m]]) { star(g, px, py, 7 * s, 2.5 * s, 4, 0); g.fill(); }
}
/** Dos de carte. hintR / strength : la carte « brille » de la couleur de sa rareté avant d'être retournée */
function drawBack(g, x, y, w, h, t, hintR, strength, tilt = null) {
  const s = w / 240, arc = 22 * s;
  rr(g, x + 3 * s, y + 10 * s, w, h, arc); g.fillStyle = 'rgba(0,0,0,.4)'; g.fill();
  if (strength > 0) glowRR(g, x, y, w, h, arc, a => glowStyle(hintR, t, a), Math.min(1.6, strength * 1.7), 26 * s);
  g.drawImage(cached('back', w, h, gg => backBase(gg, w, h)), x, y, w, h);
  g.save();
  rr(g, x, y, w, h, arc); g.clip();
  const tx = tilt ? tilt.x : Math.sin(t * .8) * .4;
  const p = .5 - tx * .5 + (tilt ? 0 : Math.sin(t * .5) * .3), bx = x - w + p * w * 2.4;
  const gr = g.createLinearGradient(bx, y, bx + w * .6, y + h * .4);
  gr.addColorStop(0, 'rgba(255,240,200,0)'); gr.addColorStop(.5, 'rgba(255,240,200,.22)'); gr.addColorStop(1, 'rgba(255,240,200,0)');
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  if (strength > 0) { // la couleur de la rareté transperce le dos
    g.globalCompositeOperation = 'lighter';
    radialGlow(g, x + w / 2, y + h / 2 - 12 * s, w * .7, a => glowStyle(hintR, t, a), Math.min(.6, strength * .45));
    g.globalCompositeOperation = 'source-over';
  }
  g.restore();
  g.save();
  g.translate(x + w / 2, y + h / 2 - 12 * s); g.rotate(t * .6);
  g.setLineDash([10 * s, 8 * s]); g.lineWidth = 3 * s; g.lineCap = 'round'; g.strokeStyle = GOLD_L;
  g.beginPath(); g.arc(0, 0, 60 * s, 0, Math.PI * 2); g.stroke();
  g.restore();
  borderRunner(g, x, y, w, h, arc, s, t, strength > 0 ? (a => glowStyle(hintR, t, a)) : (a => `rgba(255,240,200,${a * .7})`), strength > .7 ? 2 : 1, 1 + strength);
}
function drawLocked(g, r, x, y, w, h, t) {
  const s = w / 240, arc = 22 * s, b = 9 * s, c = RAR[r].c;
  rr(g, x + 3 * s, y + 8 * s, w, h, arc); g.fillStyle = 'rgba(0,0,0,.3)'; g.fill();
  rr(g, x, y, w, h, arc); g.fillStyle = rgb(mix(c, [40, 44, 52], .65)); g.fill();
  rr(g, x + b, y + b, w - 2 * b, h - 2 * b, arc * .6); g.fillStyle = '#14161A'; g.fill();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = font(800, 120 * s); g.fillStyle = `rgba(255,255,255,${.1 + .08 * (.5 + .5 * Math.sin(t * 2))})`;
  g.fillText('?', x + w / 2, y + h * .5);
  g.font = font(800, 17 * s); g.fillStyle = 'rgba(255,255,255,.35)';
  g.fillText('???', x + w / 2, y + b + 22 * s);
  g.save(); // reflet qui passe sur la carte verrouillée
  rr(g, x + b, y + b, w - 2 * b, h - 2 * b, arc * .6); g.clip();
  const p = ((t * .25 + x * .002) % 1.4) - .2, bx = x - w * .5 + p * w * 2;
  const sh = g.createLinearGradient(bx, y, bx + w * .5, y + h * .4);
  sh.addColorStop(0, rgb(c, 0)); sh.addColorStop(.5, rgb(c, .1)); sh.addColorStop(1, rgb(c, 0));
  g.fillStyle = sh; g.fillRect(x, y, w, h);
  g.restore();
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
