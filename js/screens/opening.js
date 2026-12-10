'use strict';
// Écran d'ouverture du booster : le paquet tremble et se fissure, explose, les cartes volent puis se retournent.
// Plus une carte est rare, plus sa révélation est folle (son, onde de choc, ralenti, colonne de lumière, bannière).

const TEAR = 1.9, DEAL = 2.0, STAGGER = .16, DEAL_DUR = .6, FLIP = .6;
const RAR_TXT = ['Commun', 'RARE !', 'ÉPIQUE !!', 'LÉGENDAIRE !!!', 'MYTHIQUE !!!!', 'DIVIN !!!!!'];

class Opening {
  /**
   * res = les cartes à révéler. fromCode = carte obtenue avec un code : pas de fusil ni de bouton TOUT RÉVÉLER.
   * pack = type de booster spécial (SPECIAL_PACKS) pour le dessiner, back = écran où revenir (accueil par défaut).
   */
  constructor(res, { fromCode = false, pack = null, back = null } = {}) {
    this.fromCode = fromCode; this.pack = pack;
    this.backTo = back || (() => new Home());
    this.t = 0; this.parts = new Particles(); this.popups = []; this.pillars = []; this.banner = null;
    this.slots = res.map(d => ({ d, flip: -1, done: false, hover: 0, look: 0, aim: 0, spk: 0, sold: false, soldT: 0, x: 0, y: 0 }));
    this.gun = hasGadget('reroll') && !fromCode; // fusil à re-tirage (jamais sur une carte de code)
    this.best = res.reduce((b, d) => rank(d.card.r) > rank(b) ? d.card.r : b, 'COMMUN');
    this.torn = false; this.leak = 0; this.started = false; this.L = {};
    this.reveal = new Btn('TOUT RÉVÉLER', ...BTN.alt, () => this.revealAll());
    this.cont = new Btn('CONTINUER', ...BTN.main, () => game.go(this.backTo()));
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
    const old = s.d.card, L = this.L;
    SFX.play('shot');
    this.parts.burst(s.x, s.y, [255, 120, 60], 40, 160, 620, 'spark');
    this.parts.burst(s.x, s.y, partCol(old.r), 34, 120, 520, 'shard');
    this.parts.burst(s.x, s.y, null, 12, 30, 140, 'smoke');
    this.parts.burst(s.x, s.y, WHITE, 24, 120, 480, 'star');
    FX.ring(s.x, s.y, [255, 90, 60], L.ch * .9, .45, 12);
    FX.shake(.75); FX.flash([255, 140, 90], .35, .3); FX.punch(1);
    // la carte se retourne à nouveau et révèle la nouvelle
    Object.assign(s, { d: res, flip: this.t, done: false, spk: 0, aim: 0, flipSfx: false });
    game.toast(`PAN ! ${old.name} re-tirée (${state.ammo} cartouche${state.ammo > 1 ? 's' : ''})`, '#FF8A8A', true);
  }

