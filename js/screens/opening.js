'use strict';
// Écran d'ouverture du booster : tremblement, déchirure, cartes qui se retournent.

const TEAR = 1.9, DEAL = 2.0, STAGGER = .16, DEAL_DUR = .6, FLIP = .6;

class Opening {
  /** res = les cartes à révéler. fromCode = carte obtenue avec un code : pas de fusil ni de bouton TOUT RÉVÉLER */
  constructor(res, { fromCode = false } = {}) {
    this.fromCode = fromCode;
    this.t = 0; this.parts = new Particles(); this.popups = [];
    this.slots = res.map(d => ({ d, flip: -1, done: false, hover: 0, aim: 0, spk: 0, sold: false, soldT: 0, x: 0, y: 0 }));
    this.gun = hasGadget('reroll') && !fromCode; // fusil à re-tirage (jamais sur une carte de code)
    this.best = res.reduce((b, d) => rank(d.card.r) > rank(b) ? d.card.r : b, 'COMMUN');
    this.torn = false; this.flash = 0; this.shake = 0; this.leak = 0; this.L = {};
    this.reveal = new Btn('TOUT RÉVÉLER', ...BTN.alt, () => this.revealAll());
    this.cont = new Btn('CONTINUER', ...BTN.main, () => game.go(new Home()));
    this.coll = new Btn('COLLECTION', ...BTN.alt, () => game.go(new Collection()));
    this.sell = new Btn('VENDRE LES DOUBLONS', ...BTN.sell, () => this.sellDups());
    for (const b of [this.reveal, this.cont, this.coll, this.sell]) b.visible = false;
    this.lay();
  }
  lay() {
    const P = H > W * 1.1, L = this.L, n = this.slots.length;
    L.P = P;
    if (P) {
      const top = 80, bottom = 170, avail = H - top - bottom;
      L.ch = Math.min(322, (avail - (n - 1) * 16) / n); L.cw = L.ch / 1.4;
      const total = n * L.ch + (n - 1) * 16, y0 = top + (avail - total) / 2 + L.ch / 2;
      this.slots.forEach((s, i) => { s.x = W / 2; s.y = y0 + i * (L.ch + 16); });
      const bw = Math.min(460, W - 60);
      this.reveal.set(W / 2 - 130, H - 100, 260, 56);
      this.sell.set(W / 2 - bw / 2, H - 158, bw, 54);
      this.cont.set(W / 2 - bw / 2, H - 92, bw / 2 - 8, 56);
      this.coll.set(W / 2 + 8, H - 92, bw / 2 - 8, 56);
    } else {
      L.cw = Math.min(230, (W - 100) / n - 40, (H - 260) / 1.4); L.ch = L.cw * 1.4;
      this.slots.forEach((s, i) => { s.x = W / 2 + (i - (n - 1) / 2) * (L.cw + 60); s.y = H / 2 + 5; });
      this.reveal.set(W / 2 - 110, H - 82, 220, 54);
      const hasSell = this.sell.visible;
      const bw = 210, sw = 300, gap = 18, total = 2 * bw + gap + (hasSell ? sw + gap : 0);
      let x = W / 2 - total / 2;
      if (hasSell) { this.sell.set(x, H - 82, sw, 54); x += sw + gap; }
      this.cont.set(x, H - 82, bw, 54); x += bw + gap;
      this.coll.set(x, H - 82, bw, 54);
    }
    L.packH = Math.min(380, H * .48); L.packW = L.packH * .7;
  }
  dealEnd(i) { return DEAL + i * STAGGER + DEAL_DUR; }
  landed(i) { return this.t >= this.dealEnd(i); }
  shown(s) { return s.flip >= 0 && this.t >= s.flip + FLIP / 2; }
  allDone() {
    let last = 0;
    for (const s of this.slots) { if (!s.done) return false; last = Math.max(last, s.flip + FLIP); }
    return this.t > last + .5;
  }
  sellableDups() { return this.slots.filter(s => !s.d.isNew && !s.sold && canSell(s.d.card) && count(s.d.card.id) > 1); }
  has(s, x, y) { return Math.abs(x - s.x) < this.L.cw / 2 && Math.abs(y - s.y) < this.L.ch / 2; }
  /** Carte retournée (animation finie), pas vendue, et il reste une cartouche */
  canShoot(s) { return this.gun && state.ammo > 0 && !isSecret(s.d.card) && s.done && !s.sold && this.t >= s.flip + FLIP; }
  shoot(s) {
    const res = rerollCard(s.d.card);
    if (!res) return;
    const old = s.d.card;
    this.parts.burst(s.x, s.y, [255, 75, 75], 60, 160, 620, 'glow');
    this.parts.burst(s.x, s.y, WHITE, 30, 120, 480, 'star');
    this.parts.burst(s.x, s.y, partCol(old.r), 50, 100, 420, 'conf');
    this.shake = Math.max(this.shake, .9); this.flash = Math.max(this.flash, .35);
    // la carte se retourne à nouveau et révèle la nouvelle
    Object.assign(s, { d: res, flip: this.t, done: false, spk: 0, aim: 0 });
    game.toast(`PAN ! ${old.name} re-tirée (${state.ammo} cartouche${state.ammo > 1 ? 's' : ''})`, '#FF8A8A');
  }

