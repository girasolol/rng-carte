'use strict';
// Écran d'accueil : le booster, le compte à rebours, les boutons.

class Home {
  constructor() {
    this.t = 0; this.parts = new Particles(); this.wasCount = freeCount();
    this.packHover = 0; this.spark = 0; this.L = {};
    this.main = new Btn('OUVRIR', ...BTN.main, () => this.open(),
      { onDisabled: () => game.toast('Pas assez de MemeCoins ! Vends des doublons.', GOLD_L) });
    this.coll = new Btn('COLLECTION', ...BTN.alt, () => game.go(new Collection()));
    this.market = new Btn('MARKET', ...BTN.alt, () => game.go(new Market()));
    this.gadgets = new Btn('GADGETS', ...BTN.alt, () => game.go(new Gadgets()));
    this.bossBtn = new Btn('BOSS', ...BTN.alt, () => game.go(new Boss()));
    this.codes = new Btn('CODES', ...BTN.alt, () => this.askCode());
    this.advent = new Btn('AVENT', [214, 60, 66], [110, 22, 30], () => game.go(new Advent()));
    this.pass = new Btn('PASS', [140, 96, 220], [62, 34, 120], () => game.go(new Pass()));
    this.btns = [this.main, this.coll, this.market, this.gadgets, this.bossBtn, this.codes, this.advent, this.pass];
    this.snowT = 0;
    this.tilt = 0; this.pulseT = 0;
    // cartes qui flottent doucement dans le fond
    this.floaters = Array.from({ length: 7 }, (_, i) => ({ x: Math.random(), y: Math.random(), z: .4 + Math.random() * .6,
      rot: Math.random() * 6.28, spin: (Math.random() - .5) * .4, ph: i * 1.7 }));
  }
  /** Bouton CODES : si le code donne une carte, elle a droit à sa propre animation (js/screens/codereveal.js). */
  askCode() {
    promptCode('Entre un code pour débloquer une récompense.',
      (card, isNew) => game.go(new CodeReveal(card, isNew)),
      () => {
        this.parts.burst(this.L.px, this.L.py, THEME.goldLight, 120, 160, 700, 'star');
        this.parts.burst(this.L.px, this.L.py, null, 60, 200, 800, 'spark');
        FX.flash(WHITE, .5, .5); FX.ring(this.L.px, this.L.py, null, Math.max(W, H) * .6, .9, 16); FX.shake(.4);
      });
  }
  lay() {
    const P = H > W * 1.1, L = this.L;
    L.P = P;
    L.ph = P ? Math.min(360, H * .3) : Math.min(280, H * .39);
    L.pw = L.ph * .7;
    L.px = W / 2;
    L.py = P ? H * .435 : H * .5;
    L.titleY = P ? 166 : 108;
    L.statusY = L.py + L.ph / 2 + (P ? 52 : 46);
    if (P) {
      const bw = Math.min(460, W - 60);
      this.main.set(W / 2 - bw / 2, H - 250, bw, 60);
      const hw = (bw - 14) / 2;
      this.coll.set(W / 2 - bw / 2, H - 178, hw, 52);
      this.market.set(W / 2 - bw / 2 + hw + 14, H - 178, hw, 52);
      this.gadgets.set(W / 2 - bw / 2, H - 114, hw, 52);
      this.bossBtn.set(W / 2 - bw / 2 + hw + 14, H - 114, hw, 52);
    } else {
      const gap = 16, total = Math.min(1060, W - 40), mw = total * .27, ow = (total - mw - 4 * gap) / 4;
      let x = W / 2 - total / 2;
      this.main.set(x, H - 96, mw, 60); x += mw + gap;
      for (const b of [this.coll, this.market, this.gadgets, this.bossBtn]) { b.set(x, H - 96, ow, 60); x += ow + gap; }
    }
    if (P) { // portrait : une rangée de petits boutons sous les compteurs
      const bw = Math.min(150, (W - 56) / 3);
      [this.codes, this.advent, this.pass].forEach((b, i) => b.set(W / 2 + (i - 1) * (bw + 12) - bw / 2, 76, bw, 42));
    } else [this.codes, this.advent, this.pass].forEach((b, i) => b.set(16, 74 + i * 48, 124, 38));
    const r = freeReady(), bonus = state.bonus || 0;
    this.main.text = r ? `OUVRIR (GRATUIT x${freeCount()})` : bonus ? `OUVRIR (BONUS x${bonus})` : 'ACHETER';
    this.main.price = r || bonus ? 0 : BOOSTER_PRICE;
    this.main.enabled = r || bonus > 0 || canPay(BOOSTER_PRICE);
  }
  open(kind) {
    kind = kind || (freeReady() ? 'free' : state.bonus > 0 ? 'bonus' : 'buy');
    const res = openBooster(kind);
    if (!res) { SFX.play('error'); game.toast('Pas assez de MemeCoins ! Vends des doublons.', GOLD_L); return; }
    const L = this.L;
    FX.ring(L.px, L.py, THEME.goldLight, L.ph * 1.2, .5, 10); FX.shake(.2);
    this.parts.burst(L.px, L.py, THEME.goldLight, 40, 150, 500, 'spark');
    game.go(new Opening(res));
  }
  overPack(x, y) { const L = this.L; return Math.abs(x - L.px) < L.pw / 2 && Math.abs(y - L.py) < L.ph / 2; }
  update(dt) {
    this.t += dt; this.lay();
    const r = freeReady(), n = freeCount(), L = this.L;
    if (n > this.wasCount) { // un booster gratuit de plus en stock
      SFX.play('appear');
      FX.flash(WHITE, .35, .5); FX.ring(L.px, L.py, THEME.goldLight, L.ph * 1.4, .7, 12);
      this.parts.burst(L.px, L.py, THEME.goldLight, 70, 120, 460, 'star');
      this.parts.burst(L.px, L.py, THEME.steelLight, 60, 150, 500, 'conf');
    }
    this.wasCount = n;
    const over = this.overPack(ptr.x, ptr.y);
    if (over && this.packHover < .05 && ptr.mouse) SFX.play('hover');
    if (r) { // une onde part du paquet régulièrement : « ouvre-moi ! »
      this.pulseT += dt;
      if (this.pulseT > 2.4) { this.pulseT = 0; FX.ring(L.px, L.py, THEME.gold, L.ph * .95, 1.1, 5); }
    }
    for (const f of this.floaters) { f.y -= dt * .012 * f.z; f.rot += f.spin * dt; if (f.y < -.15) { f.y = 1.15; f.x = Math.random(); } }
    if (isDecember()) { // il neige en décembre !
      this.snowT += dt;
      while (this.snowT > .06) { this.snowT -= .06; this.parts.emit(Math.random() * W, -10, 0, 30 + Math.random() * 40, null, 'snow'); }
    }
    this.packHover = approach(this.packHover, over ? 1 : 0, 8, dt);
    // Inclinaison 3D : suit la souris, sinon se balance doucement
    const tt = ptr.mouse && ptr.x > -900 ? clamp((ptr.x - L.px) / (L.pw * 1.6), -1, 1) : Math.sin(this.t * .8) * .5;
    this.tilt = approach(this.tilt, tt, 6, dt);
    if (over) game.cursor = true;
    if (r) {
      this.spark += dt;
      while (this.spark > .07) {
        this.spark -= .07;
        const a = Math.random() * Math.PI * 2, rad = L.ph * (.5 + Math.random() * .13);
        this.parts.emit(L.px + Math.cos(a) * rad * .75, L.py + Math.sin(a) * rad, Math.cos(a) * 30, Math.sin(a) * 30 - 20,
          Math.random() < .5 ? THEME.steelLight : THEME.goldLight, 'star');
      }
    }
    for (const b of this.btns) b.update(dt);
    this.parts.update(dt);
  }
  drawTitle(g) {
    const title = 'SIGMA 67 RNG', L = this.L;
    let size = L.P ? 76 : 78;
    g.font = font(800, size);
    const tw = g.measureText(title).width;
    if (tw > W - 40) { size *= (W - 40) / tw; g.font = font(800, size); }
    let x = W / 2 - g.measureText(title).width / 2;
    radialGlow(g, W / 2, L.titleY, size * 3.2, a => `rgba(214,162,64,${a})`, .14 + .05 * Math.sin(this.t * 2));
    for (let i = 0; i < title.length; i++) {
      const ch = title[i], cw = g.measureText(ch).width;
      // à l'arrivée, les lettres tombent du ciel une par une et rebondissent
      const drop = clamp((this.t - .1 - i * .05) / .5);
      if (ch !== ' ' && drop > 0) {
        const dy = Math.sin(this.t * 2 + i * .45) * 3 - (1 - eob(drop)) * 70; // léger flottement
        const num = i >= 6 && i <= 7; // le « 67 » est mis en valeur
        g.save();
        g.translate(x + cw / 2, L.titleY + dy);
        g.rotate(Math.sin(this.t * 1.5 + i) * .03 * (num ? 2 : 1));
        const sq = 1 + (1 - eob(drop)) * .3; g.scale(1 / sq, sq);
        g.globalAlpha = clamp(drop * 3);
        const gr = g.createLinearGradient(0, -size * .45, 0, size * .3);
        const shine = .5 + .5 * Math.sin(this.t * 1.6 - i * .5); // reflet qui passe sur les lettres
        if (num) { gr.addColorStop(0, '#FFFFFF'); gr.addColorStop(.5, rgb(mix(THEME.goldLight, WHITE, .5 * shine))); gr.addColorStop(1, '#E8901E'); }
        else { gr.addColorStop(0, rgb(mix(THEME.goldLight, WHITE, .5 * shine))); gr.addColorStop(1, rgb(THEME.gold)); }
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = 'rgba(0,0,0,.45)'; g.fillText(ch, 0, 7);
        otext(g, ch, 0, 0, gr, INKS, 9);
        g.restore();
      }
      x += cw;
    }
    // petites étoiles qui scintillent autour du titre
    for (let i = 0; i < 5; i++) {
      const tw = Math.sin(this.t * 1.8 + i * 2.3);
      if (tw <= .2) continue;
      const sx = W / 2 + (hash2(i, Math.floor(this.t * 1.8 / 6.28 + i * .37)) - .5) * Math.min(W - 40, size * 7);
      const sy = L.titleY + (hash2(i + 7, Math.floor(this.t * 1.8 / 6.28 + i * .37)) - .5) * size * .9;
      g.fillStyle = `rgba(255,248,225,${tw})`; star(g, sx, sy, 12 * tw, 2 * tw, 4, this.t); g.fill();
    }
    g.font = font(600, L.P ? 19 : 18); g.fillStyle = 'rgba(255,255,255,.72)'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Ouvre des boosters et collectionne les mèmes', W / 2, L.titleY + 58);
  }
  draw(g) {
    const L = this.L, r = freeReady(), t = this.t;
    if (!L.ph) this.lay();
    // cartes qui flottent dans le fond (floues et transparentes)
    for (const f of this.floaters) {
      const cw = 46 + 40 * f.z;
      g.save();
      g.globalAlpha = .06 + .08 * f.z;
      g.translate(f.x * W + Math.sin(t * .3 + f.ph) * 30, f.y * H); g.rotate(f.rot);
      g.drawImage(cached('back', 80, 112, gg => backBase(gg, 80, 112)), -cw / 2, -cw * .7, cw, cw * 1.4);
      g.restore();
    }
    this.drawTitle(g);
    coinChip(g, 16, 16);
    g.font = font(800, 18);
    const ct = `${uniqueOwned()} / ${visibleCards().length} cartes`;
    const cw = g.measureText(ct).width + 36;
    rr(g, W - 16 - cw, 18, cw, 44, 22); g.fillStyle = PANEL; g.fill();
    g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,255,255,.18)'; g.stroke();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ct, W - 16 - cw / 2, 39);
    const prog = uniqueOwned() / visibleCards().length * eoc(clamp(t / 1.2)); // petite barre de progression
    rr(g, W - 16 - cw + 16, 52, cw - 32, 4, 2); g.fillStyle = 'rgba(255,255,255,.1)'; g.fill();
    if (prog > .01) { rr(g, W - 16 - cw + 16, 52, (cw - 32) * prog, 4, 2); g.fillStyle = goldMetal(g, 50, 58); g.fill(); }

