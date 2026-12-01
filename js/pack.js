'use strict';
// Dessin du paquet de booster (et de sa déchirure).

function packPath(g, x, y, w, h) {
  const s = w / 210, teeth = 14, tooth = w / teeth, zh = 6 * s;
  g.beginPath();
  g.moveTo(x, y + zh);
  for (let i = 0; i < teeth; i++) { g.lineTo(x + i * tooth + tooth / 2, y); g.lineTo(x + (i + 1) * tooth, y + zh); }
  g.lineTo(x + w, y + h - zh);
  for (let i = teeth - 1; i >= 0; i--) { g.lineTo(x + i * tooth + tooth / 2, y + h); g.lineTo(x + i * tooth, y + h - zh); }
  g.closePath();
}
function packBase(g, w, h) {
  const s = w / 210, cx = w / 2, cy = h / 2;
  packPath(g, 0, 0, w, h);
  const foil = g.createLinearGradient(0, 0, w, h);
  foil.addColorStop(0, '#5B2BFF'); foil.addColorStop(.38, '#D62BFF'); foil.addColorStop(.72, '#FF3D8B'); foil.addColorStop(1, '#FFB020');
  g.fillStyle = foil; g.fill();
  g.save(); g.clip();
  g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 6 * s; g.beginPath();
  for (let i = -h; i < w + h; i += 22 * s) { g.moveTo(i, 0); g.lineTo(i - h * .6, h); }
  g.stroke();
  const cr = 20 * s;
  g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, 0, w, cr); g.fillRect(0, h - cr, w, cr);
  g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1 * s; g.beginPath();
  for (let i = 4 * s; i < w; i += 5 * s) { g.moveTo(i, 7 * s); g.lineTo(i, cr - 2 * s); g.moveTo(i, h - cr + 2 * s); g.lineTo(i, h - 7 * s); }
  g.stroke();
  g.restore();
  const ly = cy - 34 * s, r = 56 * s;
  radialGlow(g, cx, ly, r * 1.6, a => `rgba(255,255,255,${a})`, .25);
  g.beginPath(); g.arc(cx, ly, r, 0, Math.PI * 2); g.fillStyle = 'rgba(26,16,38,.55)'; g.fill();
  g.lineWidth = 3 * s; g.strokeStyle = '#FFD24D'; g.stroke();
  g.font = font(800, 32 * s); otext(g, 'SIGMA', cx, ly + 3 * s, '#fff', INKS, 6 * s);
  g.font = font(800, 40 * s);
  const mg = g.createLinearGradient(0, cy + 35 * s, 0, cy + 70 * s);
  mg.addColorStop(0, '#FFF3B0'); mg.addColorStop(1, '#FFB020');
  otext(g, '67 RNG', cx, cy + 52 * s, mg, INKS, 7 * s);
  g.font = font(800, 18 * s); otext(g, 'BOOSTER', cx, cy + 80 * s, '#fff', INKS, 5 * s);
  const label = PER_BOOSTER + ' CARTES';
  g.font = font(800, 13 * s);
  const pw = g.measureText(label).width + 24 * s, ph = 23 * s;
  rr(g, cx - pw / 2, cy + 96 * s, pw, ph, ph / 2); g.fillStyle = INKS; g.fill();
  g.lineWidth = 1.2 * s; g.strokeStyle = '#FFD24D'; g.stroke();
  g.fillStyle = '#FFD24D'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(label, cx, cy + 96 * s + ph / 2 + 1 * s);
  packPath(g, 0, 0, w, h); g.lineWidth = 1.5 * s; g.strokeStyle = 'rgba(255,255,255,.4)'; g.stroke();
}
function drawPack(g, cx, cy, w, h, t, ready) {
  const x = cx - w / 2, y = cy - h / 2, s = w / 210;
  packPath(g, x + 6 * s, y + 12 * s, w, h); g.fillStyle = 'rgba(0,0,0,.4)'; g.fill();
  g.drawImage(cached('pack', w, h, gg => packBase(gg, w, h)), x, y, w, h);
  g.save();
  packPath(g, x, y, w, h); g.clip();
  const p = (t % 2.8) / 2.8, bx = x - w + p * w * 3;
  const gr = g.createLinearGradient(bx, y, bx + w * .5, y + h * .3);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  if (!ready) { g.fillStyle = 'rgba(10,5,25,.5)'; g.fillRect(x, y, w, h); }
  g.restore();
}
function tearClip(g, w, h, tearY, top) {
  const left = -w / 2 - 40, right = w / 2 + 40, teeth = 9, step = (right - left) / teeth, amp = 9 * w / 210;
  const far = top ? -h : h;
  g.beginPath(); g.moveTo(left, far); g.lineTo(left, tearY);
  for (let i = 0; i < teeth; i++) { g.lineTo(left + i * step + step / 2, tearY + (i % 2 ? amp : -amp)); g.lineTo(left + (i + 1) * step, tearY); }
  g.lineTo(right, far); g.closePath();
}