  update(dt) {
    if (!this.started) { this.started = true; this.charge = SFX.play('charge', TEAR); Sound.duck(.3, TEAR + .5); }
    this.t += dt; this.lay();
    const t = this.t, L = this.L;
    if (!this.torn && t >= TEAR) this.tear();
    if (!this.torn) this.emitCharge(dt);
    let anyHidden = false;
    this.slots.forEach((s, i) => {
      const k = rank(s.d.card.r);
      // sons de la distribution : la carte part, puis atterrit
      if (!s.dealSfx && t >= DEAL + i * STAGGER) { s.dealSfx = true; SFX.play('deal'); }
      if (!s.landSfx && this.landed(i)) {
        s.landSfx = true; SFX.play('land');
        FX.ring(s.x, s.y + L.ch * .45, [255, 240, 210], L.cw * .7, .35, 4);
        if (k >= 3) SFX.play('tease'); // ça sent la grosse carte...
      }
      const over = this.landed(i) && s.flip < 0 && this.has(s, ptr.x, ptr.y);
      if (over && s.hover < .05 && ptr.mouse) SFX.play('hover');
      s.hover = approach(s.hover, over ? 1 : 0, 12, dt);
      s.look = approach(s.look, s.done && this.has(s, ptr.x, ptr.y) ? 1 : 0, 8, dt);
      const aim = this.canShoot(s) && this.has(s, ptr.x, ptr.y);
      s.aim = approach(s.aim, aim ? 1 : 0, 12, dt);
      if (over || aim) game.cursor = true;
      if (s.flip < 0) anyHidden = true;
      if (s.flip >= 0 && !s.flipSfx && t >= s.flip) { s.flipSfx = true; SFX.play('flip'); }
      if (s.flip >= 0 && !s.done && t >= s.flip + FLIP / 2) this.revealFx(s);
      if (s.sold) {
        s.soldT += dt;
        if (!s.stamped && s.soldT > .12) { s.stamped = true; SFX.play('stamp'); FX.shake(.18); }
      }
      // la carte (pas encore retournée) d'une grosse rareté crépite d'étincelles
      if (this.landed(i) && s.flip < 0 && k >= 3 && Math.random() < dt * [0, 0, 0, 6, 12, 18][k]) {
        const a = Math.random() * Math.PI * 2;
        this.parts.emit(s.x + Math.cos(a) * L.cw * .5, s.y + Math.sin(a) * L.ch * .5, Math.cos(a) * 60, Math.sin(a) * 60, partCol(s.d.card.r), 'spark');
      }
      if (s.done && k >= 3 && !s.sold) {
        s.spk += dt;
        const iv = [0, 0, 0, .09, .05, .03][k];
        while (s.spk > iv) {
          s.spk -= iv;
          this.parts.emit(s.x + (Math.random() - .5) * L.cw * 1.1, s.y + (Math.random() - .5) * L.ch * 1.1,
            0, -40 - Math.random() * 40, partCol(s.d.card.r), Math.random() < .5 ? 'star' : 'ember');
        }
      }
    });
    const done = this.allDone();
    this.reveal.show(!this.fromCode && this.landed(this.slots.length - 1) && anyHidden);
    this.cont.show(done); this.coll.show(done);
    const dups = this.sellableDups();
    this.sell.show(done && dups.length > 0);
    if (this.sell.visible) { this.sell.text = 'VENDRE LES DOUBLONS'; this.sell.price = dups.reduce((v, s) => v + sellValue(s.d.card), 0); }
    for (const b of [this.reveal, this.cont, this.coll, this.sell]) b.update(dt);
    this.parts.update(dt);
    this.popups = this.popups.filter(p => t - p.start < 1.9);
    this.pillars = this.pillars.filter(p => t - p.t0 < 1.8);
    if (this.banner && t - this.banner.t0 > 1.5) this.banner = null;
  }
  /** Le paquet se charge d'énergie : des étincelles de la couleur de la meilleure carte sont aspirées dedans */
  emitCharge(dt) {
    const k = clamp((this.t - .3) / (TEAR - .3));
    if (k <= 0) return;
    this.leak += dt;
    const iv = .06 - .045 * k, col = partCol(this.best), L = this.L;
    while (this.leak > iv) {
      this.leak -= iv;
      const a = Math.random() * Math.PI * 2, d = L.packH * (.7 + Math.random() * .5);
      const x = W / 2 + Math.cos(a) * d, y = H / 2 + Math.sin(a) * d;
      this.parts.emit(x, y, -Math.cos(a) * d * 2.4, -Math.sin(a) * d * 2.4, col, 'glow');
      if (Math.random() < k * .6) this.parts.emit(W / 2 + (Math.random() - .5) * L.packW, H / 2 - L.packH * .07, (Math.random() - .5) * 300, -100 - Math.random() * 300, col, 'spark');
    }
  }
  tear() {
    this.torn = true;
    if (this.charge) this.charge.stop();
    SFX.play('rip'); SFX.play('boom');
    const col = partCol(this.best), L = this.L, k = rank(this.best);
    this.parts.burst(W / 2, H / 2, col, 110, 150, 750, 'glow');
    this.parts.burst(W / 2, H / 2, WHITE, 45, 100, 520, 'star');
    this.parts.burst(W / 2, H / 2 - L.packH * .07, col, 60, 200, 900, 'spark');
    this.parts.burst(W / 2, H / 2 - L.packH * .07, THEME.gold, 26, 160, 520, 'shard');
    FX.ring(W / 2, H / 2, col, Math.max(W, H) * .6, .8, 18);
    FX.ring(W / 2, H / 2, WHITE, Math.max(W, H) * .4, .55, 8, .08);
    FX.shake(.9); FX.flash(WHITE, .9, .5); FX.punch(1);
    FX.slowmo(.35, .22);
    BG.pulse(col, .35 + k * .08);
  }
  revealFx(s) {
    s.done = true;
    if (this.slots.every(o => o.done)) flushMsgs();
    const r = s.d.card.r, k = rank(r), col = partCol(r), L = this.L;
    SFX.play('reveal', k);
    this.parts.burst(s.x, s.y, col, [25, 45, 80, 130, 190, 260][k], 120, 380 + k * 90, 'glow');
    if (k >= 1) this.parts.burst(s.x, s.y, WHITE, 10 + k * 10, 80, 320, 'star');
    if (k >= 1) this.parts.burst(s.x, s.y, col, 10 + k * 14, 200, 500 + k * 120, 'spark');
    if (k >= 2) this.parts.burst(s.x, s.y - 40, null, 30 + k * 25, 200, 620, 'conf');
    if (k >= 5) this.parts.burst(s.x, s.y, GOLD, 80, 160, 700, 'star');
    FX.shake([.05, .12, .3, .65, .95, 1.2][k]);
    FX.punch(k * .25);
    if (k >= 2) FX.ring(s.x, s.y, col, L.ch * (.9 + k * .15), .7, 8 + k * 2);
    if (k >= 3) {
      FX.ring(s.x, s.y, WHITE, L.ch * 1.6, .9, 6, .1);
      FX.flash(col || WHITE, [0, 0, 0, .3, .5, .65][k], .45);
      BG.pulse(col, .45 + (k - 3) * .2);
      BG.mood(col || [255, 59, 107]);
      this.pillars.push({ x: s.x, y: s.y, r, t0: this.t });
      if (!this.banner || rank(this.banner.r) <= k) this.banner = { r, t0: this.t, name: s.d.card.name };
    }
    if (k >= 4) { FX.slowmo(.3, .75); Sound.duck(.15, 2.6); FX.ring(s.x, s.y, col, Math.max(W, H), 1.2, 22, .2); }
    const py = this.L.P ? s.y : s.y - this.L.ch / 2 - 26;
    this.popups.push({ txt: RAR_TXT[k], x: s.x, y: py, r, start: this.t, size: 22 + k * 7 });
  }
  revealAll() {
    let k = 0;
    this.slots.forEach((s, i) => { if (s.flip < 0 && this.landed(i)) s.flip = this.t + (k++) * .3; });
  }
  sellDups() {
    let total = 0;
    for (const s of this.sellableDups()) {
      const v = sellCopies(s.d.card, 1);
      if (v) {
        s.sold = true; s.soldT = 0; total += v;
        game.flyCoins(s.x, s.y, v);
        this.parts.burst(s.x, s.y, GOLD, 30, 80, 300, 'star');
        this.parts.burst(s.x, s.y, null, 14, 100, 340, 'coin');
      }
    }
    if (total) game.toast('+' + fmtNum(total) + ' MemeCoins', '#FFE58A', true);
  }
  click(x, y) {
    if (!this.torn) { this.t = TEAR; return; }
    for (const b of [this.reveal, this.sell, this.cont, this.coll]) if (b.click(x, y)) return;
    for (const [i, s] of this.slots.entries()) {
      if (!this.has(s, x, y)) continue;
      if (this.landed(i) && s.flip < 0) s.flip = this.t;
      else if (this.canShoot(s)) this.shoot(s);
      else if (this.gun && s.done && !s.sold && state.ammo <= 0) {
        SFX.play('error');
        game.toast(`Plus de cartouches ! Recharge dans ${reloadLeft()} booster${reloadLeft() > 1 ? 's' : ''}`, STEEL_L, true);
      }
      return;
    }
  }
  key(k) {
    if (k === ' ' || k === 'Enter') {
      if (!this.torn) { this.t = TEAR; return; }
      if (this.allDone()) { game.go(this.backTo()); return; }
      const i = this.slots.findIndex((s, j) => this.landed(j) && s.flip < 0);
      if (i >= 0) this.slots[i].flip = this.t;
    } else if (k === 'Escape' && this.allDone()) game.go(this.backTo());
  }