    const lift = Math.sin(t * 2) * 10 + this.packHover * 12, cy = L.py - lift, n = freeCount();
    // Lumière derrière : rayons dorés qui tournent dans les deux sens
    if (r) {
      rays(g, L.px, cy, L.ph * 1.25, t * .3, a => `rgba(214,162,64,${a})`, .14, 16);
      rays(g, L.px, cy, L.ph * .95, -t * .45, a => `rgba(255,241,204,${a})`, .07, 10);
      radialGlow(g, L.px, cy, L.ph * .95, a => `rgba(214,162,64,${a})`, .28 + .1 * Math.sin(t * 3));
    } else radialGlow(g, L.px, cy, L.ph * .75, a => `rgba(120,132,152,${a})`, .2);
    // Anneau d'énergie qui tourne autour du paquet (derrière)
    if (r) this.drawOrbit(g, cy, false);
    // Ombre au sol (plus petite quand le paquet monte)
    const fy = L.py + L.ph / 2 + 18, fk = 1 - lift / 60;
    g.save(); g.translate(L.px, fy); g.scale(1, .22);
    radialGlow(g, 0, 0, L.pw * .62 * fk, a => `rgba(0,0,0,${a})`, .7);
    if (r) radialGlow(g, 0, 0, L.pw * .9, a => `rgba(214,162,64,${a})`, .18);
    g.restore();
    // Pile : un paquet fantôme derrière pour chaque booster gratuit en plus
    for (let i = Math.min(n, MAX_FREE) - 1; i >= 1; i--) {
      g.save();
      g.translate(L.px + i * 13 * (i % 2 ? 1 : -1) * .9, cy + i * 5);
      g.rotate((i % 2 ? 1 : -1) * (.05 + i * .025) + Math.sin(t * 1.1 + i) * .01);
      drawPackGhost(g, 0, 0, L.pw, L.ph, .35 + i * .1);
      g.restore();
    }
    // Paquet principal, incliné en 3D selon la souris
    g.save();
    g.translate(L.px, cy);
    const sc = 1 + .06 * this.packHover + (r ? .012 * Math.sin(t * 4) : 0), tl = this.tilt;
    g.transform(1 - Math.abs(tl) * .09, tl * .07, 0, 1, 0, 0); // fausse rotation sur l'axe vertical
    g.rotate(Math.sin(t * 1.3) * .025);
    g.scale(sc, sc);
    drawPack(g, 0, 0, L.pw, L.ph, t, r, tl);
    // Pastille « x5 » : nombre de boosters gratuits en stock
    if (n > 1) {
      const bx = L.pw / 2 - 6, by = -L.ph / 2 + 10, rad = 22, pop = 1 + .06 * Math.sin(t * 5);
      g.save(); g.translate(bx, by); g.scale(pop, pop);
      radialGlow(g, 0, 0, rad * 1.8, a => `rgba(232,184,101,${a})`, .45);
      g.beginPath(); g.arc(0, 0, rad, 0, Math.PI * 2); g.fillStyle = goldMetal(g, -rad, rad); g.fill();
      g.lineWidth = 2.5; g.strokeStyle = INKS; g.stroke();
      g.font = font(800, 19); g.fillStyle = INKS; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('x' + n, 0, 1.5);
      g.restore();
    }
    g.restore();
    if (r) this.drawOrbit(g, cy, true);
    this.parts.draw(g);

