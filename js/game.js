'use strict';
// Le chef d'orchestre : écran actuel, transitions, pièces qui volent, messages, bouton du son.

const FADE = .3; // durée d'une moitié de transition (secondes)

const game = {
  screen: null, next: null, fade: 0, fd: 0, t: 0, cursor: false,
  coinsShown: state.coins, coinPop: 0, coinTarget: { x: 40, y: 40 }, chipBox: null, flyers: [], toasts: [], coinChain: 0,
  parts: new Particles(), sound: { x: 0, y: 0, r: 21, hover: 0, pop: 0 },
  go(s) {
    if (this.next) return;
    this.next = s; this.fd = 1;
    SFX.play('whoosh');
  },
  update(dt) {
    dt = Math.min(dt, .05);
    const sdt = FX.update(dt); // pendant un ralenti, l'écran reçoit un dt plus petit
    this.t += dt; this.cursor = false;
    BG.update(dt);
    if (this.fd === 1) {
      this.fade += dt / FADE;
      if (this.fade >= 1) {
        this.fade = 1; this.screen = this.next; this.next = null; this.fd = -1;
        if (!(this.screen instanceof Opening)) flushMsgs();
        BG.mood(null);
        Music.mood(this.screen instanceof Boss ? 'boss' : this.screen instanceof Advent ? 'xmas' : this.screen instanceof CodeReveal ? 'hush' : 'calm');
      }
    } else if (this.fd === -1) { this.fade -= dt / FADE; if (this.fade <= 0) { this.fade = 0; this.fd = 0; } }
    this.screen.update(sdt);
    for (const f of this.flyers) {
      f.t += dt;
      if (!f.landed && f.t >= f.delay + f.dur) {
        f.landed = true; this.coinsShown += f.value; this.coinPop = Math.min(1.3, this.coinPop + .45);
        SFX.play('coin', this.coinChain++);
        this.parts.burst(this.coinTarget.x, this.coinTarget.y, GOLD, 5, 60, 220, 'spark');
      }
    }
    this.flyers = this.flyers.filter(f => !f.landed);
    if (!this.flyers.length) {
      this.coinChain = 0;
      const d = state.coins - this.coinsShown;
      this.coinsShown = Math.abs(d) < .5 ? state.coins : this.coinsShown + d * Math.min(1, dt * 8);
    }
    const inf = isInfinite(); // fin du code « Mc Pao »
    if (this.wasInf && !inf) this.toast('Fin des MemeCoins infinis…', GOLD_TXT);
    this.wasInf = inf;
    this.coinPop = Math.max(0, this.coinPop - dt * 2.5);
    for (const t of this.toasts) t.t += dt;
    this.toasts = this.toasts.filter(t => t.t < 2.6);
    this.parts.update(dt);
    // bouton du son : collé à la pastille des MemeCoins
    const S = this.sound, c = this.chipBox;
    if (c && c.right && H > W * 1.1) { S.x = c.x + c.w - S.r; S.y = c.y + c.h + 10 + S.r; } // portrait : sous la pastille
    else if (c) { S.x = c.right ? c.x - 12 - S.r : c.x + c.w + 12 + S.r; S.y = c.y + c.h / 2; }
    else { S.x = W - 16 - S.r; S.y = 16 + S.r; } // écran sans pastille (animations des codes) : en haut à droite
    const over = Math.hypot(ptr.x - S.x, ptr.y - S.y) < S.r + 4;
    S.hover = approach(S.hover, over ? 1 : 0, 12, dt);
    S.pop = Math.max(0, S.pop - dt * 4);
    if (over) this.cursor = true;
    cv.style.cursor = this.cursor ? 'pointer' : 'default';
  },
  draw(g) {
    BG.draw(g, this.t);
    g.save();
    FX.apply(g);
    this.chipBox = null; // l'écran la redonne s'il dessine la pastille des MemeCoins
    this.screen.draw(g);
    FX.drawRings(g);
    g.restore();
    this.parts.draw(g);
    this.drawFlyers(g);
    this.drawSound(g);
    this.drawToasts(g);
    FX.drawOverlay(g);
    if (this.fade > 0) this.drawWipe(g);
  },
  click(x, y) {
    if (this.fd) return;
    const S = this.sound;
    if (Math.hypot(x - S.x, y - S.y) < S.r + 4) { this.toggleSound(); return; }
    this.screen.click(x, y);
  },
  toggleSound() {
    const m = Sound.toggle();
    this.sound.pop = 1;
    SFX.play('toggle');
    this.toast(['Son + musique activés', 'Musique coupée', 'Son coupé'][m], m === 2 ? STEEL_L : GOLD_L, true);
  },
  drag(dy) { if (!this.fd && this.screen.drag) this.screen.drag(dy); },
  key(k) {
    if (k === 's' || k === 'S') { this.toggleSound(); return; }
    if (!this.fd && this.screen.key) this.screen.key(k);
  },
  /** Volet diagonal : un rideau anthracite bordé d'or traverse l'écran, avec le Σ au milieu */
  drawWipe(g) {
    const e = eio(this.fade), s = H * .45;
    // en entrant (fd = 1) le rideau arrive par la droite, en sortant il continue vers la gauche
    const lead = this.fd === 1; // le bord lumineux est à gauche du rideau (entrée) ou à droite (sortie)
    const edge = lead ? lerp(W + s, -s, e) : lerp(-s, W + s, e);
    g.save();
    g.beginPath();
    if (lead) { g.moveTo(edge, 0); g.lineTo(W + s, 0); g.lineTo(W + s, H); g.lineTo(edge - s, H); }
    else { g.moveTo(-s, 0); g.lineTo(edge, 0); g.lineTo(edge - s, H); g.lineTo(-s, H); }
    g.closePath();
    const gr = g.createLinearGradient(0, 0, W, H);
    gr.addColorStop(0, '#16191F'); gr.addColorStop(1, '#08090C');
    g.fillStyle = gr; g.fill();
    g.clip();
    g.globalAlpha = clamp((this.fade - .55) / .45);
    radialGlow(g, W / 2, H / 2, 160, a => `rgba(214,162,64,${a})`, .35);
    g.font = font(800, 110); otext(g, 'Σ', W / 2, H / 2 + 6, goldMetal(g, H / 2 - 50, H / 2 + 50), INKS, 8);
    g.restore();
    // bord doré lumineux
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';
    for (const [lw, a] of [[26, .08], [10, .25], [3, .9]]) {
      g.lineWidth = lw; g.strokeStyle = `rgba(244,216,150,${a})`;
      g.beginPath(); g.moveTo(edge, 0); g.lineTo(edge - s, H); g.stroke();
    }
    g.restore();
  },
  flyCoins(x, y, amount) {
    const n = Math.max(1, Math.min(16, Math.round(3 + amount / 25)));
    for (let i = 0; i < n; i++) {
      this.flyers.push({ x0: x + (Math.random() - .5) * 50, y0: y + (Math.random() - .5) * 50, t: 0, delay: i * .045,
        dur: .6 + Math.random() * .25, value: amount / n, landed: false, side: (Math.random() - .5) * 260, spin: Math.random() * 6 });
    }
    SFX.play('cash');
  },
  drawFlyers(g) {
    for (const f of this.flyers) {
      if (f.t < f.delay) continue;
      const p = clamp((f.t - f.delay) / f.dur), e = eio(p);
      const tx = this.coinTarget.x, ty = this.coinTarget.y;
      const mx = (f.x0 + tx) / 2 + f.side, my = Math.min(f.y0, ty) - 140;
      const bez = k => (1 - k) * (1 - k);
      const x = bez(e) * f.x0 + 2 * (1 - e) * e * mx + e * e * tx;
      const y = bez(e) * f.y0 + 2 * (1 - e) * e * my + e * e * ty;
      // traînée dorée
      const e2 = Math.max(0, e - .08);
      const x2 = bez(e2) * f.x0 + 2 * (1 - e2) * e2 * mx + e2 * e2 * tx, y2 = bez(e2) * f.y0 + 2 * (1 - e2) * e2 * my + e2 * e2 * ty;
      g.save(); g.globalCompositeOperation = 'lighter';
      g.lineCap = 'round'; g.lineWidth = 8; g.strokeStyle = 'rgba(255,200,60,.25)';
      g.beginPath(); g.moveTo(x2, y2); g.lineTo(x, y); g.stroke();
      g.restore();
      radialGlow(g, x, y, 24, a => `rgba(255,210,77,${a})`, .5);
      g.save(); g.translate(x, y); g.scale(Math.cos(f.spin + f.t * 14) || .05, 1);
      coin(g, 0, 0, 12 * (1 + .35 * Math.sin(p * Math.PI)));
      g.restore();
    }
  },
  /** Petit message. quiet = pas de son (le son a déjà été joué) */
  toast(msg, col = '#ffffff', quiet = false) {
    this.toasts = this.toasts.filter(t => t.msg !== msg); // pas deux fois le même message empilé
    this.toasts.push({ msg, col, t: 0 });
    if (!quiet) SFX.play('toast');
  },
  drawToasts(g) {
    const n = this.toasts.length;
    this.toasts.forEach((t, i) => {
      const a = Math.min(1, t.t * 6) * (1 - clamp((t.t - 2.1) / .5));
      const y = H * .5 - (n - 1 - i) * 60 - (1 - eob(clamp(t.t * 3.5))) * 40;
      g.save(); g.globalAlpha = a;
      g.font = font(800, 21);
      const tw = g.measureText(t.msg).width + 50, sc = lerp(.7, 1, eob(clamp(t.t * 4)));
      g.translate(W / 2, y); g.scale(sc, sc);
      const col = t.col;
      glowRR(g, -tw / 2, -24, tw, 48, 24, al => col.startsWith('#') ? hexA(col, al) : col, .5, 12);
      rr(g, -tw / 2, -24, tw, 48, 24); g.fillStyle = 'rgba(14,16,21,.94)'; g.fill();
      g.save(); g.clip();
      const p = clamp(t.t / .7), bx = -tw / 2 - 60 + p * (tw + 120);
      const sh = g.createLinearGradient(bx - 40, 0, bx + 40, 0);
      sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(.5, 'rgba(255,255,255,.18)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = sh; g.fillRect(-tw / 2, -24, tw, 48);
      g.restore();
      g.lineWidth = 2; g.strokeStyle = col; g.stroke();
      g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(t.msg, 0, 2);
      g.restore();
    });
  },
  /** Bouton rond du son : haut-parleur (+ note de musique), barré quand c'est coupé */
  drawSound(g) {
    const S = this.sound, m = Sound.mode, t = this.t;
    const sc = 1 + .08 * S.hover + .25 * eob(1 - S.pop) * S.pop;
    g.save();
    g.translate(S.x, S.y); g.scale(sc, sc);
    if (m === 0) radialGlow(g, 0, 0, S.r * 1.8, a => `rgba(214,162,64,${a})`, .15 + .1 * S.hover);
    g.beginPath(); g.arc(0, 0, S.r, 0, Math.PI * 2); g.fillStyle = PANEL; g.fill();
    g.lineWidth = 2; g.strokeStyle = m === 2 ? 'rgba(255,255,255,.2)' : `rgba(232,184,101,${.5 + .4 * S.hover})`; g.stroke();
    const col = m === 2 ? '#7E8594' : GOLD_L;
    g.fillStyle = col; g.strokeStyle = col; g.lineWidth = 2; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); // haut-parleur
    g.moveTo(-9, -4); g.lineTo(-5, -4); g.lineTo(1, -9); g.lineTo(1, 9); g.lineTo(-5, 4); g.lineTo(-9, 4); g.closePath(); g.fill();
    if (m === 2) {
      g.beginPath(); g.moveTo(5, -5); g.lineTo(12, 5); g.moveTo(12, -5); g.lineTo(5, 5); g.stroke();
    } else {
      const w = 1 + .15 * Math.sin(t * 6);
      g.beginPath(); g.arc(1, 0, 6 * w, -.8, .8); g.stroke();
      g.beginPath(); g.arc(1, 0, 11 * w, -.8, .8); g.globalAlpha = m === 0 ? 1 : .35; g.stroke(); g.globalAlpha = 1;
      if (m === 1) { // musique coupée : petite note barrée
        g.lineWidth = 1.6; g.strokeStyle = '#FF7A7A';
        g.beginPath(); g.moveTo(-12, -12); g.lineTo(12, 12); g.stroke();
      }
    }
    g.restore();
  },
};
/** '#RRGGBB' -> 'rgba(r,g,b,a)' */
function hexA(h, a) {
  const n = parseInt(h.slice(1, 7), 16);
  return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
}
