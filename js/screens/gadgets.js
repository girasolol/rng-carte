'use strict';
// Écran gadgets : des améliorations à débloquer une fois pour toutes avec des MemeCoins.
// La liste défile (molette / glisser). Les réglages des gadgets sont dans data.js.

class Gadgets {
  constructor() {
    this.t = 0; this.parts = new Particles(); this.L = {}; this.scroll = 0; this.target = 0;
    this.back = new Btn('RETOUR', ...BTN.alt, () => game.go(new Home()));
    this.items = GADGETS.map(gd => ({
      gd,
      btn: new Btn('ACHETER', ...BTN.sell, () => this.press(gd), {
        onDisabled: () => this.disabledMsg(gd),
      }),
      hover: 0, flash: 0,
    }));
  }
  disabledMsg(gd) {
    if (!hasGadget(gd.id)) game.toast('Pas assez de MemeCoins !', GOLD_L, true);
    else if (gd.id === 'press') game.toast(`Prochain Booster Doré dans ${fmtLong(pressLeft())}`, GOLD_L, true);
    else if (gd.id === 'printer') game.toast('L\'imprimante est vide… reviens plus tard !', GOLD_L, true);
  }
  lay() {
    const P = H > W * 1.1, L = this.L;
    L.P = P;
    L.top = P ? 190 : 150; L.bot = H - 100;
    L.gap = 14;
    L.pw = Math.min(700, W - 32);
    L.px = (W - L.pw) / 2;
    L.ph = P ? 150 : 124;
    L.bw = P ? Math.min(190, L.pw * .36) : 220;
    L.maxScroll = Math.max(0, this.items.length * (L.ph + L.gap) - (L.bot - L.top) + 10);
    this.items.forEach((it, i) => {
      const y = this.itemY(i), owned = hasGadget(it.gd.id), id = it.gd.id;
      it.btn.set(L.px + L.pw - L.bw - 18, y + L.ph / 2 - 26, L.bw, 52);
      it.btn.icon = undefined; it.btn.price = 0; it.btn.enabled = true;
      if (!owned) { it.btn.text = 'ACHETER'; it.btn.price = it.gd.price; it.btn.enabled = canPay(it.gd.price); }
      // gadget passif (il marche tout seul) : le bouton montre son état au lieu de UTILISER
      else if (id === 'reroll') it.btn.text = `CARTOUCHES ${state.ammo}/${AMMO_MAX}`;
      else if (id === 'roulette') it.btn.text = 'AU COMBAT';
      else if (id === 'printer') { const n = printerStock(); it.btn.text = 'RÉCOLTER'; it.btn.price = n; it.btn.enabled = n >= 1; }
      else if (id === 'press') { const ms = pressLeft(); it.btn.text = ms > 0 ? fmtLong(ms) : 'OUVRIR'; it.btn.enabled = ms <= 0; it.btn.icon = ms > 0 ? '' : 'play'; }
      else if (it.gd.passive) { it.btn.text = 'ACTIF'; }
      else it.btn.text = 'UTILISER';
      [it.btn.c1, it.btn.c2] = owned ? BTN.main : BTN.sell;
      it.btn.visible = y + L.ph > L.top && y < L.bot; // hors de la zone visible : pas cliquable
    });
    this.back.set(W / 2 - 120, H - 76, 240, 56);
  }
  itemY(i) { return this.L.top + i * (this.L.ph + this.L.gap) - this.scroll; }
  press(gd) {
    if (hasGadget(gd.id)) { this.use(gd); return; }
    if (!buyGadget(gd)) return;
    const i = GADGETS.indexOf(gd), L = this.L, y = this.itemY(i) + L.ph / 2;
    this.items[i].flash = 1;
    SFX.play('unlock');
    this.parts.burst(L.px + L.pw / 2, y, THEME.goldLight, 80, 120, 520, 'star');
    this.parts.burst(L.px + L.pw / 2, y, THEME.steelLight, 50, 140, 480, 'conf');
    this.parts.burst(L.px + L.pw / 2, y, THEME.goldLight, 50, 200, 700, 'spark');
    FX.ring(L.px + L.pw / 2, y, THEME.goldLight, L.pw * .7, .7, 12); FX.flash(THEME.goldLight, .35, .5); FX.shake(.4);
    BG.pulse(THEME.gold, .5);
    if (gd.price >= 25000) { FX.slowmo(.4, .4); SFX.play('reveal', 4); } // gros gadget : grosse fête
    game.toast('Gadget débloqué : ' + gd.name + ' !', GOLD_L, true);
  }
  /** Ce que fait chaque gadget quand on clique sur son bouton une fois acheté */
  use(gd) {
    const i = GADGETS.indexOf(gd), it = this.items[i], b = it.btn, bx = b.x + b.w / 2, by = b.y + b.h / 2;
    if (gd.id === 'autospin') game.go(new AutoSpin());
    else if (gd.id === 'roulette') { game.toast("Elle s'utilise pendant un combat de boss !", GOLD_L); game.go(new Boss()); }
    else if (gd.id === 'reroll') game.toast(state.ammo < AMMO_MAX
      ? `Il s'utilise en ouvrant un booster • recharge dans ${reloadLeft()} booster${reloadLeft() > 1 ? 's' : ''}`
      : 'Chargé ! Tire sur une carte en ouvrant un booster', GOLD_L);
    else if (gd.id === 'printer') {
      const n = collectPrinter();
      if (!n) return;
      SFX.play('printer'); it.flash = 1;
      game.flyCoins(bx, by, n);
      this.parts.burst(bx, by, GOLD, 40, 100, 380, 'star'); this.parts.burst(bx, by, null, 20, 120, 380, 'coin');
      game.toast(`+${fmtNum(n)} MemeCoins imprimés !`, '#FFE58A', true);
    } else if (gd.id === 'press') {
      const res = usePress();
      if (!res) return;
      SFX.play('unlock'); FX.flash(THEME.goldLight, .4, .4);
      game.go(new Opening(res, { pack: 'gold', back: () => new Gadgets() }));
    } else {
      it.flash = .6; SFX.play('sparkle');
      game.toast(gd.name + ' : actif pour toujours !', GOLD_L, true);
    }
  }
  update(dt) {
    this.t += dt; this.lay();
    this.scroll = approach(this.scroll, this.target, 14, dt);
    const L = this.L;
    this.items.forEach((it, i) => {
      it.btn.update(dt);
      const y = this.itemY(i);
      const over = ptr.y > L.top && ptr.y < L.bot && ptr.x > L.px && ptr.x < L.px + L.pw && ptr.y > y && ptr.y < y + L.ph;
      it.hover = approach(it.hover, over ? 1 : 0, 10, dt);
      it.flash = Math.max(0, it.flash - dt * 1.5);
    });
    // l'imprimante crache des pièces de temps en temps
    const pi = GADGETS.findIndex(gd => gd.id === 'printer');
    if (pi >= 0 && hasGadget('printer') && Math.random() < dt * 1.5) {
      const y = this.itemY(pi) + L.ph / 2, x = L.px + 16 + Math.min(L.ph - 30, 110) / 2;
      if (y > L.top && y < L.bot) this.parts.emit(x, y - 10, (Math.random() - .5) * 60, -160, null, 'coin');
    }
    this.back.update(dt);
    this.parts.update(dt);
  }
  click(x, y) {
    if (this.back.click(x, y)) return;
    if (y < this.L.top || y > this.L.bot) return;
    for (const it of this.items) if (it.btn.click(x, y)) return;
  }
  drag(dy) { this.target = clamp(this.target - dy, 0, this.L.maxScroll); this.scroll = this.target; }
  key(k) { if (k === 'Escape' || k === 'Backspace') game.go(new Home()); }
  draw(g) {
    const L = this.L, t = this.t, P = L.P;
    if (!L.pw) this.lay();
    g.font = font(800, P ? 44 : 42);
    const tg = g.createLinearGradient(0, 70, 0, 110);
    tg.addColorStop(0, '#FFFFFF'); tg.addColorStop(1, '#E8C27A');
    otext(g, 'GADGETS', 24, P ? 100 : 76, tg, INKS, 7, 'left');
    g.font = font(600, 16); g.fillStyle = 'rgba(255,255,255,.75)'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(P ? `${state.gadgets.length}/${GADGETS.length} débloqués, pour toujours.` : `Des améliorations à débloquer une fois pour toutes.  ${state.gadgets.length}/${GADGETS.length} débloqués`, 26, P ? 138 : 112);
    coinChip(g, W - 16, P ? 66 : 16, true);
    g.save();
    g.beginPath(); g.rect(0, L.top - 14, W, L.bot - L.top + 14); g.clip();
    this.items.forEach((it, i) => {
      const ap = eob(clamp((t - i * .07) / .45));
      const y = this.itemY(i);
      if (ap <= .01 || y > L.bot || y + L.ph < L.top - 14) return;
      g.save();
      g.translate(W / 2, y + L.ph / 2); g.scale(ap, ap); g.translate(-W / 2, -y - L.ph / 2);
      this.drawItem(g, it, y);
      g.restore();
    });
    g.restore();
    if (L.maxScroll > 0) { // barre de défilement
      const vh = L.bot - L.top, th = vh * vh / (vh + L.maxScroll), ty = L.top + (vh - th) * (this.scroll / L.maxScroll);
      rr(g, Math.min(W - 10, L.px + L.pw + 6), ty, 5, th, 3); g.fillStyle = 'rgba(232,184,101,.4)'; g.fill();
    }
    this.back.draw(g, t);
    this.parts.draw(g);
  }
  drawItem(g, it, y) {
    const L = this.L, t = this.t, owned = hasGadget(it.gd.id), x = L.px, hv = it.hover, big = it.gd.price >= 25000;
    const gcol = big ? (a => hsl(.1 + .04 * Math.sin(t * 2), 90, 62, a)) : (a => `rgba(214,162,64,${a})`);
    if (owned || hv > .01 || big) glowRR(g, x, y, L.pw, L.ph, 22, gcol, (owned ? .35 + .1 * Math.sin(t * 3) : big ? .2 + .1 * Math.sin(t * 2) : 0) + .5 * hv + 1.5 * it.flash, 14);
    rr(g, x, y, L.pw, L.ph, 22);
    const pg = g.createLinearGradient(x, y, x + L.pw, y + L.ph);
    pg.addColorStop(0, owned ? 'rgba(42,36,24,.92)' : big ? 'rgba(40,32,22,.92)' : 'rgba(30,34,42,.92)'); pg.addColorStop(1, 'rgba(16,18,23,.92)');
    g.fillStyle = pg; g.fill();
    g.save(); g.clip(); // reflet qui passe sur le panneau
    const p = ((t * .3 + y * .001) % 1.6) - .3, bx = x - 100 + p * (L.pw + 200);
    const sh = g.createLinearGradient(bx - 60, y, bx + 60, y + L.ph);
    sh.addColorStop(0, 'rgba(255,240,200,0)'); sh.addColorStop(.5, `rgba(255,240,200,${.05 + .05 * hv})`); sh.addColorStop(1, 'rgba(255,240,200,0)');
    g.fillStyle = sh; g.fillRect(x, y, L.pw, L.ph);
    if (it.flash > 0) { g.fillStyle = `rgba(255,236,170,${it.flash * .5})`; g.fillRect(x, y, L.pw, L.ph); }
    g.restore();
    rr(g, x, y, L.pw, L.ph, 22);
    g.lineWidth = 2; g.strokeStyle = owned ? 'rgba(232,184,101,.8)' : big ? 'rgba(255,190,90,.45)' : `rgba(255,255,255,${.18 + .2 * hv})`; g.stroke();
    // icône
    const is = Math.min(L.ph - 30, 110), ix = x + 16 + is / 2, iy = y + L.ph / 2;
    rr(g, x + 16, iy - is / 2, is, is, 16); g.fillStyle = 'rgba(255,255,255,.05)'; g.fill();
    if (owned) radialGlow(g, ix, iy, is * .7, a => `rgba(214,162,64,${a})`, .25 + .1 * Math.sin(t * 2.5));
    gadgetIcon(g, it.gd.id, ix, iy, is, t, owned);
    // texte
    const tx = x + 32 + is, tw = L.pw - (tx - x) - L.bw - 36;
    fitFont(g, it.gd.name, 800, 23, tw);
    g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(it.gd.name, tx, y + 26);
    // étiquette posée sur le bord du cadre (comme ça le nom garde toute la place)
    if (owned) pillTxt(g, 'DÉBLOQUÉ', x + L.pw - 70, y, 12, GOLD_TXT);
    else if (big) pillTxt(g, 'LÉGENDAIRE', x + L.pw - 76, y, 12, '#FFB36B');
    let desc = it.gd.desc;
    if (owned && it.gd.id === 'printer') desc = `Stock : ${fmtNum(printerStock())} / ${fmtNum(PRINTER_RATE * PRINTER_CAP)} MemeCoins (${fmtNum(PRINTER_RATE)} par heure). Pense à récolter !`;
    paragraph(g, desc, tx, y + 44, tw, L.ph - 52, 15, 'rgba(255,255,255,.65)');
    it.btn.draw(g, t);
  }
}