  draw(g) {
    const t = this.t, L = this.L;
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-60, -60, W + 120, H + 120);
    if (!this.torn) this.drawIntro(g); else this.drawTorn(g);
    for (const p of this.pillars) this.drawPillar(g, p);
    for (const s of this.slots) this.drawBehind(g, s);
    this.slots.forEach((s, i) => this.drawSlot(g, s, i));
    for (const s of this.slots) if (s.aim > .01) crosshair(g, s.x, s.y, L.cw * .3, s.aim, t);
    this.parts.draw(g);
    for (const p of this.popups) this.drawPopup(g, p);
    if (this.banner) this.drawBanner(g);
    let head = null;
    if (!this.torn) head = t < TEAR * .55 ? (this.pack ? SPECIAL_PACKS[this.pack].name + ' !' : 'Ça tremble...') : 'ÇA VA PÉTER !!';
    else if (this.reveal.visible || (this.fromCode && this.slots.some(s => s.flip < 0) && this.landed(0)))
      head = L.P ? 'Touche une carte pour la retourner' : 'Clique sur une carte pour la retourner';
    else if (this.allDone()) head = this.gun && state.ammo > 0 && this.slots.some(s => this.canShoot(s))
      ? (L.P ? 'Touche une carte pour la re-tirer !' : 'Tire sur une carte pour la re-tirer !') : 'Booster terminé !';
    if (head) {
      const a = .65 + .35 * Math.sin(t * 4), big = !this.torn && t >= TEAR * .55;
      g.save();
      g.translate(W / 2, 42);
      if (big) { g.translate((Math.random() - .5) * 4, (Math.random() - .5) * 4); g.scale(1.1, 1.1); }
      g.font = font(800, 26);
      otext(g, head, 0, 0, big ? glowStyle(this.best, t * 2, 1) : `rgba(255,255,255,${a})`, `rgba(14,16,20,${big ? 1 : a})`, 5);
      g.restore();
    }
    for (const b of [this.reveal, this.sell, this.cont, this.coll]) b.draw(g, t);
    coinChip(g, W - 16, H > W * 1.1 ? 66 : 16, true);
    if (this.gun && this.torn) ammoChip(g, 16, H > W * 1.1 ? 66 : 16);
  }
  drawIntro(g) {
    const t = this.t, L = this.L;
    const appear = eob(clamp(t / .55)), tr = eic(clamp((t - .4) / (TEAR - .4)));
    const jx = (Math.random() - .5) * tr * 22, jy = (Math.random() - .5) * tr * 14, rot = (Math.random() - .5) * tr * .16;
    const sc = (.45 + .55 * appear) * (1 + .1 * tr);
    const cf = a => glowStyle(this.best, t * 2, a);
    radialGlow(g, W / 2, H / 2, L.packH * .6 + L.packH * .8 * tr, cf, .2 + .6 * tr);
    rays(g, W / 2, H / 2, L.packH * 1.8 * tr, t * 1.5, cf, .5 * tr, 12);
    rays(g, W / 2, H / 2, L.packH * 1.3 * tr, -t * 2.2, a => `rgba(255,255,255,${a})`, .25 * tr, 8);
    // anneaux d'énergie qui se resserrent sur le paquet
    for (let i = 0; i < 3; i++) {
      const p = ((t * 1.2 + i / 3) % 1), rad = L.packH * (1.2 - p * .8);
      g.beginPath(); g.arc(W / 2, H / 2, rad, 0, Math.PI * 2);
      g.lineWidth = 2 + 4 * p; g.strokeStyle = cf(p * .5 * clamp(tr * 3)); g.stroke();
    }
    g.save();
    g.translate(W / 2 + jx, H / 2 + jy - (1 - appear) * 160); g.rotate(rot - (1 - appear) * .6); g.scale(sc, sc);
    if (this.pack) drawSpecialPack(g, this.pack, 0, 0, L.packW, L.packH, t);
    else drawPack(g, 0, 0, L.packW, L.packH, t, true);
    packCracks(g, L.packW, L.packH, tr, cf);
    const s = L.packW / 210;
    rr(g, -L.packW / 2 - 4, -24 * s, L.packW + 8, (4 + 6 * tr) * s, 6);
    g.fillStyle = `rgba(255,255,255,${tr * .9})`; g.fill();
    radialGlow(g, 0, -22 * s, (60 + 90 * tr) * s, cf, tr * .85);
    g.restore();
  }
  drawTorn(g) {
    const tt = this.t - TEAR, L = this.L;
    if (tt > 1) return;
    const a = 1 - clamp(tt), mv = eoc(clamp(tt)), s = L.packW / 210;
    for (const top of [true, false]) {
      g.save();
      g.globalAlpha = a;
      g.translate(W / 2 + (top ? -110 : 110) * mv, H / 2 + (top ? -480 : 480) * mv);
      g.rotate((top ? -1.1 : .8) * mv); g.scale(1.08, 1.08);
      tearClip(g, L.packW, L.packH, -22 * s, top); g.clip();
      if (this.pack) drawSpecialPack(g, this.pack, 0, 0, L.packW, L.packH, this.t);
      else drawPack(g, 0, 0, L.packW, L.packH, this.t, true);
      g.restore();
    }
  }
  /** Colonne de lumière qui tombe du ciel sur une carte Légendaire ou mieux */
  drawPillar(g, p) {
    const age = this.t - p.t0, L = this.L, a = clamp(age / .12) * (1 - clamp((age - .6) / 1.2));
    if (a <= 0) return;
    const w = L.cw * (.5 + .7 * eoc(clamp(age / .3))), cf = al => glowStyle(p.r, this.t, al);
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const [k, al] of [[1.6, .12], [1, .25], [.35, .6]]) {
      const gr = g.createLinearGradient(p.x - w * k / 2, 0, p.x + w * k / 2, 0);
      gr.addColorStop(0, cf(0)); gr.addColorStop(.5, cf(al * a)); gr.addColorStop(1, cf(0));
      g.fillStyle = gr; g.fillRect(p.x - w * k / 2, -50, w * k, p.y + 50);
    }
    g.restore();
  }
  drawBehind(g, s) {
    const k = rank(s.d.card.r);
    if (!this.shown(s) || k < 2 || s.sold) return;
    const ap = eoc(clamp((this.t - s.flip - FLIP / 2) / .6)), L = this.L;
    const cf = a => glowStyle(s.d.card.r, this.t, a);
    radialGlow(g, s.x, s.y, L.ch * .85 * ap, cf, .5);
    if (k >= 3) {
      rays(g, s.x, s.y, L.ch * (1 + .1 * Math.sin(this.t * 3)) * ap, this.t * .5, cf, .32, 16);
      rays(g, s.x, s.y, L.ch * .78 * ap, -this.t * .7, a => `rgba(255,255,255,${a})`, .12, 10);
    }
  }
  /** Position, rotation et taille d'une carte à l'instant t (pendant la distribution elle vole depuis le centre) */
  pose(s, i, t) {
    const start = DEAL + i * STAGGER;
    const p = clamp((t - start) / DEAL_DUR), mv = eoc(p);
    const x = lerp(W / 2, s.x, mv), y = lerp(H / 2, s.y, mv) - Math.sin(p * Math.PI) * 90;
    const dir = i - (this.slots.length - 1) / 2 || 1;
    return { p, x, y, rot: (1 - mv) * Math.PI * 2 * Math.sign(dir), sc: lerp(.25, 1, eob(p)) };
  }
  drawSlot(g, s, i) {
    const t = this.t, L = this.L, start = DEAL + i * STAGGER;
    if (t < start) return;
    const P = this.pose(s, i, t);
    let { x, y, sc } = P;
    const l = -L.cw / 2, tp = -L.ch / 2;
    // traînée de la carte pendant qu'elle vole
    if (P.p < 1) {
      for (let j = 3; j >= 1; j--) {
        const q = this.pose(s, i, t - j * .025);
        if (q.p <= 0) continue;
        g.save(); g.globalAlpha = .18 / j;
        g.translate(q.x, q.y); g.rotate(q.rot); g.scale(q.sc, q.sc);
        drawBack(g, l, tp, L.cw, L.ch, t, s.d.card.r, 0);
        g.restore();
      }
    }
    y -= s.hover * 16; sc *= 1 + .05 * s.hover;
    const fp = s.flip < 0 ? 0 : clamp((t - s.flip) / FLIP), fe = eio(fp);
    const squash = Math.max(.02, Math.abs(Math.cos(fe * Math.PI)));
    const front = fe >= .5;
    sc *= 1 + Math.sin(fe * Math.PI) * .22;
    y -= Math.sin(fe * Math.PI) * 30; // la carte saute un peu en se retournant
    if (front && fp >= 1) y += Math.sin(t * 2 + i) * 4;
    const k = rank(s.d.card.r);
    const tease = this.landed(i) ? [0, .25, .45, .75, 1, 1.2][k] : 0;
    if (!front && tease >= .75) { x += (Math.random() - .5) * 3 * tease; y += (Math.random() - .5) * 3 * tease; }
    if (s.sold) { const sp = eoc(clamp(s.soldT / .5)); sc *= 1 - .12 * sp; }
    // la carte révélée se penche vers la souris
    const tilt = front && fp >= 1 ? tiltTo(x, y, L.cw, L.ch, s.look) : null;
    g.save();
    g.translate(x, y); g.rotate(P.rot + (front ? 0 : Math.sin(t * 9) * .02 * s.hover)); g.scale(sc * squash, sc);
    if (tilt) tilt3d(g, tilt.x, tilt.y);
    if (front) {
      drawFront(g, s.d.card, l, tp, L.cw, L.ch, t, tilt);
      if (s.sold) {
        const sp = clamp(s.soldT / .3);
        rr(g, l, tp, L.cw, L.ch, 22 * L.cw / 240); g.fillStyle = `rgba(10,5,25,${.7 * sp})`; g.fill();
        g.save(); g.rotate(-.25); const ss = lerp(2.4, 1, eob(sp)); g.scale(ss, ss); g.globalAlpha = sp;
        g.font = font(800, 40 * L.cw / 240);
        rr(g, -L.cw * .36, -26 * L.cw / 240, L.cw * .72, 52 * L.cw / 240, 8); g.lineWidth = 4 * L.cw / 240; g.strokeStyle = GOLD_L; g.stroke();
        otext(g, 'VENDUE', 0, 2, GOLD_L, INKS, 7 * L.cw / 240);
        g.restore();
      } else if (s.d.isNew) badge(g, 'NOUVEAU', THEME.gold, THEME.steel, l, tp, L.cw, t);
      else badge(g, 'DOUBLON', THEME.steelLight, THEME.steel, l, tp, L.cw, t);
    } else {
      const st = tease * (.6 + .4 * Math.sin(t * 4 + i)) + s.hover * .3;
      drawBack(g, l, tp, L.cw, L.ch, t, s.d.card.r, st);
    }
    const edge = 1 - Math.abs(fe - .5) * 2;
    if (fp > 0 && fp < 1 && edge > 0) {
      rr(g, l, tp, L.cw, L.ch, 22 * L.cw / 240); g.fillStyle = `rgba(255,255,255,${edge * .8})`; g.fill();
    }
    g.restore();
  }
  drawPopup(g, p) {
    const age = this.t - p.start;
    if (age < 0) return;
    const a = 1 - clamp((age - 1.3) / .6), k = rank(p.r);
    g.save();
    g.globalAlpha = a;
    g.translate(p.x, p.y - age * 18);
    g.rotate(Math.sin(age * 8) * .04 * k);
    const fill = () => borderPaint(g, p.r, -140, -p.size, 280, p.size, this.t);
    if (k >= 1) slamText(g, p.txt, 0, 0, p.size, age, fill, INKS, .035);
    else { const pop = eob(clamp(age / .35)); g.scale(pop, pop); g.font = font(800, p.size); otext(g, p.txt, 0, 0, fill(), INKS, p.size * .28); }
    g.restore();
  }
  /** Grosse bannière de cinéma pour une carte Légendaire, Mythique ou Divine */
  drawBanner(g) {
    const b = this.banner, age = this.t - b.t0, k = rank(b.r);
    const open = eoc(clamp(age / .25)), close = 1 - eic(clamp((age - 1.15) / .35)), f = open * close;
    if (f <= 0) return;
    const cy = H / 2, bh = (k >= 4 ? 150 : 120) * f, cf = a => glowStyle(b.r, this.t, a);
    g.save();
    // bande sombre avec bords lumineux
    const bg = g.createLinearGradient(0, cy - bh / 2, 0, cy + bh / 2);
    bg.addColorStop(0, 'rgba(6,7,10,.35)'); bg.addColorStop(.5, 'rgba(6,7,10,.82)'); bg.addColorStop(1, 'rgba(6,7,10,.35)');
    g.fillStyle = bg; g.fillRect(0, cy - bh / 2, W, bh);
    g.globalCompositeOperation = 'lighter';
    for (const yy of [cy - bh / 2, cy + bh / 2]) {
      const lg = g.createLinearGradient(0, 0, W, 0);
      lg.addColorStop(0, cf(0)); lg.addColorStop(.5, cf(.9)); lg.addColorStop(1, cf(0));
      g.fillStyle = lg; g.fillRect(0, yy - 2, W, 4);
    }
    // traits de vitesse qui filent dans la bande
    g.save(); g.beginPath(); g.rect(0, cy - bh / 2, W, bh); g.clip();
    for (let i = 0; i < 14; i++) {
      const yy = cy - bh / 2 + hash2(i, 9) * bh, sp = 900 + hash2(i, 4) * 900, len = 80 + hash2(i, 5) * 200;
      const xx = W + 200 - ((age * sp + hash2(i, 6) * W) % (W + 400));
      g.fillStyle = cf(.25); g.fillRect(xx, yy, len, 2);
    }
    g.restore();
    g.globalCompositeOperation = 'source-over';
    const size = Math.min(k >= 4 ? 92 : 74, W / 9);
    g.globalAlpha = close;
    slamText(g, RAR[b.r].label.toUpperCase() + ' !', W / 2, cy - (k >= 4 ? 14 : 10), size, age - .05,
      () => borderPaint(g, b.r, W / 2 - 300, cy - size, 600, size, this.t), INKS, .04);
    g.globalAlpha = clamp((age - .35) / .3) * close;
    g.font = font(700, 20); g.fillStyle = 'rgba(255,255,255,.85)'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(b.name, W / 2, cy + size * .5 + (k >= 4 ? 8 : 4));
    g.restore();
  }
}
