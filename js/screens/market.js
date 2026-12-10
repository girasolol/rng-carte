'use strict';
// Écran market : 3 cartes à acheter avec des MemeCoins, nouvelles offres toutes les 12 heures.

class Market {
  constructor() {
    this.t = 0; this.parts = new Particles(); this.L = {};
    this.back = new Btn('RETOUR', ...BTN.alt, () => game.go(new Home()));
    this.load();
  }
  /** (Re)charge les offres de la période actuelle */
  load() {
    this.period = marketPeriod();
    this.offers = marketOffers().map((o, i) => ({
      ...o,
      btn: new Btn('ACHETER', ...BTN.sell, () => this.buy(i), {
        onDisabled: () => game.toast(marketBought(o.card) ? 'Déjà achetée, reviens plus tard !' : 'Pas assez de MemeCoins !', GOLD_L),
      }),
      soldT: marketBought(o.card) ? 1 : 0,
    }));
  }
  lay() {
    const P = H > W * 1.1, L = this.L, n = this.offers.length;
    L.P = P;
    L.gap = P ? 18 : 50;
    L.cw = P ? (W - 40 - (n - 1) * L.gap) / n : Math.min(220, (W - 160) / n - L.gap, (H - 340) / 1.4);
    L.ch = L.cw * 1.4;
    L.top = P ? 200 : 160;
    this.offers.forEach((o, i) => {
      o.x = W / 2 + (i - (n - 1) / 2) * (L.cw + L.gap);
      const bought = marketBought(o.card);
      o.btn.set(o.x - L.cw / 2, L.top + L.ch + 44, L.cw, P ? 50 : 54);
      o.btn.enabled = !bought && canPay(o.price);
      o.btn.text = bought ? 'ACHETÉE' : 'ACHETER';
      o.btn.price = bought ? 0 : o.price;
    });
    this.back.set(W / 2 - 120, H - 76, 240, 56);
  }
  buy(i) {
    const o = this.offers[i], L = this.L;
    const isNew = count(o.card.id) === 0;
    if (!buyOffer(o)) return;
    const cy = L.top + L.ch / 2, k = rank(o.card.r);
    o.soldT = 0; o.stamped = false;
    SFX.play('buy');
    if (k >= 2) SFX.play('reveal', Math.min(k, 3));
    this.parts.burst(o.x, cy, partCol(o.card.r), 70, 120, 480, 'glow');
    this.parts.burst(o.x, cy, THEME.goldLight, 40, 90, 360, 'star');
    this.parts.burst(o.x, cy, partCol(o.card.r), 30, 200, 600, 'spark');
    FX.ring(o.x, cy, partCol(o.card.r), L.ch, .6, 10); FX.shake(.2 + k * .1);
    if (k >= 3) BG.pulse(partCol(o.card.r), .4);
    game.toast((isNew ? 'Nouvelle carte : ' : 'Achetée : ') + o.card.name, GOLD_TXT, true);
  }
  update(dt) {
    this.t += dt;
    if (marketPeriod() !== this.period) { this.load(); game.toast('Nouvelles offres au market !', GOLD_TXT); }
    this.lay();
    for (const o of this.offers) {
      if (marketBought(o.card)) {
        o.soldT = Math.min(1, o.soldT + dt * 2);
        if (!o.stamped && o.soldT > .35 && o.soldT < 1) { o.stamped = true; SFX.play('stamp'); FX.shake(.15); }
      }
      o.btn.update(dt);
    }
    this.back.update(dt);
    this.parts.update(dt);
  }
  click(x, y) {
    if (this.back.click(x, y)) return;
    for (const o of this.offers) if (o.btn.click(x, y)) return;
  }
  key(k) { if (k === 'Escape' || k === 'Backspace') game.go(new Home()); }
  draw(g) {
    const L = this.L, t = this.t, P = L.P;
    if (!L.cw) this.lay();
    // Haut
    g.font = font(800, P ? 44 : 42);
    const tg = g.createLinearGradient(0, 70, 0, 110);
    tg.addColorStop(0, '#FFFFFF'); tg.addColorStop(1, '#B8C0CE');
    otext(g, 'MARKET', 24, P ? 100 : 76, tg, INKS, 7, 'left');
    g.font = font(600, 16); g.fillStyle = 'rgba(255,255,255,.75)'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText('Des vendeurs (très honnêtes) te proposent 3 cartes.', 26, P ? 138 : 112);
    g.font = font(800, 18); g.fillStyle = GOLD_TXT;
    g.fillText('Nouvelles offres dans ' + fmtLong(marketMsLeft()), 26, P ? 166 : 112 + 24);
    coinChip(g, W - 16, 16, true);
    // Offres
    this.offers.forEach((o, i) => {
      const ap = eob(clamp((t - i * .12) / .5));
      if (ap <= .01) return;
      const k = rank(o.card.r), sold = marketBought(o.card), cy = L.top + L.ch / 2 + Math.sin(t * 2 + i) * 4;
      // projecteur qui éclaire la carte depuis le haut
      const flick = sold ? .35 : .85 + .15 * Math.sin(t * 7 + i * 3) * Math.sin(t * 2.3 + i);
      g.save();
      g.globalCompositeOperation = 'lighter';
      const sp = g.createLinearGradient(0, 0, 0, cy + L.ch * .6);
      sp.addColorStop(0, `rgba(255,236,190,${.2 * flick * ap})`); sp.addColorStop(1, 'rgba(255,236,190,0)');
      g.fillStyle = sp;
      g.beginPath(); g.moveTo(o.x - 18, 0); g.lineTo(o.x + 18, 0); g.lineTo(o.x + L.cw * .8, cy + L.ch * .6); g.lineTo(o.x - L.cw * .8, cy + L.ch * .6); g.closePath(); g.fill();
      g.restore();
      // socle lumineux sous la carte
      g.save(); g.translate(o.x, L.top + L.ch + 6); g.scale(1, .18);
      radialGlow(g, 0, 0, L.cw * .7, a => sold ? `rgba(120,120,140,${a})` : glowStyle(o.card.r, t, a), .45 * ap);
      g.restore();
      if (k >= 2 && !sold) radialGlow(g, o.x, cy, L.ch * .75 * ap, a => glowStyle(o.card.r, t, a), .35);
      if (k >= 3 && !sold) rays(g, o.x, cy, L.ch * .9 * ap, t * .4 + i, a => glowStyle(o.card.r, t, a), .18, 14);
      const hov = o.btn.hover, tilt = sold ? null : tiltTo(o.x, cy, L.cw, L.ch, clamp(hov + (Math.abs(ptr.x - o.x) < L.cw / 2 && Math.abs(ptr.y - cy) < L.ch / 2 ? 1 : 0)));
      g.save();
      g.translate(o.x, cy - 8 * hov); g.scale(ap * (1 + .04 * hov), ap * (1 + .04 * hov)); g.rotate((1 - ap) * .5);
      if (tilt) tilt3d(g, tilt.x, tilt.y);
      drawFront(g, o.card, -L.cw / 2, -L.ch / 2, L.cw, L.ch, t, tilt);
      if (o.soldT > 0) { // déjà achetée : le tampon VENDUE s'écrase sur la carte
        const st = clamp((o.soldT - .2) / .3);
        rr(g, -L.cw / 2, -L.ch / 2, L.cw, L.ch, 22 * L.cw / 240); g.fillStyle = `rgba(10,5,25,${.7 * o.soldT})`; g.fill();
        if (st > 0) {
          g.save(); g.rotate(-.25); const ss = lerp(2.6, 1, eob(st)); g.scale(ss, ss);
          g.globalAlpha = st; g.font = font(800, 40 * L.cw / 240);
          rr(g, -L.cw * .38, -27 * L.cw / 240, L.cw * .76, 54 * L.cw / 240, 8); g.lineWidth = 4 * L.cw / 240; g.strokeStyle = GOLD_L; g.stroke();
          otext(g, 'VENDUE', 0, 2, GOLD_L, INKS, 7 * L.cw / 240);
          g.restore();
        }
      } else if (count(o.card.id) === 0) badge(g, 'NOUVEAU', THEME.gold, THEME.steel, -L.cw / 2, -L.ch / 2, L.cw, t);
      g.restore();
      // Vendeur + exemplaires possédés
      g.globalAlpha = ap;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      fitFont(g, 'Vendu par ' + o.seller, 600, 14, L.cw);
      g.fillStyle = 'rgba(255,255,255,.6)'; g.fillText('Vendu par ' + o.seller, o.x, L.top + L.ch + 14);
      g.font = font(700, 13); g.fillStyle = count(o.card.id) ? 'rgba(255,255,255,.45)' : GOLD_TXT;
      g.fillText(count(o.card.id) ? `Tu en as déjà ${count(o.card.id)}` : 'Tu ne l\'as pas encore !', o.x, L.top + L.ch + 32);
      g.globalAlpha = 1;
      o.btn.draw(g, t);
    });
    // Bas
    this.back.draw(g, t);
    this.parts.draw(g);
  }
}