    if (r) {
      const n = freeCount();
      g.save();
      g.translate(W / 2, L.statusY);
      const p = 1 + .05 * Math.sin(t * 5); g.scale(p, p);
      const head = n > 1 ? `${n} BOOSTERS GRATUITS !` : 'BOOSTER GRATUIT PRÊT !';
      fitFont(g, head, 800, 34, W - 40);
      const gr = g.createLinearGradient(0, -18, 0, 16);
      gr.addColorStop(0, '#FFF1CC'); gr.addColorStop(1, '#D6A240');
      otext(g, head, 0, 0, gr, INKS, 7);
      g.restore();
      g.font = font(600, 16); g.fillStyle = 'rgba(255,255,255,.6)'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const sub = n >= MAX_FREE ? `Stock plein (${MAX_FREE}/${MAX_FREE}) : ouvre-les !`
        : `${n}/${MAX_FREE} en stock  •  +1 dans ${fmtTime(msLeft())}`;
      g.fillText(sub, W / 2, L.statusY + 36);
    } else {
      g.font = font(600, 17); g.fillStyle = 'rgba(255,255,255,.7)'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('Booster gratuit dans', W / 2, L.statusY - 16);
      g.font = font(800, 40); otext(g, fmtTime(msLeft()), W / 2, L.statusY + 22, '#fff', INKS, 6);
      const bw = Math.min(300, W - 120), bx = W / 2 - bw / 2, by = L.statusY + 50, prog = 1 - msLeft() / COOLDOWN;
      rr(g, bx, by, bw, 10, 5); g.fillStyle = 'rgba(255,255,255,.12)'; g.fill();
      if (prog > .02) {
        rr(g, bx, by, bw * prog, 10, 5);
        const pg = g.createLinearGradient(bx, 0, bx + bw, 0);
        pg.addColorStop(0, '#8C621C'); pg.addColorStop(1, '#E8B865');
        g.fillStyle = pg; g.fill();
        radialGlow(g, bx + bw * prog, by + 5, 18, a => `rgba(244,216,150,${a})`, .7);
      }
    }
    for (const b of this.btns) b.draw(g, t);
    // pastilles rouges : quelque chose t'attend
    if (!bossWon() && bossTriesLeft() > 0) notifDot(g, this.bossBtn, t);
    if (adventReady()) notifDot(g, this.advent, t);
    if (passClaimable() + questsReady() > 0) notifDot(g, this.pass, t, passClaimable() + questsReady());
    if (printerStock() >= PRINTER_RATE || (hasGadget('press') && pressLeft() <= 0)) notifDot(g, this.gadgets, t);
  }
  /** Anneau incliné autour du paquet, avec des points de lumière. front = moitié de devant, sinon celle de derrière */
  drawOrbit(g, cy, front) {
    const L = this.L, t = this.t, rx = L.pw * 1.05 + 10 * this.packHover, ry = L.ph * .16, tl = -.18;
    g.save();
    g.translate(L.px, cy + L.ph * .08); g.rotate(tl);
    g.globalCompositeOperation = 'lighter';
    g.lineWidth = 2; g.strokeStyle = `rgba(244,216,150,${.25 + .2 * this.packHover})`;
    g.beginPath(); g.ellipse(0, 0, rx, ry, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2); g.stroke();
    for (let i = 0; i < 9; i++) {
      const a = ((t * (.6 + .4 * this.packHover) + i / 9 * Math.PI * 2) % (Math.PI * 2));
      const isFront = a < Math.PI;
      if (isFront !== front) continue;
      const px = Math.cos(a) * rx, py = Math.sin(a) * ry, sz = (front ? 1 : .6) * (2.5 + (i % 3));
      radialGlow(g, px, py, sz * 5, al => `rgba(255,220,140,${al})`, front ? .6 : .3);
      g.fillStyle = `rgba(255,250,235,${front ? 1 : .5})`; g.beginPath(); g.arc(px, py, sz * .6, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }
  click(x, y) {
    if (this.btns.some(b => b.click(x, y))) return;
    if (this.overPack(x, y)) {
      if (freeReady()) this.open('free');
      else game.toast('Booster gratuit dans ' + fmtTime(msLeft()), STEEL_L);
    }
  }
  key(k) {
    if (k === ' ' || k === 'Enter') this.open();
    else if (k === 'c' || k === 'C') game.go(new Collection());
    else if (k === 'm' || k === 'M') game.go(new Market());
    else if (k === 'b' || k === 'B') game.go(new Boss());
    else if (k === 'g' || k === 'G') game.go(new Gadgets());
    else if (k === 'a' || k === 'A') game.go(new Advent());
    else if (k === 'p' || k === 'P') game.go(new Pass());
  }
}

/** Pastille rouge en haut à droite d'un bouton (avec un nombre si n > 0) */
function notifDot(g, b, t, n = 0) {
  if (!b.visible) return;
  const p = 1 + .15 * Math.sin(t * 5), x = b.x + b.w - 10, y = b.y + 6, r = (n ? 11 : 8) * p;
  radialGlow(g, x, y, r * 2.2, a => `rgba(255,70,70,${a})`, .6);
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = '#FF4B4B'; g.fill();
  g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
  if (n) { g.font = font(800, 13); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n > 9 ? '9+' : String(n), x, y + 1); }
}
