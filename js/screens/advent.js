'use strict';
// Calendrier de l'avent : 24 cases, une par jour du 1er au 24 décembre.
// La case du jour est gratuite (et fait monter la série), une case ratée peut être rattrapée contre des MemeCoins.
// Les récompenses sont dans data.js (ADVENT), la logique dans progress.js.

const PAPERS = [ // papiers cadeaux : [couleur, couleur du motif, motif]
  ['#C8323C', 'rgba(255,255,255,.16)', 'stripes'], ['#1E7A46', 'rgba(255,230,150,.2)', 'stars'],
  ['#D6A240', 'rgba(255,255,255,.22)', 'dots'], ['#2A4A8C', 'rgba(255,255,255,.18)', 'flakes'],
  ['#8C2A6E', 'rgba(255,220,240,.18)', 'dots'], ['#E8EEF6', 'rgba(200,40,50,.22)', 'stripes'],
];

class Advent {
  constructor() {
    this.t = 0; this.parts = new Particles(); this.L = {}; this.snowT = 0;
    this.back = new Btn('RETOUR', ...BTN.alt, () => game.go(new Home()));
    this.hover = ADVENT.map(() => 0);
    this.anims = {};      // cases en train de s'ouvrir : jour -> temps
    this.confirm = 0;     // case ratée : il faut toucher 2 fois pour payer
    this.confirmDay = 0;
    syncAdvent();
  }
  lay() {
    const P = H > W * 1.1, L = this.L;
    L.P = P;
    L.cols = P ? 4 : 8; L.rows = Math.ceil(ADVENT.length / L.cols);
    L.top = P ? 196 : 146; L.bot = H - (P ? 104 : 96);
    L.gap = P ? 12 : 14;
    const aw = W - (P ? 32 : 60), ah = L.bot - L.top;
    L.dw = Math.min((aw - (L.cols - 1) * L.gap) / L.cols, ((ah - (L.rows - 1) * L.gap) / L.rows) / 1.12, 150);
    L.dh = L.dw * 1.12;
    L.x0 = (W - (L.cols * L.dw + (L.cols - 1) * L.gap)) / 2;
    L.y0 = L.top + (ah - (L.rows * L.dh + (L.rows - 1) * L.gap)) / 2;
    if (P) this.back.set(20, H - 80, Math.min(240, W * .4), 56);
    else this.back.set(24, H - 80, 220, 56);
  }
  doorPos(day) {
    const L = this.L, i = day - 1;
    return { x: L.x0 + (i % L.cols) * (L.dw + L.gap), y: L.y0 + Math.floor(i / L.cols) * (L.dh + L.gap) };
  }
  overDoor(x, y) {
    for (let d = 1; d <= ADVENT.length; d++) {
      const p = this.doorPos(d);
      if (x >= p.x && x <= p.x + this.L.dw && y >= p.y && y <= p.y + this.L.dh) return d;
    }
    return 0;
  }
  update(dt) {
    this.t += dt; this.lay();
    const over = this.overDoor(ptr.x, ptr.y);
    this.hover = this.hover.map((h, i) => {
      const on = over === i + 1;
      if (on && h < .05 && ptr.mouse) SFX.play('hover');
      return approach(h, on ? 1 : 0, 12, dt);
    });
    if (over) game.cursor = true;
    for (const d in this.anims) this.anims[d] += dt;
    this.confirm = Math.max(0, this.confirm - dt);
    this.snowT += dt; // neige
    while (this.snowT > .045) { this.snowT -= .045; this.parts.emit(Math.random() * W, -10, 0, 25 + Math.random() * 45, null, 'snow'); }
    const today = adventToday();
    if (today >= 1 && today <= ADVENT.length && adventStatus(today) === 'today' && Math.random() < dt * 8) { // la case du jour scintille
      const p = this.doorPos(today), L = this.L;
      this.parts.emit(p.x + Math.random() * L.dw, p.y + Math.random() * L.dh, 0, -30, Math.random() < .5 ? GOLD : WHITE, 'star');
    }
    this.back.update(dt);
    this.parts.update(dt);
  }
  click(x, y) {
    if (this.back.click(x, y)) return;
    const d = this.overDoor(x, y);
    if (d) this.tryOpen(d);
  }
  key(k) { if (k === 'Escape' || k === 'Backspace') game.go(new Home()); else if ((k === ' ' || k === 'Enter') && adventReady()) this.tryOpen(adventToday()); }
  tryOpen(day) {
    const st = adventStatus(day), p = this.doorPos(day), L = this.L, cx = p.x + L.dw / 2, cy = p.y + L.dh / 2;
    if (st === 'open') { SFX.play('click'); game.toast(`Case ${day} : ${rewardText(ADVENT[day - 1])}`, GOLD_L, true); return; }
    if (st === 'locked') {
      SFX.play('error');
      const today = adventToday();
      game.toast(!today ? 'Le calendrier ouvre le 1er décembre !' : `Patience ! Encore ${day - today} jour${day - today > 1 ? 's' : ''}…`, STEEL_L, true);
      return;
    }
    if (st === 'late' && (this.confirm <= 0 || this.confirmDay !== day)) { // case ratée : on demande confirmation
      if (!canPay(ADVENT_CATCHUP)) { SFX.play('error'); game.toast(`Il faut ${fmtNum(ADVENT_CATCHUP)} MemeCoins pour rattraper une case`, GOLD_L, true); return; }
      this.confirm = 3; this.confirmDay = day; SFX.play('click');
      game.toast(`Case ratée : ${fmtNum(ADVENT_CATCHUP)} MemeCoins pour l'ouvrir. Re-touche pour confirmer`, GOLD_L, true);
      return;
    }
    const res = openAdvent(day);
    if (res.err) { SFX.play('error'); return; }
    this.confirm = 0;
    this.anims[day] = 0;
    SFX.play('door'); setTimeout(() => SFX.play('gift'), 250);
    FX.shake(.3); FX.ring(cx, cy, [255, 220, 140], L.dw * 2.2, .6, 10);
    this.parts.burst(cx, cy, GOLD, 50, 100, 420, 'star');
    this.parts.burst(cx, cy, null, 50, 150, 500, 'conf');
    this.parts.burst(cx, cy, [255, 240, 200], 40, 80, 300, 'glow');
    const r = res.reward;
    if (r.coins) game.flyCoins(cx, cy, r.coins);
    if (res.streakBonus) setTimeout(() => { game.flyCoins(W / 2, 170, res.streakBonus); game.toast(`SÉRIE DE ${syncAdvent().streak} JOURS ! +${fmtNum(res.streakBonus)} MemeCoins`, '#FFB36B'); SFX.play('levelup'); }, 900);
    game.toast(`Jour ${day} : ${rewardText(r)} !`, '#FFE58A', true);
    if (day === ADVENT.length) { FX.flash([255, 230, 160], .6, .7); SFX.play('reveal', 4); FX.slowmo(.4, .5); BG.pulse([255, 80, 80], .8); }
    if (res.res) setTimeout(() => { if (game.screen === this) game.go(new Opening(res.res, { pack: r.pack, back: () => new Advent() })); }, 1300);
  }

