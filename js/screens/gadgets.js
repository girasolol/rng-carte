'use strict';
// Écran gadgets : des améliorations à débloquer une fois pour toutes avec des MemeCoins.

class Gadgets {
  constructor() {
    this.t = 0; this.parts = new Particles(); this.L = {};
    this.back = new Btn('RETOUR', ...BTN.alt, () => game.go(new Home()));
    this.items = GADGETS.map(gd => ({
      gd,
      btn: new Btn('ACHETER', ...BTN.sell, () => this.press(gd), {
        onDisabled: () => game.toast('Pas assez de MemeCoins !', GOLD_L, true),
      }),
      hover: 0, flash: 0,
    }));
    this.slots = Math.max(GADGET_SLOTS, GADGETS.length);
  }
  lay() {
    const P = H > W * 1.1, L = this.L;
    L.P = P;
    L.top = P ? 190 : 150;
    L.gap = 16;
    L.pw = Math.min(680, W - 40);
    L.px = (W - L.pw) / 2;
    const avail = H - L.top - 110;
    L.ph = Math.min(140, (avail - (this.slots - 1) * L.gap) / this.slots);
    L.bw = P ? Math.min(190, L.pw * .36) : 210;
    this.items.forEach((it, i) => {
      const y = L.top + i * (L.ph + L.gap), owned = hasGadget(it.gd.id);
      it.btn.set(L.px + L.pw - L.bw - 20, y + L.ph / 2 - 26, L.bw, 52);
      // gadget passif (il marche tout seul) : le bouton montre son état au lieu de UTILISER
      it.btn.text = !owned ? 'ACHETER' : it.gd.id === 'reroll' ? `CARTOUCHES ${state.ammo}/${AMMO_MAX}` : it.gd.id === 'roulette' ? 'AU COMBAT' : 'UTILISER';
      it.btn.price = owned ? 0 : it.gd.price;
      it.btn.enabled = owned || canPay(it.gd.price);
      [it.btn.c1, it.btn.c2] = owned ? BTN.main : BTN.sell;
    });
    this.back.set(W / 2 - 120, H - 76, 240, 56);
  }
  press(gd) {
    if (hasGadget(gd.id)) { this.use(gd); return; }
    if (!buyGadget(gd)) return;
    const i = GADGETS.indexOf(gd), L = this.L, y = L.top + i * (L.ph + L.gap) + L.ph / 2;
    this.items[i].flash = 1;
    SFX.play('unlock');
    this.parts.burst(L.px + L.pw / 2, y, THEME.goldLight, 80, 120, 520, 'star');
    this.parts.burst(L.px + L.pw / 2, y, THEME.steelLight, 50, 140, 480, 'conf');
    this.parts.burst(L.px + L.pw / 2, y, THEME.goldLight, 50, 200, 700, 'spark');
    FX.ring(L.px + L.pw / 2, y, THEME.goldLight, L.pw * .7, .7, 12); FX.flash(THEME.goldLight, .35, .5); FX.shake(.4);
    BG.pulse(THEME.gold, .5);
    game.toast('Gadget débloqué : ' + gd.name + ' !', GOLD_L, true);
  }
  /** Ce que fait chaque gadget quand on clique sur UTILISER */
  use(gd) {
    if (gd.id === 'autospin') game.go(new AutoSpin());
    else if (gd.id === 'roulette') { game.toast("Elle s'utilise pendant un combat de boss !", GOLD_L); game.go(new Boss()); }
    else if (gd.id === 'reroll') game.toast(state.ammo < AMMO_MAX
      ? `Il s'utilise en ouvrant un booster • recharge dans ${reloadLeft()} booster${reloadLeft() > 1 ? 's' : ''}`
      : 'Chargé ! Tire sur une carte en ouvrant un booster', GOLD_L);
  }
  update(dt) {
    this.t += dt; this.lay();
    this.items.forEach((it, i) => {
      it.btn.update(dt);
      const y = this.L.top + i * (this.L.ph + this.L.gap);
      const over = ptr.x > this.L.px && ptr.x < this.L.px + this.L.pw && ptr.y > y && ptr.y < y + this.L.ph;
      it.hover = approach(it.hover, over ? 1 : 0, 10, dt);
      it.flash = Math.max(0, it.flash - dt * 1.5);
    });
    this.back.update(dt);
    this.parts.update(dt);
  }
  click(x, y) {
    if (this.back.click(x, y)) return;
    for (const it of this.items) if (it.btn.click(x, y)) return;
  }
  key(k) { if (k === 'Escape' || k === 'Backspace') game.go(new Home()); }
  draw(g) {
    const L = this.L, t = this.t, P = L.P;
    if (!L.pw) this.lay();
    g.font = font(800, P ? 44 : 42);
    const tg = g.createLinearGradient(0, 70, 0, 110);
    tg.addColorStop(0, '#FFFFFF'); tg.addColorStop(1, '#E8C27A');
    otext(g, 'GADGETS', 24, P ? 100 : 76, tg, INKS, 7, 'left');
    g.font = font(600, 16); g.fillStyle = 'rgba(255,255,255,.75)'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText('Des améliorations à débloquer une fois pour toutes.', 26, P ? 138 : 112);
    coinChip(g, W - 16, 16, true);
    for (let i = 0; i < this.slots; i++) {
      const ap = eob(clamp((t - i * .1) / .45));
      if (ap <= .01) continue;
      const y = L.top + i * (L.ph + L.gap);
      g.save();
      g.translate(W / 2, y + L.ph / 2); g.scale(ap, ap); g.translate(-W / 2, -y - L.ph / 2);
      if (i < this.items.length) this.drawItem(g, this.items[i], y);
      else this.drawEmpty(g, y);
      g.restore();
    }
    this.back.draw(g, t);
    this.parts.draw(g);
  }
  drawItem(g, it, y) {
    const L = this.L, t = this.t, owned = hasGadget(it.gd.id), x = L.px, hv = it.hover;
    if (owned || hv > .01) glowRR(g, x, y, L.pw, L.ph, 22, a => `rgba(214,162,64,${a})`, (owned ? .35 + .1 * Math.sin(t * 3) : 0) + .5 * hv + 1.5 * it.flash, 14);
    rr(g, x, y, L.pw, L.ph, 22);
    const pg = g.createLinearGradient(x, y, x + L.pw, y + L.ph);
    pg.addColorStop(0, owned ? 'rgba(42,36,24,.92)' : 'rgba(30,34,42,.92)'); pg.addColorStop(1, 'rgba(16,18,23,.92)');
    g.fillStyle = pg; g.fill();
    g.save(); g.clip(); // reflet qui passe sur le panneau
    const p = ((t * .3 + y * .001) % 1.6) - .3, bx = x - 100 + p * (L.pw + 200);
    const sh = g.createLinearGradient(bx - 60, y, bx + 60, y + L.ph);
    sh.addColorStop(0, 'rgba(255,240,200,0)'); sh.addColorStop(.5, `rgba(255,240,200,${.05 + .05 * hv})`); sh.addColorStop(1, 'rgba(255,240,200,0)');
    g.fillStyle = sh; g.fillRect(x, y, L.pw, L.ph);
    if (it.flash > 0) { g.fillStyle = `rgba(255,236,170,${it.flash * .5})`; g.fillRect(x, y, L.pw, L.ph); }
    g.restore();
    rr(g, x, y, L.pw, L.ph, 22);
    g.lineWidth = 2; g.strokeStyle = owned ? 'rgba(232,184,101,.8)' : `rgba(255,255,255,${.18 + .2 * hv})`; g.stroke();
    // icône : un petit booster qui tourne
    const is = L.ph - 30, ix = x + 16 + is / 2, iy = y + L.ph / 2;
    rr(g, x + 16, y + 15, is, is, 16); g.fillStyle = 'rgba(255,255,255,.05)'; g.fill();
    if (owned) radialGlow(g, ix, iy, is * .7, a => `rgba(214,162,64,${a})`, .25 + .1 * Math.sin(t * 2.5));
    if (it.gd.id === 'autospin') {
      g.save(); g.translate(ix, iy);
      g.rotate(owned ? t * 1.4 : 0);
      g.setLineDash([8, 6]); g.lineWidth = 3; g.lineCap = 'round'; g.strokeStyle = GOLD_L;
      g.beginPath(); g.arc(0, 0, is * .42, 0, Math.PI * 2); g.stroke();
      g.restore();
      drawPack(g, ix, iy, is * .42, is * .6, t, owned);
    } else if (it.gd.id === 'roulette') { // barillet de revolver
      cylinder(g, ix, iy, is * .36, owned ? t * .9 : 0, owned);
    } else if (it.gd.id === 'reroll') { // viseur + 3 cartouches
      crosshair(g, ix, iy - is * .1, is * .26, owned ? 1 : .55, owned ? t : 0);
      for (let k = 0; k < AMMO_MAX; k++) shell(g, ix + (k - 1) * 14, iy + is * .3, .75, !owned || k < state.ammo);
    }
    // texte
    const tx = x + 32 + is, tw = L.pw - (tx - x) - L.bw - 36;
    fitFont(g, it.gd.name, 800, 24, tw);
    g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(it.gd.name, tx, y + 28);
    if (owned) {
      const nw = g.measureText(it.gd.name).width;
      g.font = font(800, 13); g.fillStyle = GOLD_TXT;
      g.fillText('DÉBLOQUÉ', tx + nw + 12, y + 29);
    }
    paragraph(g, it.gd.desc, tx, y + 46, tw, L.ph - 56, 15, 'rgba(255,255,255,.65)');
    it.btn.draw(g, t);
  }
  drawEmpty(g, y) {
    const L = this.L, x = L.px;
    g.save();
    rr(g, x, y, L.pw, L.ph, 22); g.fillStyle = 'rgba(22,25,31,.5)'; g.fill();
    g.setLineDash([10, 8]); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.14)'; g.stroke();
    g.restore();
    g.font = font(800, 34); g.fillStyle = `rgba(255,255,255,${.12 + .06 * Math.sin(this.t * 2)})`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('?', x + 16 + (L.ph - 30) / 2, y + L.ph / 2);
    g.font = font(700, 18); g.fillStyle = 'rgba(255,255,255,.35)'; g.textAlign = 'left';
    g.fillText('Bientôt…', x + 32 + L.ph - 30, y + L.ph / 2);
  }
}
