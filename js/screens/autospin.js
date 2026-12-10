'use strict';
// Gadget Auto-Spin : on choisit une carte, puis les boosters s'ouvrent tout seuls
// (gratuits d'abord, puis payants) jusqu'à ce qu'elle tombe ou qu'on n'ait plus de MemeCoins.

class AutoSpin {
  constructor() {
    this.t = 0; this.parts = new Particles(); this.L = {};
    // les cartes divines ne tombent jamais des boosters : on ne peut pas les viser
    this.cards = CARDS.filter(c => !isSecret(c)).sort((a, b) => rank(a.r) - rank(b.r));
    this.hover = this.cards.map(() => 0);
    this.scroll = 0;
    this.phase = 'pick';   // 'pick' (choix) -> 'run' (ça tourne) -> 'done' (fini)
    this.goal = null; this.result = null; this.last = []; this.lastT = 0;
    this.back = new Btn('RETOUR', ...BTN.alt, () => this.leave());
    this.stop = new Btn('STOP', [200, 70, 80], [110, 30, 40], () => this.finish('stop'));
    this.again = new Btn('NOUVELLE CIBLE', ...BTN.main, () => { this.phase = 'pick'; this.t = 0; });
  }
  // finish ne fait rien si ça ne tourne pas : on garde une phase qui sait se dessiner pendant le fondu
  leave() { this.finish('stop'); game.go(new Gadgets()); }
  start(card) {
    Object.assign(this, { goal: card, phase: 'run', result: null, acc: AUTOSPIN_DELAY, boosters: 0, spent: 0,
      found: 0, newOnes: 0, last: [], lastT: 0, endT: 0 });
    this.stop.appear = 0;
  }
  /** Ouvre un booster (gratuit si possible). Renvoie false s'il n'y a plus de quoi payer. */
  step() {
    // en mode infini on paie (c'est gratuit) pour garder le stock de boosters gratuits
    const kind = isInfinite() ? 'buy' : freeReady() ? 'free' : canPay(BOOSTER_PRICE) ? 'buy' : null;
    if (!kind) { this.finish('broke'); return false; }
    const res = openBooster(kind);
    if (!res) { this.finish('broke'); return false; }
    flushMsgs(); // ici les cartes sont montrées tout de suite
    this.boosters++;
    if (kind === 'buy') this.spent += BOOSTER_PRICE;
    this.newOnes += res.filter(r => r.isNew).length;
    this.last = res; this.lastT = 0;
    const L = this.L;
    SFX.play('tick');
    const best = Math.max(...res.map(r => rank(r.card.r)));
    if (best >= 3) SFX.play('reveal', 2);
    res.forEach((r, i) => {
      const k = rank(r.card.r);
      if (k >= 2) this.parts.burst(L.rowX[i], L.rowY + L.rh / 2, partCol(r.card.r), 18, 60, 240, 'glow');
      if (k >= 3) { FX.ring(L.rowX[i], L.rowY + L.rh / 2, partCol(r.card.r), L.rh * .8, .5, 6); this.parts.burst(L.rowX[i], L.rowY + L.rh / 2, partCol(r.card.r), 16, 150, 400, 'spark'); }
    });
    this.found = res.filter(r => r.card === this.goal).length;
    if (this.found) { this.finish('found'); return false; }
    return true;
  }
  finish(why) {
    if (this.phase !== 'run') return;
    this.phase = 'done'; this.result = why; this.endT = 0; this.again.appear = 0;
    const L = this.L;
    if (why === 'found') {
      const col = partCol(this.goal.r);
      SFX.play('victory'); SFX.play('reveal', rank(this.goal.r));
      this.parts.burst(L.gx, L.gy, THEME.goldLight, 120, 160, 700, 'star');
      this.parts.burst(L.gx, L.gy, col, 90, 120, 560, 'glow');
      this.parts.burst(L.gx, L.gy - 40, null, 100, 200, 700, 'conf');
      this.parts.burst(L.gx, L.gy, col, 60, 250, 800, 'spark');
      FX.ring(L.gx, L.gy, col, Math.max(W, H) * .7, 1, 18); FX.ring(L.gx, L.gy, WHITE, L.gh * 1.4, .7, 8, .1);
      FX.flash(WHITE, .6, .5); FX.shake(.8); FX.slowmo(.35, .5); BG.pulse(col, .6); BG.mood(col);
      this.fireworks = 2.5;
      game.toast(`${this.goal.name} trouvée en ${fmtNum(this.boosters)} booster${this.boosters > 1 ? 's' : ''} !`, GOLD_L, true);
    } else if (why === 'broke') { SFX.play('defeat'); game.toast('Plus de MemeCoins !', GOLD_TXT, true); }
  }
  lay() {
    const P = H > W * 1.1, L = this.L;
    L.P = P;
    // choix : une grille qui défile
    L.head = P ? 170 : 140; L.foot = 92;
    L.gap = P ? 12 : 16;
    L.cols = P ? 4 : Math.max(3, Math.floor((W - 60 + L.gap) / (130 + L.gap)));
    L.cw = Math.min(140, (W - 40 - (L.cols - 1) * L.gap) / L.cols); L.ch = L.cw * 1.4;
    L.gridW = L.cols * L.cw + (L.cols - 1) * L.gap; L.x0 = (W - L.gridW) / 2;
    const rows = Math.ceil(this.cards.length / L.cols);
    L.maxScroll = Math.max(0, 20 + rows * (L.ch + L.gap) - (H - L.head - L.foot));
    this.scroll = clamp(this.scroll, 0, L.maxScroll);
    // en cours : la cible, les stats et le dernier booster
    if (P) {
      L.gw = 150; L.gh = L.gw * 1.4; L.gx = W / 2; L.gy = 170 + L.gh / 2;
      L.sx = 30; L.sy = L.gy + L.gh / 2 + 24; L.sw = W - 60;
      L.rw = Math.min(150, (W - 80) / 3); L.rh = L.rw * 1.4; L.rowY = L.sy + 120;
      L.rowX = [-1, 0, 1].map(k => W / 2 + k * (L.rw + 20));
    } else {
      L.gh = Math.min(330, H - 260); L.gw = L.gh / 1.4; L.gx = Math.max(L.gw / 2 + 50, W * .25); L.gy = 150 + L.gh / 2;
      L.sx = L.gx + L.gw / 2 + 50; L.sy = 150; L.sw = Math.min(560, W - L.sx - 40);
      L.rw = Math.min(140, (L.sw - 40) / 3); L.rh = L.rw * 1.4; L.rowY = L.sy + 140;
      L.rowX = [0, 1, 2].map(k => L.sx + L.rw / 2 + k * (L.rw + 20));
    }
    const bw = P ? (W - 60) / 2 : 240;
    if (this.phase === 'pick') this.back.set(W / 2 - 120, H - 76, 240, 56);
    else {
      this.back.set(W / 2 - bw - 10, H - 76, bw, 56);
      this.stop.set(W / 2 + 10, H - 76, bw, 56);
      this.again.set(W / 2 + 10, H - 76, bw, 56);
    }
  }
  cardPos(i) {
    const L = this.L;
    return { x: L.x0 + (i % L.cols) * (L.cw + L.gap), y: L.head + 20 + Math.floor(i / L.cols) * (L.ch + L.gap) - this.scroll };
  }
  inGrid(y) { return y > this.L.head && y < H - this.L.foot; }
  update(dt) {
    this.t += dt; this.lay();
    const L = this.L;
    if (this.phase === 'pick') {
      this.cards.forEach((c, i) => {
        const p = this.cardPos(i);
        const over = this.inGrid(ptr.y) && ptr.x >= p.x && ptr.x <= p.x + L.cw && ptr.y >= p.y && ptr.y <= p.y + L.ch;
        if (over && this.hover[i] < .05 && ptr.mouse) SFX.play('hover');
        this.hover[i] = approach(this.hover[i], over ? 1 : 0, 12, dt);
        if (over) game.cursor = true;
      });
    } else if (this.phase === 'run') {
      this.acc += dt;
      while (this.acc >= AUTOSPIN_DELAY && this.phase === 'run') { this.acc -= AUTOSPIN_DELAY; this.step(); }
      this.stop.update(dt);
    } else if (this.phase === 'done') {
      this.endT += dt; this.again.update(dt);
      if (this.fireworks > 0) { // feux d'artifice
        this.fireworks -= dt;
        if (Math.random() < dt * 5) {
          const x = W * (.15 + Math.random() * .7), y = H * (.12 + Math.random() * .4), c = [THEME.goldLight, null, partCol(this.goal.r)][Math.floor(Math.random() * 3)];
          this.parts.burst(x, y, c, 40, 80, 340, 'spark'); this.parts.burst(x, y, c, 20, 40, 200, 'glow');
          SFX.play('boom');
        }
      }
    }
    this.lastT += dt;
    this.back.update(dt);
    this.parts.update(dt);
  }
  click(x, y) {
    if (this.back.click(x, y)) return;
    if (this.phase === 'run') { this.stop.click(x, y); return; }
    if (this.phase === 'done') { this.again.click(x, y); return; }
    if (this.phase !== 'pick' || !this.inGrid(y)) return;
    const L = this.L;
    this.cards.forEach((c, i) => {
      const p = this.cardPos(i);
      if (x >= p.x && x <= p.x + L.cw && y >= p.y && y <= p.y + L.ch) {
        if (!canPay(BOOSTER_PRICE) && !freeReady()) { SFX.play('error'); game.toast('Pas assez de MemeCoins !', GOLD_L, true); return; }
        this.parts.burst(x, y, partCol(c.r), 30, 80, 300, 'glow');
        SFX.play('fight'); FX.ring(x, y, partCol(c.r), 200, .5, 8);
        this.start(c);
      }
    });
  }
  drag(dy) { if (this.phase === 'pick') this.scroll = clamp(this.scroll - dy, 0, this.L.maxScroll); }
  key(k) {
    if (k === 'Escape' || k === 'Backspace') { if (this.phase === 'run') this.finish('stop'); else this.leave(); }
  }
  draw(g) {
    const L = this.L, t = this.t, P = L.P;
    if (!L.cw) this.lay();
    if (this.phase === 'pick') this.drawPick(g); else this.drawRun(g);
    // haut
    g.font = font(800, P ? 44 : 42);
    const tg = g.createLinearGradient(0, 70, 0, 110);
    tg.addColorStop(0, '#FFFFFF'); tg.addColorStop(1, '#E8C27A');
    otext(g, 'AUTO-SPIN', 24, P ? 100 : 76, tg, INKS, 7, 'left');
    g.font = font(600, 16); g.fillStyle = 'rgba(255,255,255,.75)'; g.textAlign = 'left'; g.textBaseline = 'middle';
    const sub = this.phase === 'pick' ? 'Choisis la carte à chasser. Les boosters gratuits passent en premier.'
      : this.phase === 'run' ? 'Ça tourne… touche STOP pour arrêter.'
      : this.result === 'found' ? 'Cible trouvée !' : this.result === 'broke' ? 'Plus assez de MemeCoins pour continuer.' : 'Arrêté.';
    fitFont(g, sub, 600, 16, W - 52);
    g.fillText(sub, 26, P ? 138 : 112);
    coinChip(g, W - 16, 16, true);
    // bas
    const fg = g.createLinearGradient(0, H - L.foot - 20, 0, H);
    fg.addColorStop(0, 'rgba(15,17,20,0)'); fg.addColorStop(.4, 'rgba(15,17,20,.85)'); fg.addColorStop(1, 'rgba(15,17,20,.95)');
    g.fillStyle = fg; g.fillRect(0, H - L.foot - 20, W, L.foot + 20);
    this.back.draw(g, t);
    if (this.phase === 'run') this.stop.draw(g, t);
    else if (this.phase === 'done') this.again.draw(g, t);
    this.parts.draw(g);
  }
  drawPick(g) {
    const L = this.L;
    g.save();
    g.beginPath(); g.rect(0, L.head - 4, W, H - L.head - L.foot + 8); g.clip();
    this.cards.forEach((c, i) => {
      const p = this.cardPos(i);
      if (p.y > H || p.y + L.ch < L.head - 30) return;
      const ap = eob(clamp((this.t - i * .04) / .4));
      if (ap <= .01) return;
      const h = this.hover[i], cx = p.x + L.cw / 2, cy = p.y + L.ch / 2 - 8 * h, tilt = tiltTo(cx, cy, L.cw, L.ch, h);
      g.save();
      g.translate(cx, cy); g.scale(ap * (1 + .07 * h), ap * (1 + .07 * h));
      if (tilt) tilt3d(g, tilt.x, tilt.y);
      drawFront(g, c, -L.cw / 2, -L.ch / 2, L.cw, L.ch, this.t, tilt);
      if (count(c.id)) countBadge(g, count(c.id), c.r, -L.cw / 2, -L.ch / 2, L.cw);
      g.restore();
    });
    g.restore();
  }
  drawRun(g) {
    const L = this.L, t = this.t, c = this.goal, k = rank(c.r);
    const win = this.result === 'found', f = win ? eoc(clamp(this.endT / .6)) : 0;
    // la cible
    const cf = a => glowStyle(c.r, t, a);
    radialGlow(g, L.gx, L.gy, L.gh * (.7 + .3 * f), cf, .25 + .25 * f);
    if (win || k >= 3) rays(g, L.gx, L.gy, L.gh * (.9 + .3 * f), t * .4, cf, .15 + .2 * f, 18);
    g.save();
    g.translate(L.gx, L.gy + Math.sin(t * 2) * 4); const sc = 1 + .08 * f * (1 + .3 * Math.sin(t * 4)); g.scale(sc, sc);
    drawFront(g, c, -L.gw / 2, -L.gh / 2, L.gw, L.gh, t);
    if (!win) { // pas encore trouvée : carte assombrie + cible
      rr(g, -L.gw / 2, -L.gh / 2, L.gw, L.gh, 22 * L.gw / 240); g.fillStyle = 'rgba(10,12,16,.45)'; g.fill();
    }
    g.restore();
    if (!win && this.phase === 'run') crosshair(g, L.gx, L.gy, L.gw * .32, .55 + .25 * Math.sin(t * 6), t);
    g.font = font(800, 14); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = win ? GOLD_L : 'rgba(255,255,255,.6)';
    g.fillText(win ? 'TROUVÉE !' : 'CIBLE', L.gx, L.gy - L.gh / 2 - 14);
    // stats
    const chance = boosterChance(c) * 100;
    const rows = [
      ['Boosters ouverts', fmtNum(this.boosters)],
      ['MemeCoins dépensés', fmtNum(this.spent)],
      ['Nouvelles cartes', fmtNum(this.newOnes)],
      ['Chance par booster', (chance < 1 ? chance.toFixed(2) : chance.toFixed(1)).replace('.', ',') + ' %'],
    ];
    const cw = L.sw / 2;
    rows.forEach(([lab, v], i) => {
      const x = L.sx + (i % 2) * cw, y = L.sy + Math.floor(i / 2) * 50;
      g.font = font(600, 14); g.fillStyle = 'rgba(255,255,255,.55)'; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText(lab, x, y + 10);
      g.font = font(800, 24); g.fillStyle = i === 1 ? '#FFE58A' : '#fff';
      g.fillText(v, x, y + 34);
    });
    // dernier booster
    this.last.forEach((r, i) => {
      const ap = eob(clamp(this.lastT / .18)), x = L.rowX[i], y = L.rowY + L.rh / 2;
      const hit = r.card === c, flip = Math.abs(Math.cos((1 - eoc(clamp((this.lastT - i * .03) / .2))) * Math.PI));
      if (hit) radialGlow(g, x, y, L.rh * .8, a => glowStyle(r.card.r, t, a), .5);
      if (rank(r.card.r) >= 3) rays(g, x, y, L.rh * .8, t * .6, a => glowStyle(r.card.r, t, a), .2, 12);
      g.save();
      g.translate(x, y); g.scale(ap * Math.max(.03, flip), ap);
      drawFront(g, r.card, -L.rw / 2, -L.rh / 2, L.rw, L.rh, t);
      if (r.isNew) badge(g, 'NOUVEAU', THEME.gold, THEME.steel, -L.rw / 2, -L.rh / 2, L.rw, t);
      g.restore();
    });
  }
}