/** L'icône de chaque gadget (centrée sur ix, iy, taille is) */
function gadgetIcon(g, id, ix, iy, is, t, owned) {
  const r = is / 2;
  if (id === 'autospin') {
    g.save(); g.translate(ix, iy);
    g.rotate(owned ? t * 1.4 : 0);
    g.setLineDash([8, 6]); g.lineWidth = 3; g.lineCap = 'round'; g.strokeStyle = GOLD_L;
    g.beginPath(); g.arc(0, 0, is * .42, 0, Math.PI * 2); g.stroke();
    g.restore();
    drawPack(g, ix, iy, is * .42, is * .6, t, owned);
  } else if (id === 'roulette') { // barillet de revolver
    cylinder(g, ix, iy, is * .36, owned ? t * .9 : 0, owned);
  } else if (id === 'reroll') { // viseur + 3 cartouches
    crosshair(g, ix, iy - is * .1, is * .26, owned ? 1 : .55, owned ? t : 0);
    for (let k = 0; k < AMMO_MAX; k++) shell(g, ix + (k - 1) * 14, iy + is * .3, .75, !owned || k < state.ammo);
  } else if (id === 'printer') { // imprimante qui sort un billet
    const out = owned ? (t * .6) % 1 : .3;
    g.save(); g.translate(ix, iy);
    rr(g, -r * .55, -r * .05 - r * .5 * out, r * 1.1, r * .55, 4); g.fillStyle = '#E8F5D8'; g.fill(); // billet
    g.fillStyle = '#6FB04A'; g.font = font(800, r * .3); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('M', 0, r * .2 - r * .5 * out);
    rr(g, -r * .75, -r * .2, r * 1.5, r * .7, 8); g.fillStyle = '#3A3F4C'; g.fill(); // corps
    rr(g, -r * .75, -r * .2, r * 1.5, r * .2, 8); g.fillStyle = '#5A6070'; g.fill();
    rr(g, -r * .6, r * .35, r * 1.2, r * .25, 4); g.fillStyle = '#2A2E38'; g.fill();
    g.fillStyle = owned ? (Math.sin(t * 6) > 0 ? '#5BE38F' : '#2E7D4F') : '#555'; g.beginPath(); g.arc(r * .55, r * .05, r * .07, 0, 6.283); g.fill();
    g.restore();
  } else if (id === 'shield') { // bouclier avec un Σ
    g.save(); g.translate(ix, iy);
    g.beginPath(); g.moveTo(0, -r * .75); g.lineTo(r * .62, -r * .5); g.quadraticCurveTo(r * .6, r * .4, 0, r * .8); g.quadraticCurveTo(-r * .6, r * .4, -r * .62, -r * .5); g.closePath();
    const sg = g.createLinearGradient(0, -r, 0, r); sg.addColorStop(0, '#C3CAD6'); sg.addColorStop(1, '#4A5262');
    g.fillStyle = sg; g.fill(); g.lineWidth = 3; g.strokeStyle = goldMetal(g, -r, r); g.stroke();
    if (owned) { g.save(); g.clip(); const p = (t * .5) % 1.5 - .25; g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-r + p * r * 2, -r, r * .3, r * 2); g.restore(); }
    g.font = font(800, r * .8); otext(g, 'Σ', 0, r * .05, goldMetal(g, -r * .4, r * .4), INKS, 3);
    g.restore();
  } else if (id === 'clover') { // trèfle à 4 feuilles
    g.save(); g.translate(ix, iy); g.rotate(owned ? Math.sin(t) * .15 : 0);
    g.strokeStyle = '#1E7A46'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(r * .2, r * .5, r * .1, r * .8); g.stroke();
    for (let k = 0; k < 4; k++) {
      g.save(); g.rotate(k * Math.PI / 2 + Math.PI / 4);
      g.translate(0, -r * .34); g.rotate(Math.PI); // feuille en forme de cœur, pointe vers le centre
      heartPath(g, 0, 0, r * .3);
      const lg = g.createLinearGradient(0, -r * .3, 0, r * .3); lg.addColorStop(0, '#7CE36A'); lg.addColorStop(1, '#1E7A46');
      g.fillStyle = lg; g.fill(); g.lineWidth = 2; g.strokeStyle = owned ? GOLD_L : 'rgba(255,255,255,.3)'; g.stroke();
      g.restore();
    }
    g.font = font(800, r * .3); otext(g, '67', 0, 1, '#FFF1CC', INKS, 3);
    g.restore();
  } else if (id === 'press') { // booster doré
    drawSpecialPack(g, 'gold', ix, iy, is * .5, is * .72, t, owned ? Math.sin(t) * .5 : 0);
  } else if (id === 'crown') { // couronne qui brille
    g.save(); g.translate(ix, iy + (owned ? Math.sin(t * 2) * 3 : 0));
    if (owned) rays(g, 0, 0, r * 1.1, t * .4, a => `rgba(255,220,120,${a})`, .3, 10);
    g.beginPath(); g.moveTo(-r * .62, r * .35); g.lineTo(-r * .7, -r * .35); g.lineTo(-r * .3, 0); g.lineTo(0, -r * .55); g.lineTo(r * .3, 0); g.lineTo(r * .7, -r * .35); g.lineTo(r * .62, r * .35); g.closePath();
    g.fillStyle = goldMetal(g, -r * .55, r * .35); g.fill(); g.lineWidth = 2.5; g.strokeStyle = INKS; g.stroke();
    rr(g, -r * .64, r * .3, r * 1.28, r * .2, 3); g.fillStyle = goldMetal(g, r * .3, r * .5); g.fill(); g.stroke();
    for (const [gx, c] of [[-r * .35, '#FF3B6B'], [0, '#3DA5FF'], [r * .35, '#5BE38F']]) { g.fillStyle = c; g.beginPath(); g.arc(gx, r * .4, r * .07, 0, 6.283); g.fill(); }
    for (const [gx, gy] of [[-r * .7, -r * .35], [0, -r * .55], [r * .7, -r * .35]]) { g.fillStyle = '#FFF6DA'; g.beginPath(); g.arc(gx, gy, r * .07, 0, 6.283); g.fill(); }
    g.restore();
  }
}
