'use strict';
// Le chef d'orchestre : écran actuel, fondus, pièces qui volent, messages.

const game = {
  screen: null, next: null, fade: 0, fd: 0, t: 0, cursor: false,
  coinsShown: state.coins, coinPop: 0, coinTarget: { x: 40, y: 40 }, flyers: [], toasts: [],
  go(s) { if (this.next) return; this.next = s; this.fd = 1; },
  update(dt) {
    dt = Math.min(dt, .05);
    this.t += dt; this.cursor = false;
    BG.update(dt);
    if (this.fd === 1) { this.fade += dt / .22; if (this.fade >= 1) { this.fade = 1; this.screen = this.next; this.next = null; this.fd = -1; } }
    else if (this.fd === -1) { this.fade -= dt / .22; if (this.fade <= 0) { this.fade = 0; this.fd = 0; } }
    this.screen.update(dt);
    for (const f of this.flyers) {
      f.t += dt;
      if (!f.landed && f.t >= f.delay + f.dur) { f.landed = true; this.coinsShown += f.value; this.coinPop = 1; }
    }
    this.flyers = this.flyers.filter(f => !f.landed);
    if (!this.flyers.length) {
      const d = state.coins - this.coinsShown;
      this.coinsShown = Math.abs(d) < .5 ? state.coins : this.coinsShown + d * Math.min(1, dt * 8);
    }
    const inf = isInfinite(); // fin du code « Big Yahu »
    if (this.wasInf && !inf) this.toast('Fin des MemeCoins infinis…', GOLD_TXT);
    this.wasInf = inf;
    this.coinPop = Math.max(0, this.coinPop - dt * 3);
    for (const t of this.toasts) t.t += dt;
    this.toasts = this.toasts.filter(t => t.t < 2.4);
    cv.style.cursor = this.cursor ? 'pointer' : 'default';
  },
  draw(g) {
    BG.draw(g, this.t);
    this.screen.draw(g);
    this.drawFlyers(g);
    this.drawToasts(g);
    if (this.fade > 0) { g.fillStyle = `rgba(6,7,9,${this.fade})`; g.fillRect(0, 0, W, H); }
  },
  click(x, y) { if (!this.fd) this.screen.click(x, y); },
  drag(dy) { if (!this.fd && this.screen.drag) this.screen.drag(dy); },
  key(k) { if (!this.fd && this.screen.key) this.screen.key(k); },
  flyCoins(x, y, amount) {
    const n = Math.max(1, Math.min(14, Math.round(3 + amount / 25)));
    for (let i = 0; i < n; i++) {
      this.flyers.push({ x0: x + (Math.random() - .5) * 50, y0: y + (Math.random() - .5) * 50, t: 0, delay: i * .05,
        dur: .65 + Math.random() * .2, value: amount / n, landed: false, side: (Math.random() - .5) * 220 });
    }
  },
  drawFlyers(g) {
    for (const f of this.flyers) {
      if (f.t < f.delay) continue;
      const p = clamp((f.t - f.delay) / f.dur), e = eio(p);
      const tx = this.coinTarget.x, ty = this.coinTarget.y;
      const mx = (f.x0 + tx) / 2 + f.side, my = Math.min(f.y0, ty) - 120;
      const x = (1 - e) * (1 - e) * f.x0 + 2 * (1 - e) * e * mx + e * e * tx;
      const y = (1 - e) * (1 - e) * f.y0 + 2 * (1 - e) * e * my + e * e * ty;
      radialGlow(g, x, y, 22, a => `rgba(255,210,77,${a})`, .5);
      coin(g, x, y, 12 * (1 + .35 * Math.sin(p * Math.PI)));
    }
  },
  toast(msg, col = '#ffffff') { this.toasts.push({ msg, col, t: 0 }); },
  drawToasts(g) {
    this.toasts.forEach((t, i) => {
      const a = Math.min(1, t.t * 5) * (1 - clamp((t.t - 1.9) / .5));
      const y = H * .5 - i * 60 - eoc(clamp(t.t * 4)) * 20;
      g.save(); g.globalAlpha = a;
      g.font = font(800, 21);
      const tw = g.measureText(t.msg).width + 44;
      rr(g, W / 2 - tw / 2, y - 24, tw, 48, 24); g.fillStyle = PANEL; g.fill();
      g.lineWidth = 2; g.strokeStyle = t.col; g.stroke();
      g.fillStyle = t.col; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(t.msg, W / 2, y + 2);
      g.restore();
    });
  },
};
