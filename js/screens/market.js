'use strict';
// Écran market : 3 cartes à acheter avec des MemeCoins, nouvelles offres toutes les 12 heures.

class Market {
  constructor() {
    this.t = 0; this.parts = new Particles(); this.L = {};
    this.back = new Btn('RETOUR', [255, 63, 164], [138, 63, 255], () => game.go(new Home()));
    this.load();
  }
  /** (Re)charge les offres de la période actuelle */
  load() {
    this.period = marketPeriod();
    this.offers = marketOffers().map((o, i) => ({
      ...o,
      btn: new Btn('ACHETER', [77, 255, 176], [0, 160, 255], () => this.buy(i), {
        onDisabled: () => game.toast(marketBought(o.card) ? 'Déjà achetée, reviens plus tard !' : 'Pas assez de MemeCoins !', '#FFB0C8'),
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
      o.btn.enabled = !bought && state.coins >= o.price;
      o.btn.text = bought ? 'ACHETÉE' : 'ACHETER';
      o.btn.price = bought ? 0 : o.price;
    });
    this.back.set(W / 2 - 120, H - 76, 240, 56);
  }
  buy(i) {
    const o = this.offers[i], L = this.L;
    const isNew = count(o.card.id) === 0;
    if (!buyOffer(o)) return;
    const cy = L.top + L.ch / 2;
    this.parts.burst(o.x, cy, partCol(o.card.r), 70, 120, 480, 'glow');
    this.parts.burst(o.x, cy, GOLD, 40, 90, 360, 'star');
    game.toast((isNew ? 'Nouvelle carte : ' : 'Achetée : ') + o.card.name, '#4DFFB0');
  }
  update(dt) {
    this.t += dt;
    if (marketPeriod() !== this.period) { this.load(); game.toast('Nouvelles offres au market !', '#4DFFB0'); }
    this.lay();
    for (const o of this.offers) {
      if (marketBought(o.card)) o.soldT = Math.min(1, o.soldT + dt * 2);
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
    tg.addColorStop(0, '#B8FFE0'); tg.addColorStop(1, '#4DB8FF');
    otext(g, 'MARKET', 24, P ? 100 : 76, tg, INKS, 7, 'left');
    g.font = font(600, 16); g.fillStyle = 'rgba(255,255,255,.75)'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText('Des vendeurs (très honnêtes) te proposent 3 cartes.', 26, P ? 138 : 112);
    g.font = font(800, 18); g.fillStyle = '#4DFFB0';
    g.fillText('Nouvelles offres dans ' + fmtLong(marketMsLeft()), 26, P ? 166 : 112 + 24);
    coinChip(g, W - 16, 16, true);
    // Offres
    this.offers.forEach((o, i) => {
      const ap = eob(clamp((t - i * .12) / .5));
      if (ap <= .01) return;
      const k = rank(o.card.r), cy = L.top + L.ch / 2 + Math.sin(t * 2 + i) * 4;
      if (k >= 2 && !marketBought(o.card)) radialGlow(g, o.x, cy, L.ch * .75 * ap, a => glowStyle(o.card.r, t, a), .35);
      g.save();
      g.translate(o.x, cy); g.scale(ap, ap);
      drawFront(g, o.card, -L.cw / 2, -L.ch / 2, L.cw, L.ch, t);
      if (o.soldT > 0) { // déjà achetée
        rr(g, -L.cw / 2, -L.ch / 2, L.cw, L.ch, 22 * L.cw / 240); g.fillStyle = `rgba(10,5,25,${.7 * o.soldT})`; g.fill();
        g.save(); g.rotate(-.25); g.scale(.6 + .4 * eob(o.soldT), .6 + .4 * eob(o.soldT));
        g.globalAlpha = o.soldT; g.font = font(800, 40 * L.cw / 240);
        otext(g, 'VENDUE', 0, 0, '#FFD24D', INKS, 7 * L.cw / 240);
        g.restore();
      } else if (count(o.card.id) === 0) badge(g, 'NOUVEAU', [77, 255, 176], [0, 194, 255], -L.cw / 2, -L.ch / 2, L.cw, t);
      g.restore();
      // Vendeur + exemplaires possédés
      g.globalAlpha = ap;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      fitFont(g, 'Vendu par ' + o.seller, 600, 14, L.cw);
      g.fillStyle = 'rgba(255,255,255,.6)'; g.fillText('Vendu par ' + o.seller, o.x, L.top + L.ch + 14);
      g.font = font(700, 13); g.fillStyle = count(o.card.id) ? 'rgba(255,255,255,.45)' : '#4DFFB0';
      g.fillText(count(o.card.id) ? `Tu en as déjà ${count(o.card.id)}` : 'Tu ne l\'as pas encore !', o.x, L.top + L.ch + 32);
      g.globalAlpha = 1;
      o.btn.draw(g, t);
    });
    // Bas
    this.back.draw(g, t);
    this.parts.draw(g);
  }
}