  draw(g) {
    const L = this.L, t = this.t, P = L.P;
    if (!L.dw) this.lay();
    // guirlande lumineuse tout en haut
    this.drawGarland(g);
    g.font = font(800, P ? 38 : 42);
    const tg = g.createLinearGradient(0, 60, 0, 110);
    tg.addColorStop(0, '#FFFFFF'); tg.addColorStop(1, '#FF8A8A');
    otext(g, P ? 'CALENDRIER' : 'CALENDRIER DE L\'AVENT', 24, P ? 96 : 76, tg, INKS, 7, 'left');
    if (P) { g.font = font(800, 26); otext(g, 'DE L\'AVENT', 26, 126, tg, INKS, 6, 'left'); }
    coinChip(g, W - 16, P ? 66 : 16, true);
    const A = syncAdvent(), today = adventToday(), sub = !today ? 'Revient le 1er décembre : 24 cases à ouvrir !'
      : today > ADVENT.length ? 'Joyeux Noël ! Tu peux encore rattraper les cases ratées.' : `Aujourd'hui : case ${today}  •  ${A.opened.length}/${ADVENT.length} ouvertes`;
    g.font = font(600, 16); g.fillStyle = 'rgba(255,255,255,.78)'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(sub, 26, P ? 158 : 112);
    for (let d = 1; d <= ADVENT.length; d++) this.drawDoor(g, d);
    // série
    const next = Object.keys(ADVENT_STREAK).map(Number).find(n => n > A.streak);
    const sx = P ? W - 20 : W - 24, sy = H - 52;
    g.textAlign = 'right';
    g.font = font(800, 20); otext(g, `SÉRIE : ${A.streak} jour${A.streak > 1 ? 's' : ''}`, sx, sy - 12, A.streak ? '#FFB36B' : '#fff', INKS, 5, 'right');
    if (next) { g.font = font(600, 14); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillText(`${next} jours d'affilée = +${fmtNum(ADVENT_STREAK[next])}`, sx, sy + 14); }
    this.back.draw(g, t);
    this.parts.draw(g);
  }
  drawGarland(g) {
    const t = this.t, n = Math.max(8, Math.round(W / 70)), cols = ['#FF4B4B', '#4BE38F', '#FFD84D', '#5AB4FF'];
    g.strokeStyle = 'rgba(30,60,40,.9)'; g.lineWidth = 3;
    g.beginPath();
    for (let i = 0; i <= n * 4; i++) { const x = i / (n * 4) * W, y = 8 + Math.abs(Math.sin(i / 4 * Math.PI)) * 16; i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
    for (let i = 0; i < n; i++) {
      const x = (i + .5) / n * W, y = 8 + Math.abs(Math.sin((i + .5) * Math.PI)) * 16 + 8, on = Math.sin(t * 3 + i * 1.9) > -.3;
      const c = cols[i % 4];
      if (on) radialGlow(g, x, y, 22, a => hexA(c, a), .55);
      g.fillStyle = on ? c : 'rgba(90,90,100,.8)';
      g.beginPath(); g.ellipse(x, y + 4, 5, 8, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#444'; g.fillRect(x - 3, y - 6, 6, 5);
    }
  }
  /** Le papier cadeau d'une case (motif + ruban) : dessiné une fois puis réutilisé */
  paper(day) {
    const L = this.L, [col, pat, kind] = PAPERS[(day * 5) % PAPERS.length], w = L.dw, h = L.dh, big = day === ADVENT.length;
    return cached('door' + day, w, h, gg => {
      rr(gg, 0, 0, w, h, 10); gg.fillStyle = big ? goldMetal(gg, 0, h) : col; gg.fill();
      gg.save(); rr(gg, 0, 0, w, h, 10); gg.clip();
      gg.fillStyle = pat; gg.strokeStyle = pat; gg.lineWidth = w * .07;
      if (kind === 'stripes') for (let i = -h; i < w + h; i += w * .22) { gg.beginPath(); gg.moveTo(i, 0); gg.lineTo(i + h, h); gg.stroke(); }
      else if (kind === 'dots') for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { gg.beginPath(); gg.arc((i + (j % 2) * .5) * w / 5, j * h / 5, w * .035, 0, 6.283); gg.fill(); }
      else for (let i = 0; i < 9; i++) { star(gg, hash2(day, i) * w, hash2(i, day) * h, w * .07, w * .028, kind === 'flakes' ? 6 : 5, 0); gg.fill(); }
      // ruban en croix
      gg.fillStyle = big ? '#C8323C' : 'rgba(244,216,150,.9)';
      gg.fillRect(w * .44, 0, w * .12, h); gg.fillRect(0, h * .44, w, h * .12);
      const sh = gg.createLinearGradient(0, 0, 0, h);
      sh.addColorStop(0, 'rgba(255,255,255,.22)'); sh.addColorStop(.5, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(0,0,0,.25)');
      gg.fillStyle = sh; gg.fillRect(0, 0, w, h);
      gg.restore();
      rr(gg, 1, 1, w - 2, h - 2, 9); gg.lineWidth = 2; gg.strokeStyle = 'rgba(255,255,255,.35)'; gg.stroke();
    });
  }
  drawDoor(g, day) {
    const L = this.L, t = this.t, p = this.doorPos(day), st = adventStatus(day), hv = this.hover[day - 1], w = L.dw, h = L.dh;
    const anim = this.anims[day], big = day === ADVENT.length;
    const ap = eob(clamp((t - day * .025) / .4)); // les cases apparaissent une par une
    if (ap <= .01) return;
    const cx = p.x + w / 2, cy = p.y + h / 2, isToday = st === 'today';
    g.save();
    const bob = isToday ? Math.sin(t * 4) * 3 : 0, sc = ap * (1 + .05 * hv + (isToday ? .03 * Math.sin(t * 5) : 0));
    g.translate(cx, cy + bob - hv * 4); g.scale(sc, sc); g.translate(-cx, -cy);
    if (isToday || big) glowRR(g, p.x, p.y, w, h, 10, a => big ? `rgba(255,220,120,${a})` : `rgba(255,236,170,${a})`, .8 + .4 * Math.sin(t * 4), 14);
    if (st === 'open') {
      // l'intérieur de la case, avec la récompense
      rr(g, p.x, p.y, w, h, 10); g.fillStyle = '#120E14'; g.fill();
      const ig = g.createRadialGradient(cx, cy, 0, cx, cy, w * .7);
      ig.addColorStop(0, 'rgba(255,220,140,.3)'); ig.addColorStop(1, 'rgba(255,220,140,0)');
      g.fillStyle = ig; g.fill();
      const pop = anim !== undefined ? eob(clamp((anim - .25) / .5)) : 1;
      g.save(); g.translate(cx, cy - h * .06); g.scale(pop, pop);
      rewardIcon(g, ADVENT[day - 1], 0, 0, w * .62, t);
      g.restore();
      g.font = font(800, w * .16); g.fillStyle = 'rgba(255,255,255,.55)'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(day), cx, p.y + h - w * .13);
      // la porte ouverte (elle pivote sur la gauche)
      const k = anim !== undefined ? eoc(clamp(anim / .7)) : 1, ang = k * 1.9;
      const dw = w * Math.cos(ang);
      if (Math.abs(dw) > 1) {
        g.save();
        g.translate(p.x, p.y);
        g.transform(dw / w, -Math.sin(ang) * .12, 0, 1, 0, 0);
        g.drawImage(this.paper(day), 0, 0, w, h);
        g.fillStyle = `rgba(0,0,0,${.4 * k})`; rr(g, 0, 0, w, h, 10); g.fill();
        g.restore();
      } else if (dw < -1) { // dos de la porte (on la voit de derrière)
        g.save(); g.translate(p.x, p.y); g.transform(dw / w, -Math.sin(ang) * .12, 0, 1, 0, 0);
        rr(g, 0, 0, w, h, 10); g.fillStyle = '#3A2A20'; g.fill(); g.restore();
      }
      if (anim !== undefined && anim < .8) { g.globalCompositeOperation = 'lighter'; radialGlow(g, cx, cy, w * 1.1, a => `rgba(255,236,170,${a})`, .9 * (1 - anim / .8)); g.globalCompositeOperation = 'source-over'; }
    } else {
      g.drawImage(this.paper(day), p.x, p.y, w, h);
      // nœud du ruban
      g.save(); g.translate(cx, p.y + h * .44 + h * .06);
      g.fillStyle = big ? '#E04050' : '#F4D896';
      for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * w * .12, 0, w * .13, w * .07, s * .5, 0, Math.PI * 2); g.fill(); }
      g.beginPath(); g.arc(0, 0, w * .06, 0, Math.PI * 2); g.fill();
      g.restore();
      // le numéro
      g.font = font(800, w * (big ? .42 : .36));
      otext(g, String(day), cx, cy - h * .1, big ? '#FFFFFF' : '#FFFFFF', INKS, w * .06);
      if (big) { g.font = font(800, w * .12); otext(g, 'NOËL', cx, cy + h * .2, '#FFF1CC', INKS, w * .03); }
      if (st === 'locked') {
        rr(g, p.x, p.y, w, h, 10); g.fillStyle = 'rgba(8,9,12,.5)'; g.fill();
        lockIcon(g, cx, p.y + h - w * .17, w * .1);
      } else if (st === 'late') {
        rr(g, p.x, p.y, w, h, 10); g.fillStyle = 'rgba(8,9,12,.28)'; g.fill();
        const conf = this.confirm > 0 && this.confirmDay === day;
        pillTxt(g, conf ? 'SÛR ?' : fmtNum(ADVENT_CATCHUP), cx, p.y + h - w * .15, w * .14, conf ? '#FF9A6A' : '#FFE58A');
      } else if (isToday) {
        pillTxt(g, 'AUJOURD\'HUI', cx, p.y + h - w * .15, w * .12, '#FFF1CC');
      }
    }
    g.restore();
  }
}
/** Petit cadenas */
function lockIcon(g, x, y, s) {
  g.save();
  g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = s * .28;
  g.beginPath(); g.arc(x, y - s * .3, s * .55, Math.PI, 0); g.stroke();
  rr(g, x - s * .85, y - s * .3, s * 1.7, s * 1.3, s * .25); g.fillStyle = 'rgba(255,255,255,.85)'; g.fill();
  g.restore();
}