  update(dt) {
    this.t += dt; this.lay();
    const t = this.t;
    if (!this.torn && t >= TEAR) this.tear();
    if (!this.torn) this.emitLeaks(dt);
    let anyHidden = false;
    this.slots.forEach((s, i) => {
      const over = this.landed(i) && s.flip < 0 && this.has(s, ptr.x, ptr.y);
      s.hover = approach(s.hover, over ? 1 : 0, 12, dt);
      const aim = this.canShoot(s) && this.has(s, ptr.x, ptr.y);
      s.aim = approach(s.aim, aim ? 1 : 0, 12, dt);
      if (over || aim) game.cursor = true;
      if (s.flip < 0) anyHidden = true;
      if (s.flip >= 0 && !s.done && t >= s.flip + FLIP / 2) this.revealFx(s);
      if (s.sold) s.soldT += dt;
      const k = rank(s.d.card.r);
      if (s.done && k >= 3 && !s.sold) {
        s.spk += dt;
        const iv = [0, 0, 0, .09, .05, .03][k];
        while (s.spk > iv) {
          s.spk -= iv;
          this.parts.emit(s.x + (Math.random() - .5) * this.L.cw * 1.1, s.y + (Math.random() - .5) * this.L.ch * 1.1,
            0, -40 - Math.random() * 40, partCol(s.d.card.r), 'star');
        }
      }
    });
    const done = this.allDone();
    this.reveal.show(!this.fromCode && this.landed(this.slots.length - 1) && anyHidden);
    this.cont.show(done); this.coll.show(done);
    const dups = this.sellableDups();
    this.sell.show(done && dups.length > 0);
    if (this.sell.visible) { this.sell.text = 'VENDRE LES DOUBLONS'; this.sell.price = dups.reduce((v, s) => v + RAR[s.d.card.r].sell, 0); }
    for (const b of [this.reveal, this.cont, this.coll, this.sell]) b.update(dt);
    this.parts.update(dt);
    this.flash = Math.max(0, this.flash - dt * 2.2);
    this.shake *= Math.exp(-dt * 5);
    this.popups = this.popups.filter(p => t - p.start < 1.9);
  }
  emitLeaks(dt) {
    const k = clamp((this.t - .4) / (TEAR - .4));
    if (k <= 0) return;
    this.leak += dt;
    const iv = .1 - .08 * k, col = partCol(this.best);
    while (this.leak > iv) {
      this.leak -= iv;
      const a = Math.random() * Math.PI * 2, sp = 120 + Math.random() * 220 * k;
      this.parts.emit(W / 2 + Math.cos(a) * this.L.packW * .55, H / 2 + Math.sin(a) * this.L.packH * .5,
        Math.cos(a) * sp, Math.sin(a) * sp, col, 'glow');
    }
  }
  tear() {
    this.torn = true; this.flash = 1; this.shake = 1;
    const col = partCol(this.best);
    this.parts.burst(W / 2, H / 2, col, 110, 150, 750, 'glow');
    this.parts.burst(W / 2, H / 2, WHITE, 45, 100, 520, 'star');
  }
  revealFx(s) {
    s.done = true;
    const r = s.d.card.r, k = rank(r), col = partCol(r);
    this.parts.burst(s.x, s.y, col, [25, 45, 80, 130, 190, 260][k], 120, 380 + k * 90, 'glow');
    if (k >= 1) this.parts.burst(s.x, s.y, WHITE, 10 + k * 10, 80, 320, 'star');
    if (k >= 2) this.parts.burst(s.x, s.y - 40, null, 30 + k * 25, 200, 620, 'conf');
    if (k >= 5) this.parts.burst(s.x, s.y, GOLD, 80, 160, 700, 'star');
    this.shake = Math.max(this.shake, [.05, .15, .35, .7, 1, 1.3][k]);
    if (k >= 3) this.flash = Math.max(this.flash, [0, 0, 0, .5, .85, 1][k]);
    const txt = ['Commun', 'RARE !', 'ÉPIQUE !!', 'LÉGENDAIRE !!!', 'MYTHIQUE !!!!', 'DIVIN !!!!!'][k];
    const py = this.L.P ? s.y : s.y - this.L.ch / 2 - 26;
    this.popups.push({ txt, x: s.x, y: py, r, start: this.t, size: 22 + k * 7 });
  }
  revealAll() {
    let k = 0;
    this.slots.forEach((s, i) => { if (s.flip < 0 && this.landed(i)) s.flip = this.t + (k++) * .3; });
  }
  sellDups() {
    let total = 0;
    for (const s of this.sellableDups()) {
      const v = sellCopies(s.d.card, 1);
      if (v) { s.sold = true; s.soldT = 0; total += v; game.flyCoins(s.x, s.y, v); this.parts.burst(s.x, s.y, GOLD, 30, 80, 300, 'star'); }
    }
    if (total) game.toast('+' + fmtNum(total) + ' MemeCoins', '#FFE58A');
  }
  click(x, y) {
    if (!this.torn) { this.t = TEAR; return; }
    for (const b of [this.reveal, this.sell, this.cont, this.coll]) if (b.click(x, y)) return;
    for (const [i, s] of this.slots.entries()) {
      if (!this.has(s, x, y)) continue;
      if (this.landed(i) && s.flip < 0) s.flip = this.t;
      else if (this.canShoot(s)) this.shoot(s);
      else if (this.gun && s.done && !s.sold && state.ammo <= 0) game.toast(`Plus de cartouches ! Recharge dans ${reloadLeft()} booster${reloadLeft() > 1 ? 's' : ''}`, STEEL_L);
      return;
    }
  }
  key(k) {
    if (k === ' ' || k === 'Enter') {
      if (!this.torn) { this.t = TEAR; return; }
      if (this.allDone()) { game.go(new Home()); return; }
      const i = this.slots.findIndex((s, j) => this.landed(j) && s.flip < 0);
      if (i >= 0) this.slots[i].flip = this.t;
    } else if (k === 'Escape' && this.allDone()) game.go(new Home());
  }

  draw(g0) {
    const g = g0, t = this.t, L = this.L;
    g.save();
    if (this.shake > .01) g.translate((Math.random() - .5) * this.shake * 26, (Math.random() - .5) * this.shake * 26);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-60, -60, W + 120, H + 120);
    if (!this.torn) this.drawIntro(g); else this.drawTorn(g);
    for (const s of this.slots) this.drawBehind(g, s);
    this.slots.forEach((s, i) => this.drawSlot(g, s, i));
    for (const s of this.slots) if (s.aim > .01) crosshair(g, s.x, s.y, L.cw * .3, s.aim, t);
    this.parts.draw(g);
    for (const p of this.popups) this.drawPopup(g, p);
    let head = null;
    if (!this.torn) head = 'Ça tremble...';
    else if (this.reveal.visible || (this.fromCode && this.slots.some(s => s.flip < 0) && this.landed(0)))
      head = L.P ? 'Touche une carte pour la retourner' : 'Clique sur une carte pour la retourner';
    else if (this.allDone()) head = this.gun && state.ammo > 0 && this.slots.some(s => this.canShoot(s))
      ? (L.P ? 'Touche une carte pour la re-tirer !' : 'Tire sur une carte pour la re-tirer !') : 'Booster terminé !';
    if (head) {
      const a = .65 + .35 * Math.sin(t * 4);
      g.font = font(800, 26);
      otext(g, head, W / 2, 42, `rgba(255,255,255,${a})`, `rgba(14,16,20,${a})`, 5);
    }
    for (const b of [this.reveal, this.sell, this.cont, this.coll]) b.draw(g, t);
    g.restore();
    coinChip(g0, W - 16, H > W * 1.1 ? 66 : 16, true);
    if (this.gun && this.torn) ammoChip(g0, 16, H > W * 1.1 ? 66 : 16);
    if (this.flash > 0) { g0.fillStyle = `rgba(255,255,255,${this.flash * .85})`; g0.fillRect(0, 0, W, H); }
  }
  drawIntro(g) {
    const t = this.t, L = this.L;
    const appear = eob(clamp(t / .5)), tr = eic(clamp((t - .5) / (TEAR - .5)));
    const jx = (Math.random() - .5) * tr * 20, jy = (Math.random() - .5) * tr * 12, rot = (Math.random() - .5) * tr * .14;
    const sc = (.45 + .55 * appear) * (1 + .08 * tr);
    const cf = a => glowStyle(this.best, t * 2, a);
    radialGlow(g, W / 2, H / 2, L.packH * .6 + L.packH * .7 * tr, cf, .2 + .6 * tr);
    rays(g, W / 2, H / 2, L.packH * 1.6 * tr, t * 1.5, cf, .5 * tr, 12);
    g.save();
    g.translate(W / 2 + jx, H / 2 + jy); g.rotate(rot); g.scale(sc, sc);
    drawPack(g, 0, 0, L.packW, L.packH, t, true);
    const s = L.packW / 210;
    rr(g, -L.packW / 2 - 4, -24 * s, L.packW + 8, (4 + 6 * tr) * s, 6);
    g.fillStyle = `rgba(255,255,255,${tr * .9})`; g.fill();
    radialGlow(g, 0, -22 * s, (60 + 80 * tr) * s, cf, tr * .8);
    g.restore();
  }
  drawTorn(g) {
    const tt = this.t - TEAR, L = this.L;
    if (tt > 1) return;
    const a = 1 - clamp(tt), mv = eoc(clamp(tt)), s = L.packW / 210;
    for (const top of [true, false]) {
      g.save();
      g.globalAlpha = a;
      g.translate(W / 2 + (top ? -90 : 90) * mv, H / 2 + (top ? -460 : 460) * mv);
      g.rotate((top ? -.9 : .7) * mv); g.scale(1.08, 1.08);
      tearClip(g, L.packW, L.packH, -22 * s, top); g.clip();
      drawPack(g, 0, 0, L.packW, L.packH, this.t, true);
      g.restore();
    }
  }
  drawBehind(g, s) {
    const k = rank(s.d.card.r);
    if (!this.shown(s) || k < 2 || s.sold) return;
    const ap = eoc(clamp((this.t - s.flip - FLIP / 2) / .6)), L = this.L;
    const cf = a => glowStyle(s.d.card.r, this.t, a);
    radialGlow(g, s.x, s.y, L.ch * .8 * ap, cf, .5);
    if (k >= 3) {
      rays(g, s.x, s.y, L.ch * .95 * ap, this.t * .5, cf, .3, 16);
      rays(g, s.x, s.y, L.ch * .75 * ap, -this.t * .7, a => `rgba(255,255,255,${a})`, .1, 10);
    }
  }
  drawSlot(g, s, i) {
    const t = this.t, L = this.L, start = DEAL + i * STAGGER;
    if (t < start) return;
    const p = clamp((t - start) / DEAL_DUR), mv = eoc(p);
    let x = lerp(W / 2, s.x, mv), y = lerp(H / 2, s.y, mv) - Math.sin(p * Math.PI) * 90;
    const dir = i - (this.slots.length - 1) / 2 || 1;
    const rot = (1 - mv) * Math.PI * 2 * Math.sign(dir);
    let sc = lerp(.25, 1, eob(p));
    y -= s.hover * 16; sc *= 1 + .05 * s.hover;
    const fp = s.flip < 0 ? 0 : clamp((t - s.flip) / FLIP), fe = eio(fp);
    const squash = Math.max(.02, Math.abs(Math.cos(fe * Math.PI)));
    const front = fe >= .5;
    sc *= 1 + Math.sin(fe * Math.PI) * .18;
    if (front && fp >= 1) y += Math.sin(t * 2 + i) * 4;
    const k = rank(s.d.card.r);
    const tease = this.landed(i) ? [0, .25, .45, .75, 1, 1.2][k] : 0;
    if (!front && tease >= .75) { x += (Math.random() - .5) * 3 * tease; y += (Math.random() - .5) * 3 * tease; }
    if (s.sold) { const sp = eoc(clamp(s.soldT / .5)); sc *= 1 - .12 * sp; }
    g.save();
    g.translate(x, y); g.rotate(rot); g.scale(sc * squash, sc);
    const l = -L.cw / 2, tp = -L.ch / 2;
    if (front) {
      drawFront(g, s.d.card, l, tp, L.cw, L.ch, t);
      if (s.sold) {
        rr(g, l, tp, L.cw, L.ch, 22 * L.cw / 240); g.fillStyle = 'rgba(10,5,25,.7)'; g.fill();
        g.save(); g.rotate(-.25);
        g.font = font(800, 40 * L.cw / 240);
        otext(g, 'VENDUE', 0, 0, GOLD_L, INKS, 7 * L.cw / 240);
        g.restore();
      } else if (s.d.isNew) badge(g, 'NOUVEAU', THEME.gold, THEME.steel, l, tp, L.cw, t);
      else badge(g, 'DOUBLON', THEME.steelLight, THEME.steel, l, tp, L.cw, t);
    } else {
      const st = tease * (.6 + .4 * Math.sin(t * 4 + i));
      drawBack(g, l, tp, L.cw, L.ch, t, s.d.card.r, st);
    }
    const edge = 1 - Math.abs(fe - .5) * 2;
    if (fp > 0 && fp < 1 && edge > 0) {
      rr(g, l, tp, L.cw, L.ch, 22 * L.cw / 240); g.fillStyle = `rgba(255,255,255,${edge * .7})`; g.fill();
    }
    g.restore();
  }
  drawPopup(g, p) {
    const age = this.t - p.start;
    if (age < 0) return;
    const pop = eob(clamp(age / .35)), a = 1 - clamp((age - 1.3) / .6);
    g.save();
    g.globalAlpha = a;
    g.translate(p.x, p.y - age * 18); g.scale(pop, pop);
    g.rotate(Math.sin(age * 8) * .04 * rank(p.r));
    g.font = font(800, p.size);
    otext(g, p.txt, 0, 0, borderPaint(g, p.r, -140, -p.size, 280, p.size, this.t), INKS, p.size * .28);
    g.restore();
  }
}
