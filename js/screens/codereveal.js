'use strict';
// Chaque carte à code a SA propre animation, et le joueur participe :
//   Son Goku          (code « tractor ») : tape le plus vite possible pour charger sa puissance… et le tracteur débarque.
//   Andy'S            (code « neegy »)   : frotte le miroir plein de buée pour découvrir le plus bel homme du monde.
//   Pierre Paillasse  (code « jésus »)   : écarte les nuages de l'orage pour que la lumière descende sur le lac.
// Après l'animation, la carte est révélée en grand (pareil pour les trois).
// Si le joueur ne fait rien, l'animation finit par avancer toute seule : personne ne reste bloqué.

/** Quelle animation pour quelle carte (une carte divine ajoutée plus tard prend « heaven ») */
const CODE_SCENES = { son_goku: 'ki', andys: 'mirror', pierre_paillasse: 'heaven' };
const SCENE_TXT = {
  ki: ['SON GOKU SE RÉVEILLE…', 'Tape le plus vite possible pour charger sa puissance !', 'Clique (ou appuie sur ESPACE) le plus vite possible !'],
  mirror: ['UN MIROIR PLEIN DE BUÉE…', 'Frotte le miroir avec ton doigt pour voir qui se cache derrière', 'Frotte le miroir avec ta souris pour voir qui se cache derrière'],
  heaven: ['UN ORAGE ÉCLATE…', 'Écarte les nuages avec ton doigt', 'Écarte les nuages avec ta souris'],
};
const INTRO = 1.3;                                // « CODE ACCEPTÉ » avant le début
const FINALE = { ki: 3.1, mirror: 1.6, heaven: 2.8 }; // durée de la fin de chaque scène

class CodeReveal {
  /** replay = on revoit l'animation depuis la collection (bouton PASSER, retour à la collection) */
  constructor(card, isNew, { replay = false } = {}) {
    this.card = card; this.isNew = isNew; this.replay = replay;
    this.scene = CODE_SCENES[card.id] || 'heaven';
    this.t = 0; this.phase = 'intro'; this.pt = 0; // pt = temps dans la phase (intro -> play -> finale -> card)
    this.parts = new Particles(); this.prog = 0; this.L = {}; this.pops = [];
    this.cont = new Btn(replay ? 'RETOUR' : 'CONTINUER', ...BTN.main, () => game.go(replay ? new Collection() : new Home()));
    this.coll = new Btn('COLLECTION', ...BTN.alt, () => game.go(new Collection()));
    this.skip = new Btn('PASSER', ...BTN.alt, () => { if (this.phase === 'play' || this.phase === 'intro') this.win(); });
    this.cont.visible = this.coll.visible = false;
    this.skip.visible = replay;
    this.lay();
    this['init_' + this.scene]();
  }
  lay() {
    const P = H > W * 1.1, L = this.L;
    L.P = P;
    L.ch = P ? Math.min(W * .7 * 1.4, H * .46) : Math.min(430, H * .58); L.cw = L.ch / 1.4;
    L.cx = W / 2; L.cy = P ? H * .42 : H * .47;
    L.ground = P ? H * .74 : H * .8; // sol (scène de Son Goku)
    if (P) { const bw = Math.min(460, W - 60); this.cont.set(W / 2 - bw / 2, H - 160, bw, 58); this.coll.set(W / 2 - bw / 2, H - 90, bw, 54); }
    else { this.cont.set(W / 2 - 240, H - 88, 230, 58); this.coll.set(W / 2 + 10, H - 88, 230, 58); }
    this.skip.set(W - 150, H - 70, 134, 48);
  }
  /** Petit texte qui saute à l'écran (commentaires, « PLUS DE 9000 ! »...) */
  pop(txt, x, y, col, size = 30) { this.pops.push({ txt, x, y, col, size, t: 0, rot: (Math.random() - .5) * .25 }); }
  /** Le joueur a réussi (ou a passé) : on lance la fin de la scène */
  win() {
    if (this.phase === 'finale' || this.phase === 'card') return;
    this.phase = 'finale'; this.pt = 0; this.prog = 1;
    this['win_' + this.scene]();
  }
  showCard() {
    this.phase = 'card'; this.pt = 0;
    const L = this.L;
    SFX.play('reveal', 5); Sound.duck(.2, 2.5);
    FX.flash(WHITE, .9, .7); FX.shake(.6); FX.ring(L.cx, L.cy, [255, 236, 160], Math.max(W, H), 1.2, 22);
    this.parts.burst(L.cx, L.cy, GOLD, 120, 160, 760, 'star');
    this.parts.burst(L.cx, L.cy, [255, 236, 160], 120, 140, 640, 'glow');
    this.parts.burst(L.cx, L.cy - 40, null, 90, 200, 700, 'conf');
    BG.mood([255, 220, 120]); BG.pulse([255, 236, 160], .8);
    this.cont.show(true); this.coll.show(!this.replay);
    this.skip.visible = false;
  }

  update(dt) {
    this.t += dt; this.pt += dt; this.lay();
    if (this.phase === 'intro' && this.pt >= INTRO) { this.phase = 'play'; this.pt = 0; }
    if (this.phase === 'finale' && this.pt >= FINALE[this.scene]) this.showCard();
    this['up_' + this.scene](dt);
    if (this.phase === 'card') {
      const L = this.L;
      if (Math.random() < dt * 30) this.parts.emit(L.cx + (Math.random() - .5) * L.cw * 1.3, L.cy + (Math.random() - .5) * L.ch * 1.1, 0, -30 - Math.random() * 50, Math.random() < .5 ? GOLD : [255, 236, 160], Math.random() < .5 ? 'star' : 'ember');
    }
    for (const p of this.pops) p.t += dt;
    this.pops = this.pops.filter(p => p.t < 1.6);
    for (const b of [this.cont, this.coll, this.skip]) b.update(dt);
    this.parts.update(dt);
    if (this.phase === 'play') game.cursor = true;
  }
  click(x, y) {
    for (const b of [this.cont, this.coll, this.skip]) if (b.click(x, y)) return;
    if (this.phase === 'intro') { this.pt = INTRO; return; }
    const f = this['tap_' + this.scene];
    if (f) f.call(this, x, y);
  }
  key(k) {
    if (k === ' ' || k === 'Enter') {
      if (this.phase === 'card') { this.cont.onClick(); return; }
      this.click(this.L.cx, this.L.cy);
    } else if (k === 'Escape' && (this.phase === 'card' || this.replay)) game.go(this.replay ? new Collection() : new Home());
  }

  draw(g) {
    this['draw_' + this.scene](g);
    this.parts.draw(g);
    for (const p of this.pops) {
      const a = 1 - clamp((p.t - 1.1) / .5), s = lerp(2, 1, eob(clamp(p.t / .25)));
      g.save(); g.globalAlpha = a; g.translate(p.x, p.y - p.t * 30); g.rotate(p.rot); g.scale(s, s);
      g.font = font(800, p.size); otext(g, p.txt, 0, 0, p.col, INKS, p.size * .22);
      g.restore();
    }
    if (this.phase === 'intro') this.drawIntro(g);
    else if (this.phase === 'play') this.drawHint(g);
    if (this.phase === 'card') this.drawCard(g);
    for (const b of [this.cont, this.coll, this.skip]) b.draw(g, this.t);
  }
  drawIntro(g) {
    const a = 1 - clamp((this.pt - INTRO + .3) / .3);
    g.save(); g.globalAlpha = a;
    g.fillStyle = 'rgba(4,5,8,.55)'; g.fillRect(0, H / 2 - 80, W, 160);
    slamText(g, 'CODE SECRET ACCEPTÉ !', W / 2, H / 2 - 8, Math.min(64, W / 12), this.pt, () => goldMetal(g, H / 2 - 40, H / 2 + 30), INKS, .03);
    g.font = font(700, 18); g.fillStyle = `rgba(255,255,255,${clamp((this.pt - .5) * 3)})`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Une carte DIVINE arrive…', W / 2, H / 2 + 44);
    g.restore();
  }
  drawHint(g) {
    const [title, touch, mouse] = SCENE_TXT[this.scene], L = this.L, a = clamp(this.pt * 2);
    g.save(); g.globalAlpha = a;
    g.font = font(800, L.P ? 32 : 36); otext(g, title, W / 2, L.P ? 64 : 48, GOLD_L, INKS, 7);
    fitFont(g, ptr.mouse ? mouse : touch, 700, 19, W - 40);
    g.globalAlpha = a * (.7 + .3 * Math.sin(this.t * 5));
    otext(g, ptr.mouse ? mouse : touch, W / 2, L.P ? 102 : 84, '#fff', INKS, 5);
    g.restore();
  }
  /** La révélation finale : la carte en grand, qui se penche vers la souris */
  drawCard(g) {
    const L = this.L, t = this.t, k = clamp(this.pt / .9), e = eob(clamp(this.pt / .7));
    g.fillStyle = `rgba(5,6,8,${.55 * clamp(this.pt * 3)})`; g.fillRect(0, 0, W, H);
    const cf = a => glowStyle('DIVIN', t, a);
    rays(g, L.cx, L.cy, L.ch * 1.3 * k, t * .35, cf, .35, 20);
    rays(g, L.cx, L.cy, L.ch * 1.05 * k, -t * .5, a => `rgba(255,255,255,${a})`, .12, 12);
    radialGlow(g, L.cx, L.cy, L.ch * .9, cf, .55 * k);
    const tl = tiltTo(L.cx, L.cy, L.cw * 1.4, L.ch * 1.4, k) || { x: Math.sin(t * 1.1) * .4 * k, y: Math.cos(t * .8) * .25 * k };
    g.save();
    g.translate(L.cx, L.cy + Math.sin(t * 2) * 6 - (1 - e) * 60);
    const spin = Math.cos((1 - eoc(clamp(this.pt / .8))) * Math.PI * 4);
    g.scale(lerp(.3, 1, e) * Math.max(.04, Math.abs(spin)), lerp(.3, 1, e));
    tilt3d(g, tl.x, tl.y);
    drawFront(g, this.card, -L.cw / 2, -L.ch / 2, L.cw, L.ch, t, tl);
    if (this.isNew) badge(g, 'NOUVEAU', THEME.gold, THEME.goldDark, -L.cw / 2, -L.ch / 2, L.cw, t);
    g.restore();
    const ty = L.P ? 70 : 52;
    slamText(g, 'CARTE DIVINE DÉBLOQUÉE !', W / 2, ty, Math.min(L.P ? 40 : 54, W / 13), this.pt - .2, () => borderPaint(g, 'DIVIN', W / 2 - 300, ty - 30, 600, 60, t), INKS, .025);
    g.globalAlpha = clamp((this.pt - .6) * 3);
    fitFont(g, this.card.name, 800, 34, W - 40);
    otext(g, this.card.name, W / 2, L.cy + L.ch / 2 + 34, '#fff', INKS, 6);
    g.globalAlpha = 1;
  }

  // =====================================================================
  // SON GOKU : la jauge de puissance (tape vite !), l'aura, les rochers qui s'envolent… et le tracteur.
  // =====================================================================
  init_ki() {
    this.power = 0; this.shown = 0; this.bolts = []; this.boltT = 0; this.honks = 0; this.bounce = 0; this.last9000 = false;
    this.rocks = Array.from({ length: 16 }, (_, i) => ({ x: (i + .5) / 16 + (Math.random() - .5) * .04, th: .1 + Math.random() * .8, s: 5 + Math.random() * 13,
      ph: Math.random() * 6.28, lift: 0, sides: 5 + Math.floor(Math.random() * 3) }));
    BG.mood([255, 170, 40]); Music.mood('hush');
  }
  tap_ki(x, y) {
    if (this.phase === 'finale' && this.pt > 1.3) { // klaxon du tracteur
      SFX.play('honk'); this.bounce = 1; this.honks++;
      this.pop(['POUET !', 'POUET POUET !', 'TUT TUUUT !'][this.honks % 3], x, y - 30, '#FFE58A', 30);
      return;
    }
    if (this.phase !== 'play') return;
    this.power = Math.min(1, this.power + .052 * (1 - this.power * .35));
    const L = this.L, p = this.power;
    SFX.play('kiTap', p);
    FX.shake(.06 + p * .14); FX.ring(L.cx, L.cy, [255, 210, 80], L.ch * (.5 + p * .6), .35, 4 + p * 6);
    this.parts.burst(L.cx, L.cy + L.ch * .3, [255, 210, 80], 6 + p * 14, 120, 360 + p * 400, 'spark');
    this.parts.burst(x, y, [255, 230, 140], 5, 40, 160, 'glow');
    if (this.power >= 1) this.win();
  }
  win_ki() {
    const L = this.L;
    SFX.play('kiBlast'); Sound.duck(.1, 3);
    FX.flash(WHITE, 1, .8); FX.shake(1.2); FX.slowmo(.4, .5); FX.punch(1);
    FX.ring(L.cx, L.cy, [255, 220, 90], Math.max(W, H) * 1.2, 1.1, 30);
    this.parts.burst(L.cx, L.cy, [255, 220, 90], 160, 200, 900, 'spark');
    this.parts.burst(L.cx, L.cy, WHITE, 60, 150, 700, 'star');
    this.pop('PLUS DE 9000 !!!', W / 2, H * .3, '#FFE58A', Math.min(64, W / 10));
    setTimeout(() => SFX.play('engine', 2.2), 1250);
  }
  up_ki(dt) {
    const L = this.L;
    if (this.phase === 'play') {
      // la puissance retombe doucement si on arrête… sauf si ça fait longtemps (on aide le joueur)
      if (this.pt > 9) this.power = Math.min(1, this.power + dt * .06);
      else this.power = Math.max(0, this.power - dt * .045);
      if (this.power >= 1) this.win();
      if (this.power > .985 && !this.last9000) { this.last9000 = true; }
      // braises et poussière qui montent
      if (Math.random() < dt * (10 + this.power * 70)) {
        const a = Math.random() * Math.PI * 2;
        this.parts.emit(L.cx + Math.cos(a) * L.cw * .6, L.cy + Math.sin(a) * L.ch * .55, (Math.random() - .5) * 40, -120 - this.power * 300, [255, 200, 70], 'ember');
      }
      if (this.power > .3 && Math.random() < dt * this.power * 14) this.parts.emit(L.cx + (Math.random() - .5) * W * .8, H * .8, 0, -60 - Math.random() * 80, null, 'smoke');
    }
    this.shown = approach(this.shown, this.phase === 'play' ? this.power : 1, 10, dt);
    for (const r of this.rocks) r.lift = approach(r.lift, Math.max(0, this.shown - r.th) / (1 - r.th + .01), 3, dt);
    // éclairs autour de la carte quand la puissance dépasse la moitié
    this.boltT -= dt;
    if (this.shown > .45 && this.boltT <= 0 && this.phase !== 'card') {
      this.boltT = .05 + Math.random() * .12 * (1.4 - this.shown);
      const a = Math.random() * Math.PI * 2, r0 = L.ch * .35, r1 = L.ch * (.7 + Math.random() * .5 * this.shown);
      this.bolts.push({ x0: L.cx + Math.cos(a) * r0, y0: L.cy + Math.sin(a) * r0, x1: L.cx + Math.cos(a) * r1, y1: L.cy + Math.sin(a) * r1, t: 0, seed: Math.random() * 99 });
    }
    for (const b of this.bolts) b.t += dt;
    this.bolts = this.bolts.filter(b => b.t < .14);
    this.bounce = Math.max(0, this.bounce - dt * 4);
    if (this.phase === 'finale' && this.pt > 1.2 && Math.random() < dt * 25) { // fumée du tracteur
      const tx = this.tractorX();
      this.parts.emit(tx + 28 * this.tractorS(), L.ground - 108 * this.tractorS(), -40 - Math.random() * 40, -60, null, 'smoke');
    }
  }
  tractorS() { return Math.min(1.3, this.L.ch / 300); }
  /** Position du tracteur : il traverse l'écran de gauche à droite pendant la fin */
  tractorX() { const p = clamp((this.pt - 1.2) / 1.9); return lerp(-260, W + 300, p < .5 ? eoc(p * 2) * .5 : .5 + eic((p - .5) * 2) * .5); }
  draw_ki(g) {
    const L = this.L, t = this.t, p = this.shown, P = L.P;
    // ciel du soir qui s'embrase avec la puissance
    const sky = g.createLinearGradient(0, 0, 0, L.ground);
    sky.addColorStop(0, rgb(mix([18, 14, 30], [70, 30, 10], p), .92)); sky.addColorStop(1, rgb(mix([80, 40, 60], [255, 150, 40], p), .92));
    g.fillStyle = sky; g.fillRect(-60, -60, W + 120, L.ground + 60);
    // champ moissonné en perspective
    const fg = g.createLinearGradient(0, L.ground, 0, H);
    fg.addColorStop(0, '#5A4320'); fg.addColorStop(1, '#2A1E0C');
    g.fillStyle = fg; g.fillRect(-60, L.ground, W + 120, H - L.ground + 60);
    g.strokeStyle = 'rgba(255,220,140,.12)'; g.lineWidth = 2;
    for (let i = -12; i <= 12; i++) { g.beginPath(); g.moveTo(W / 2 + i * 14, L.ground); g.lineTo(W / 2 + i * 140, H + 20); g.stroke(); }
    // une éolienne au loin (clin d'œil)
    g.save(); g.translate(W * .84, L.ground); g.strokeStyle = 'rgba(20,16,24,.6)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -90); g.stroke(); g.translate(0, -90); g.rotate(t * (1 + p * 6));
    for (let i = 0; i < 3; i++) { g.rotate(Math.PI * 2 / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -42); g.stroke(); }
    g.restore();
    // fissures dans le sol
    if (p > .55) {
      g.save(); g.globalCompositeOperation = 'lighter'; g.lineWidth = 2.5; g.strokeStyle = `rgba(255,200,80,${(p - .55) * 1.6})`;
      for (let i = 0; i < 7; i++) {
        let x = L.cx, y = L.ground + 6; const dir = (i - 3) * .5;
        g.beginPath(); g.moveTo(x, y);
        for (let j = 1; j <= 5; j++) { x += dir * 40 + (hash2(i, j) - .5) * 30; y += 8 + hash2(j, i) * 10; g.lineTo(x, y); }
        g.stroke();
      }
      g.restore();
    }
    // rochers qui s'envolent
    for (const r of this.rocks) {
      const x = r.x * W + Math.sin(t * 2 + r.ph) * 6 * r.lift, y = L.ground + 4 - r.lift * (H * .45) * (.6 + .4 * Math.sin(r.ph)) + Math.sin(t * 3 + r.ph) * 5 * r.lift;
      g.save(); g.translate(x, y); g.rotate(r.ph + t * r.lift * .8);
      g.beginPath();
      for (let k = 0; k < r.sides; k++) { const a = k / r.sides * Math.PI * 2, rad = r.s * (.75 + .25 * hash2(k, r.sides)); g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); }
      g.closePath(); g.fillStyle = '#4A3A2A'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = `rgba(255,210,110,${.2 + r.lift * .5})`; g.stroke();
      g.restore();
    }
    if (this.phase === 'card') return;
    const fin = this.phase === 'finale', fp = fin ? this.pt : 0;
    // aura de flammes dorées autour de la carte
    const pw = fin ? Math.max(0, 1 - fp / 1.1) : p;
    if (pw > .02) this.drawAura(g, L.cx, L.cy, L.cw, L.ch, pw, t);
    // la carte (de dos) qui tremble de plus en plus
    if (!fin || fp < 1.2) {
      const j = p * 5 * (fin ? 0 : 1);
      g.save(); g.translate(L.cx + (Math.random() - .5) * j, L.cy + (Math.random() - .5) * j - p * 20 - (fin ? fp * 600 * eic(clamp(fp / 1.2)) : 0));
      const s = .82 + .1 * p; g.scale(s, s);
      drawBack(g, -L.cw / 2, -L.ch / 2, L.cw, L.ch, t, 'DIVIN', p * 1.5);
      g.restore();
    }
    // éclairs
    g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.lineJoin = 'round';
    for (const b of this.bolts) {
      for (const [lw, al] of [[8, .2], [3, .6], [1.2, 1]]) {
        g.lineWidth = lw; g.strokeStyle = `rgba(200,230,255,${al * (1 - b.t / .14)})`;
        g.beginPath(); g.moveTo(b.x0, b.y0);
        for (let k = 1; k <= 6; k++) {
          const q = k / 6, n = k < 6 ? (hash2(b.seed, k) - .5) * 40 : 0;
          g.lineTo(lerp(b.x0, b.x1, q) + n, lerp(b.y0, b.y1, q) + n * .6);
        }
        g.stroke();
      }
    }
    g.restore();
    // grand rayon d'énergie vers le ciel (fin)
    if (fin && fp < 1.3) {
      const a = 1 - clamp((fp - .6) / .7), bw = L.cw * (.5 + fp * .8);
      g.save(); g.globalCompositeOperation = 'lighter';
      for (const [k, al] of [[2, .18], [1, .4], [.4, .9]]) {
        const gr = g.createLinearGradient(L.cx - bw * k / 2, 0, L.cx + bw * k / 2, 0);
        gr.addColorStop(0, 'rgba(255,220,90,0)'); gr.addColorStop(.5, `rgba(255,236,160,${al * a})`); gr.addColorStop(1, 'rgba(255,220,90,0)');
        g.fillStyle = gr; g.fillRect(L.cx - bw * k / 2, -50, bw * k, L.cy + 50);
      }
      g.restore();
    }
    // le tracteur traverse l'écran avec la carte dessus
    if (fin && fp > 1.2) {
      const s = this.tractorS(), x = this.tractorX(), y = L.ground - Math.abs(Math.sin(t * 18)) * 3 - this.bounce * 26;
      drawTractor(g, x, y, s, t, this.card);
      if (fp < 2.4) {
        g.font = font(800, Math.min(54, W / 11));
        const a = clamp((fp - 1.3) * 4) * (1 - clamp((fp - 2.6) * 3));
        g.save(); g.globalAlpha = a; g.translate(W / 2, P ? H * .22 : H * .2); g.rotate(-.04);
        otext(g, 'LE TRACTEUR DIVIN ARRIVE !', 0, 0, goldMetal(g, -30, 30), INKS, 8);
        g.font = font(700, 17); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillText(ptr.mouse ? '(clique dessus pour klaxonner)' : '(touche-le pour klaxonner)', 0, 38);
        g.restore();
      }
    }
    // jauge de puissance + compteur
    if (this.phase === 'play') {
      const bw = Math.min(420, W - 80), bx = W / 2 - bw / 2, by = P ? H * .82 : L.ground + 30;
      const lvl = Math.round(9000 * Math.pow(p, 2.2));
      g.font = font(800, 22); g.textAlign = 'center';
      otext(g, 'PUISSANCE : ' + fmtNum(lvl), W / 2, by - 22, p > .8 ? hsl(.12, 100, 60 + 20 * Math.sin(t * 20)) : '#FFE58A', INKS, 6);
      rr(g, bx, by, bw, 22, 11); g.fillStyle = 'rgba(0,0,0,.6)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,220,140,.5)'; g.stroke();
      if (p > .01) {
        rr(g, bx, by, bw * p, 22, 11);
        const gr = g.createLinearGradient(bx, 0, bx + bw, 0);
        gr.addColorStop(0, '#FF8A00'); gr.addColorStop(.6, '#FFD84D'); gr.addColorStop(1, '#FFFFFF');
        g.fillStyle = gr; g.fill();
        radialGlow(g, bx + bw * p, by + 11, 30, a => `rgba(255,230,140,${a})`, .8);
      }
    }
  }
  /** Flammes d'énergie dorées (dessinées en mode « lumière ») */
  drawAura(g, cx, cy, w, h, p, t) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    radialGlow(g, cx, cy, h * (.6 + p * .7), a => `rgba(255,190,50,${a})`, .2 + p * .4);
    const n = 22;
    for (let layer = 0; layer < 3; layer++) {
      const col = ['rgba(255,140,20,', 'rgba(255,210,70,', 'rgba(255,255,220,'][layer], sc = 1 - layer * .25;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1), bx = cx + (u - .5) * w * 1.15 * sc, by = cy + h * .45;
        const fl = (.55 + .45 * Math.sin(t * 13 + i * 1.7 + layer)) * (1 - Math.abs(u - .5) * .9);
        const fh = h * (.5 + p * 1.1) * fl * sc, sw = w * .1 * sc;
        const tip = bx + Math.sin(t * 7 + i) * 14 * p;
        g.beginPath(); g.moveTo(bx - sw, by);
        g.quadraticCurveTo(bx - sw * .6, by - fh * .5, tip, by - fh);
        g.quadraticCurveTo(bx + sw * .6, by - fh * .5, bx + sw, by); g.closePath();
        g.fillStyle = col + (.12 + .1 * p) + ')'; g.fill();
      }
    }
    g.restore();
  }

  // =====================================================================
  // ANDY'S : le miroir plein de buée qu'on frotte, le beauté-mètre, puis le miroir explose en cœurs.
  // =====================================================================
  init_mirror() {
    this.fog = document.createElement('canvas'); this.fog.width = 240; this.fog.height = 320;
    const f = this.fog.getContext('2d');
    f.fillStyle = 'rgba(236,226,244,.97)'; f.fillRect(0, 0, 240, 320);
    for (let i = 0; i < 260; i++) { // taches de buée irrégulières
      const x = Math.random() * 240, y = Math.random() * 320, r = 6 + Math.random() * 30;
      const gr = f.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${200 + Math.random() * 55},${190 + Math.random() * 50},${225 + Math.random() * 30},${.15 + Math.random() * .25})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
      f.fillStyle = gr; f.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 70; i++) { // gouttelettes
      const x = Math.random() * 240, y = Math.random() * 320, r = 1 + Math.random() * 2.5;
      f.fillStyle = 'rgba(255,255,255,.7)'; f.beginPath(); f.arc(x, y, r, 0, 6.283); f.fill();
      f.fillStyle = 'rgba(150,130,170,.25)'; f.beginPath(); f.arc(x + r * .3, y + r * .4, r, 0, 6.283); f.fill();
    }
    this.cells = []; // grille pour savoir quelle part du miroir est essuyée
    for (let j = 0; j < 16; j++) for (let i = 0; i < 12; i++) {
      const u = (i + .5) / 12, v = (j + .5) / 16;
      if (((u - .5) / .5) ** 2 + ((v - .5) / .5) ** 2 <= 1) this.cells.push({ u, v, clear: false });
    }
    this.lastRub = null; this.fogFade = 0; this.said = 0; this.crack = 0;
    BG.mood([255, 90, 170]); Music.mood('hush');
  }
  /** Rectangle du miroir (le verre) */
  mirrorBox() { const L = this.L, w = L.cw * 1.05, h = L.ch * 1.08; return { x: L.cx - w / 2, y: L.cy - h / 2, w, h }; }
  rubAt(x, y) {
    const m = this.mirrorBox(), u = (x - m.x) / m.w, v = (y - m.y) / m.h;
    if (u < -.05 || u > 1.05 || v < -.05 || v > 1.05) { this.lastRub = null; return; }
    const f = this.fog.getContext('2d'), fx = u * 240, fy = v * 320;
    const from = this.lastRub || { fx, fy };
    const d = Math.hypot(fx - from.fx, fy - from.fy), steps = Math.max(1, Math.ceil(d / 6));
    f.globalCompositeOperation = 'destination-out';
    for (let i = 1; i <= steps; i++) { // on essuie tout le long du trajet (pas de trous si on va vite)
      const px = lerp(from.fx, fx, i / steps), py = lerp(from.fy, fy, i / steps);
      const gr = f.createRadialGradient(px, py, 0, px, py, 30);
      gr.addColorStop(0, 'rgba(0,0,0,.9)'); gr.addColorStop(.6, 'rgba(0,0,0,.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      f.fillStyle = gr; f.fillRect(px - 30, py - 30, 60, 60);
      for (const c of this.cells) if (!c.clear && Math.hypot(c.u * 240 - px, c.v * 320 - py) < 24) c.clear = true;
    }
    f.globalCompositeOperation = 'source-over';
    this.lastRub = { fx, fy };
    if (d > 2) {
      SFX.play('rub');
      if (Math.random() < .35) { this.parts.emit(x, y, (Math.random() - .5) * 120, -60 - Math.random() * 80, [255, 90 + Math.random() * 80, 170], 'heart'); SFX.play('heart'); }
      if (Math.random() < .5) this.parts.emit(x, y, (Math.random() - .5) * 200, (Math.random() - .5) * 200, [255, 220, 250], 'star');
    }
  }
  up_mirror(dt) {
    const L = this.L;
    if (this.phase === 'play') {
      const active = ptr.x > -900 && (ptr.down || ptr.mouse);
      if (active) this.rubAt(ptr.x, ptr.y); else this.lastRub = null;
      if (this.pt > 10) this.fogFade = Math.min(1, this.fogFade + dt * .1); // on aide un peu si ça traîne
      const cleared = this.cells.filter(c => c.clear).length / this.cells.length;
      this.prog = Math.max(cleared, this.fogFade);
      const goal = .66, beauty = this.prog / goal;
      const lines = [[.2, 'Oh… ?'], [.42, 'Mais c\'est qui ce beau gosse ?!'], [.62, 'Les dieux sont jaloux…'], [.84, 'C\'est ILLÉGAL d\'être aussi beau']];
      if (this.said < lines.length && beauty >= lines[this.said][0]) {
        const m = this.mirrorBox();
        this.pop(lines[this.said][1], W / 2, m.y + m.h + (L.P ? 40 : 30), '#FF9AD5', L.P ? 24 : 28);
        SFX.play('sparkle'); this.said++;
      }
      if (this.prog >= goal) this.win();
      if (Math.random() < dt * 6) { // paillettes roses dans l'air
        this.parts.emit(Math.random() * W, H + 10, (Math.random() - .5) * 30, -60 - Math.random() * 60, [255, 150, 210], Math.random() < .3 ? 'heart' : 'star');
      }
    }
    if (this.phase === 'finale') this.crack = clamp(this.pt / .45);
  }
  win_mirror() {
    const m = this.mirrorBox(), cx = m.x + m.w / 2, cy = m.y + m.h / 2;
    SFX.play('stamp'); FX.shake(.4);
    this.pop('TROP BEAU !!!', W / 2, m.y - 10, '#FF7AC8', Math.min(60, W / 10));
    setTimeout(() => { // le miroir éclate
      if (game.screen !== this) return;
      SFX.play('shatter'); SFX.play('reveal', 4);
      FX.flash([255, 150, 210], .8, .6); FX.shake(1); FX.punch(1);
      FX.ring(cx, cy, [255, 110, 190], Math.max(W, H), 1, 26);
      this.parts.burst(cx, cy, [235, 240, 255], 90, 200, 900, 'shard');
      this.parts.burst(cx, cy, [255, 90, 160], 80, 150, 700, 'heart');
      this.parts.burst(cx, cy, [255, 200, 240], 80, 150, 600, 'star');
    }, 480);
  }
  draw_mirror(g) {
    const L = this.L, t = this.t, m = this.mirrorBox(), cx = m.x + m.w / 2, cy = m.y + m.h / 2;
    // salle glamour : fond rose-violet et projecteurs qui balaient
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, 'rgba(40,10,40,.85)'); bg.addColorStop(1, 'rgba(90,20,70,.85)');
    g.fillStyle = bg; g.fillRect(-60, -60, W + 120, H + 120);
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const a = Math.sin(t * .6 + i * 1.7) * .5, ox = W * (i + .5) / 4;
      g.save(); g.translate(ox, -20); g.rotate(a);
      const gr = g.createLinearGradient(0, 0, 0, H * 1.1);
      gr.addColorStop(0, `rgba(255,${120 + i * 30},220,.18)`); gr.addColorStop(1, 'rgba(255,120,220,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(-10, 0); g.lineTo(10, 0); g.lineTo(140, H * 1.1); g.lineTo(-140, H * 1.1); g.closePath(); g.fill();
      g.restore();
    }
    g.restore();
    if (this.phase === 'card') return;
    const fin = this.phase === 'finale', gone = fin && this.pt > .48;
    if (!gone) {
      radialGlow(g, cx, cy, m.h * .8, a => `rgba(255,120,200,${a})`, .3 + .15 * this.prog);
      // le verre : la vraie carte derrière la buée
      g.save();
      g.beginPath(); g.ellipse(cx, cy, m.w / 2, m.h / 2, 0, 0, Math.PI * 2); g.clip();
      g.fillStyle = '#1A1220'; g.fillRect(m.x, m.y, m.w, m.h);
      drawFront(g, this.card, L.cx - L.cw * .45, L.cy - L.ch * .45, L.cw * .9, L.ch * .9, t);
      g.globalAlpha = 1 - this.fogFade;
      g.drawImage(this.fog, m.x, m.y, m.w, m.h);
      g.globalAlpha = 1;
      // reflet du verre
      const sh = g.createLinearGradient(m.x, m.y, m.x + m.w, m.y + m.h);
      sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(.45, 'rgba(255,255,255,.12)'); sh.addColorStop(.55, 'rgba(255,255,255,0)');
      g.fillStyle = sh; g.fillRect(m.x, m.y, m.w, m.h);
      // fissures juste avant d'exploser
      if (this.crack > 0) {
        g.lineWidth = 2; g.strokeStyle = `rgba(255,255,255,${.9 * this.crack})`;
        for (let i = 0; i < 12; i++) {
          let x = cx, y = cy, a = i / 12 * Math.PI * 2 + hash2(i, 1);
          g.beginPath(); g.moveTo(x, y);
          for (let j = 1; j <= 5; j++) { a += (hash2(i, j) - .5) * .7; const len = m.h * .12 * this.crack; x += Math.cos(a) * len; y += Math.sin(a) * len; g.lineTo(x, y); }
          g.stroke();
        }
      }
      g.restore();
      // cadre doré baroque
      g.save();
      g.lineWidth = 16; g.strokeStyle = goldMetal(g, m.y, m.y + m.h);
      g.beginPath(); g.ellipse(cx, cy, m.w / 2 + 8, m.h / 2 + 8, 0, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 2; g.strokeStyle = 'rgba(90,50,10,.7)';
      g.beginPath(); g.ellipse(cx, cy, m.w / 2 + 16, m.h / 2 + 16, 0, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.ellipse(cx, cy, m.w / 2, m.h / 2, 0, 0, Math.PI * 2); g.stroke();
      for (let i = 0; i < 16; i++) { // perles sur le cadre
        const a = i / 16 * Math.PI * 2 + t * .2, px = cx + Math.cos(a) * (m.w / 2 + 8), py = cy + Math.sin(a) * (m.h / 2 + 8);
        radialGlow(g, px, py, 10, al => `rgba(255,240,200,${al})`, .5 + .5 * Math.sin(t * 3 + i));
        g.fillStyle = '#FFF6DA'; g.beginPath(); g.arc(px, py, 3, 0, 6.283); g.fill();
      }
      // cœur au sommet du cadre
      g.save(); g.translate(cx, m.y - 14); g.scale(1 + .08 * Math.sin(t * 6), 1 + .08 * Math.sin(t * 6));
      heartPath(g, 0, 0, 16); g.fillStyle = '#FF4F9A'; g.fill(); g.lineWidth = 3; g.strokeStyle = goldMetal(g, -16, 16); g.stroke();
      g.restore();
      g.restore();
    }
    // beauté-mètre
    if (this.phase === 'play') {
      const beauty = this.prog / .66;
      const P = L.P, gx = P ? W / 2 - Math.min(180, W * .35) : Math.min(W - 70, m.x + m.w + 80), gy = P ? m.y + m.h + 70 : cy;
      if (P) {
        const bw = Math.min(360, W * .7);
        g.font = font(800, 16); otext(g, 'BEAUTÉ-MÈTRE', W / 2, gy - 18, '#FFB3E0', INKS, 4);
        rr(g, W / 2 - bw / 2, gy, bw, 18, 9); g.fillStyle = 'rgba(0,0,0,.55)'; g.fill();
        if (beauty > .01) { rr(g, W / 2 - bw / 2, gy, bw * Math.min(1, beauty), 18, 9); g.fillStyle = hsl(.92 + .05 * Math.sin(t * 5), 95, 62); g.fill(); }
        g.font = font(800, 20); otext(g, beauty >= 1 ? '∞ %' : Math.round(beauty * 100) + ' %', W / 2, gy + 40, '#fff', INKS, 5);
      } else {
        const gh = m.h * .8;
        g.font = font(800, 15); otext(g, 'BEAUTÉ', gx, cy - gh / 2 - 34, '#FFB3E0', INKS, 4);
        g.font = font(800, 15); otext(g, '-MÈTRE', gx, cy - gh / 2 - 16, '#FFB3E0', INKS, 4);
        rr(g, gx - 12, cy - gh / 2, 24, gh, 12); g.fillStyle = 'rgba(0,0,0,.55)'; g.fill();
        g.lineWidth = 2; g.strokeStyle = 'rgba(255,150,210,.5)'; g.stroke();
        const fh = gh * Math.min(1, beauty);
        if (fh > 4) {
          rr(g, gx - 12, cy + gh / 2 - fh, 24, fh, 12);
          const gr = g.createLinearGradient(0, cy + gh / 2, 0, cy - gh / 2);
          gr.addColorStop(0, '#FF4F9A'); gr.addColorStop(1, '#FFE0F2');
          g.fillStyle = gr; g.fill();
          radialGlow(g, gx, cy + gh / 2 - fh, 26, a => `rgba(255,160,220,${a})`, .8);
        }
        g.font = font(800, 20); otext(g, beauty >= 1 ? '∞ %' : Math.round(beauty * 100) + ' %', gx, cy + gh / 2 + 22, '#fff', INKS, 5);
      }
    }
  }

  // =====================================================================
  // PIERRE PAILLASSE : l'orage, les nuages qu'on pousse, la lumière qui descend sur le lac.
  // =====================================================================
  init_heaven() {
    this.clouds = Array.from({ length: 18 }, (_, i) => {
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * .85;
      return { u: Math.cos(a) * d, v: Math.sin(a) * d, vx: 0, vy: 0, r: .7 + Math.random() * .6, k: i % 4 };
    });
    this.drops = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random(), s: .7 + Math.random() * .6 }));
    this.ripples = []; this.flashT = 0; this.boltPath = null; this.choir = false; this.doves = [];
    BG.mood([90, 110, 160]); Music.mood('hush');
  }
  /** Le trou dans les nuages : une ellipse en haut de l'écran */
  gap() { const L = this.L; return { x: W / 2, y: L.P ? H * .26 : H * .3, rx: Math.min(W * .36, 330), ry: L.P ? H * .2 : H * .26 }; }
  lake() { return this.L.P ? H * .66 : H * .7; }
  tap_heaven(x, y) {
    if (y > this.lake()) { // des ronds dans l'eau
      this.ripples.push({ x, y, t: 0 }); SFX.play('plop');
      this.parts.burst(x, y, [180, 210, 255], 8, 40, 140, 'glow');
    } else if (this.phase === 'play') this.push(x, y, 2.2);
  }
  /** Repousse les nuages autour de (x, y) */
  push(x, y, k) {
    const G = this.gap();
    for (const c of this.clouds) {
      const cx = G.x + c.u * G.rx, cy = G.y + c.v * G.ry, dx = cx - x, dy = cy - y, d = Math.hypot(dx, dy) || 1, R = 170;
      if (d < R) { const f = (1 - d / R) * 900 * k; c.vx += dx / d * f / G.rx * .016; c.vy += dy / d * f / G.ry * .016; }
    }
  }
  up_heaven(dt) {
    const G = this.gap();
    if (this.phase === 'play') {
      if (ptr.x > -900 && (ptr.down || ptr.mouse) && ptr.y < this.lake()) this.push(ptr.x, ptr.y, 1);
      if (this.pt > 10) for (const c of this.clouds) { const d = Math.hypot(c.u, c.v) || 1; c.vx += c.u / d * dt * .35; c.vy += c.v / d * dt * .35; } // on aide
      const out = this.clouds.filter(c => Math.hypot(c.u, c.v) > 1.15).length / this.clouds.length;
      this.prog = out;
      if (out > .45 && !this.choir) { this.choir = true; SFX.play('choir', .7); this.pop('La lumière perce…', W / 2, G.y + G.ry + 30, '#FFF1C2', 26); }
      if (out >= .8) this.win();
      // éclairs (de moins en moins quand le ciel s'ouvre)
      if (Math.random() < dt * .5 * (1 - out) && this.flashT <= 0) {
        this.flashT = .35; SFX.play('thunder');
        const x0 = W * (.15 + Math.random() * .7), pts = [[x0, 0]];
        for (let i = 1; i <= 7; i++) pts.push([pts[i - 1][0] + (Math.random() - .5) * 70, i * this.lake() / 7]);
        this.boltPath = pts;
      }
    }
    if (this.phase === 'finale') for (const c of this.clouds) { const d = Math.hypot(c.u, c.v) || 1; c.vx += c.u / d * dt * 4; c.vy += c.v / d * dt * 4; }
    for (const c of this.clouds) {
      const dmp = Math.exp(-2.4 * dt);
      c.vx *= dmp; c.vy *= dmp; c.u += c.vx * dt; c.v += c.vy * dt;
      c.u = clamp(c.u, -3.2, 3.2); c.v = clamp(c.v, -2.4, 1.2);
    }
    this.flashT = Math.max(0, this.flashT - dt);
    for (const d of this.drops) { d.y += dt * 1.6 * d.s; d.x -= dt * .25 * d.s; if (d.y > 1) { d.y -= 1; d.x = Math.random() * 1.2; } }
    for (const r of this.ripples) r.t += dt;
    this.ripples = this.ripples.filter(r => r.t < 2);
    for (const d of this.doves) { d.x += d.vx * dt; d.y += d.vy * dt; d.vy -= dt * 20; d.t += dt; }
    this.doves = this.doves.filter(d => d.t < 3);
    if (this.phase === 'finale') { // la carte touche l'eau
      const land = 1.6;
      if (!this.landed && this.pt >= land) {
        this.landed = true;
        const ly = this.lake() + 14;
        for (let i = 0; i < 4; i++) setTimeout(() => this.ripples.push({ x: W / 2, y: ly, t: 0, big: true }), i * 160);
        SFX.play('plop'); SFX.play('choir', 1);
        this.parts.burst(W / 2, ly, [200, 230, 255], 40, 80, 300, 'glow');
      }
    }
  }
  win_heaven() {
    const G = this.gap();
    SFX.play('reveal', 3); SFX.play('choir', 1); SFX.play('wings');
    FX.flash([255, 244, 200], .7, .8); FX.shake(.3);
    BG.mood([255, 230, 160]); BG.pulse([255, 236, 180], .7);
    for (let i = 0; i < 9; i++) this.doves.push({ x: W / 2 + (Math.random() - .5) * 60, y: G.y, vx: (Math.random() - .5) * 420, vy: -60 - Math.random() * 120, t: 0, ph: Math.random() * 6 });
    this.pop('ET LA LUMIÈRE FUT.', W / 2, G.y + G.ry * .3, '#FFF1C2', Math.min(48, W / 12));
  }
  draw_heaven(g) {
    const L = this.L, t = this.t, G = this.gap(), lake = this.lake(), p = this.prog, fin = this.phase !== 'play' && this.phase !== 'intro';
    const open = fin ? 1 : p;
    // ciel d'orage qui s'éclaircit
    const sky = g.createLinearGradient(0, 0, 0, lake);
    sky.addColorStop(0, rgb(mix([12, 16, 28], [70, 60, 40], open), .95)); sky.addColorStop(1, rgb(mix([30, 38, 56], [150, 130, 90], open), .95));
    g.fillStyle = sky; g.fillRect(-60, -60, W + 120, lake + 60);
    // lumière divine à travers le trou
    if (open > .05) {
      g.save(); g.globalCompositeOperation = 'lighter';
      radialGlow(g, G.x, G.y, G.ry * 2.2, a => `rgba(255,236,170,${a})`, .5 * open);
      const bw = G.rx * (.5 + .6 * open);
      for (const [k, al] of [[1.6, .1], [1, .2], [.45, .45]]) {
        const gr = g.createLinearGradient(G.x - bw * k / 2, 0, G.x + bw * k / 2, 0);
        gr.addColorStop(0, 'rgba(255,236,170,0)'); gr.addColorStop(.5, `rgba(255,240,190,${al * open})`); gr.addColorStop(1, 'rgba(255,236,170,0)');
        g.fillStyle = gr;
        g.beginPath(); g.moveTo(G.x - bw * k * .25, G.y); g.lineTo(G.x + bw * k * .25, G.y); g.lineTo(G.x + bw * k * .7, lake + 30); g.lineTo(G.x - bw * k * .7, lake + 30); g.closePath(); g.fill();
      }
      rays(g, G.x, G.y - G.ry * .3, G.ry * 2.6, t * .15, a => `rgba(255,236,170,${a})`, .14 * open, 16);
      g.restore();
    }
    // éclair
    if (this.flashT > 0 && this.boltPath) {
      g.fillStyle = `rgba(200,215,255,${this.flashT * .5})`; g.fillRect(0, 0, W, H);
      g.save(); g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round';
      for (const [lw, al] of [[10, .25], [3, .9]]) {
        g.lineWidth = lw; g.strokeStyle = `rgba(220,230,255,${al * this.flashT / .35})`;
        g.beginPath(); this.boltPath.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
      }
      g.restore();
    }
    // le lac (avec le reflet du ciel)
    const lg = g.createLinearGradient(0, lake, 0, H);
    lg.addColorStop(0, rgb(mix([20, 30, 48], [120, 110, 80], open * .8))); lg.addColorStop(1, '#070A12');
    g.fillStyle = lg; g.fillRect(-60, lake, W + 120, H - lake + 60);
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) { // reflets qui scintillent sur l'eau
      const y = lake + 8 + hash2(i, 2) * (H - lake), w = 30 + hash2(i, 3) * 120, x = (hash2(i, 4) * W + Math.sin(t * .8 + i) * 20);
      g.fillStyle = `rgba(${open > .3 ? '255,236,180' : '150,170,210'},${(.05 + .1 * open) * (.5 + .5 * Math.sin(t * 2 + i))})`;
      g.fillRect(x - w / 2, y, w, 2);
    }
    if (open > .05) {
      const gr = g.createLinearGradient(G.x - G.rx * .6, 0, G.x + G.rx * .6, 0);
      gr.addColorStop(0, 'rgba(255,236,170,0)'); gr.addColorStop(.5, `rgba(255,236,170,${.25 * open})`); gr.addColorStop(1, 'rgba(255,236,170,0)');
      g.fillStyle = gr; g.fillRect(G.x - G.rx * .6, lake, G.rx * 1.2, H - lake);
    }
    g.restore();
    for (const r of this.ripples) { // ronds dans l'eau (des ellipses : l'eau est vue de biais)
      for (let k = 0; k < (r.big ? 3 : 2); k++) {
        const q = clamp((r.t - k * .2) / (r.big ? 1.8 : 1.4));
        if (q <= 0 || q >= 1) continue;
        const rad = (r.big ? 260 : 90) * eoc(q);
        g.beginPath(); g.ellipse(r.x, r.y, rad, rad * .22, 0, 0, Math.PI * 2);
        g.lineWidth = 2.5 * (1 - q); g.strokeStyle = `rgba(220,235,255,${(1 - q) * .8})`; g.stroke();
      }
    }
    // pluie
    const rain = fin ? Math.max(0, 1 - this.pt * 2) : 1 - p * .8;
    if (rain > 0) {
      g.strokeStyle = `rgba(170,190,230,${.35 * rain})`; g.lineWidth = 1.2; g.beginPath();
      for (const d of this.drops) { const x = d.x * W, y = d.y * H; g.moveTo(x, y); g.lineTo(x - 5 * d.s, y + 16 * d.s); }
      g.stroke();
    }
    // la carte qui descend du ciel jusqu'au lac
    if (this.phase === 'finale') {
      const q = clamp((this.pt - .3) / 1.3), y = lerp(-L.ch, lake + 14 - L.ch * .32, eoc(q)), s = .62;
      g.save(); g.translate(W / 2, y); g.scale(s, s);
      radialGlow(g, 0, 0, L.ch * .9, a => `rgba(255,236,170,${a})`, .6);
      drawFront(g, this.card, -L.cw / 2, -L.ch / 2, L.cw, L.ch, t);
      g.restore();
    }
    // nuages
    for (const c of this.clouds) {
      const x = G.x + c.u * G.rx, y = G.y + c.v * G.ry, s = c.r * Math.min(W, 700) * .26;
      const lit = Math.max(0, 1 - Math.hypot(c.u, c.v) / 1.6) * open;
      g.drawImage(cloudSprite(c.k), x - s, y - s * .6, s * 2, s * 1.2);
      if (lit > .02) { g.globalAlpha = lit * .5; g.globalCompositeOperation = 'lighter'; g.drawImage(cloudSprite(c.k, true), x - s, y - s * .6, s * 2, s * 1.2); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
    }
    // colombes
    for (const d of this.doves) {
      const fl = Math.sin(d.t * 16 + d.ph);
      g.save(); g.translate(d.x, d.y); g.scale(Math.sign(d.vx) || 1, 1); g.globalAlpha = 1 - clamp((d.t - 2.4) / .6);
      g.fillStyle = '#FFFFFF';
      g.beginPath(); g.ellipse(0, 0, 9, 4.5, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(-2, 0); g.lineTo(-10, -12 * fl); g.lineTo(5, -1); g.closePath(); g.fill();
      g.beginPath(); g.arc(8, -2, 3, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    // jauge « ciel dégagé »
    if (this.phase === 'play') {
      const bw = Math.min(360, W * .7), by = L.P ? lake + 60 : H - 60;
      g.font = font(800, 16); otext(g, 'CIEL DÉGAGÉ', W / 2, by - 18, '#FFF1C2', INKS, 4);
      rr(g, W / 2 - bw / 2, by, bw, 16, 8); g.fillStyle = 'rgba(0,0,0,.55)'; g.fill();
      const k = Math.min(1, p / .8);
      if (k > .01) { rr(g, W / 2 - bw / 2, by, bw * k, 16, 8); g.fillStyle = goldMetal(g, by, by + 16); g.fill(); }
    }
  }
}

/** Un nuage d'orage (dessiné une fois puis réutilisé). lit = version dorée (éclairée par la lumière divine) */
function cloudSprite(k, lit = false) {
  return cached('cloud' + k + (lit ? 'L' : ''), 200, 120, gg => {
    const puffs = 9;
    for (let i = 0; i < puffs; i++) {
      // les boules restent dans l'image (sinon elles sont coupées net sur les bords)
      const r = 22 + hash2(k + 9, i) * 18, x = r + hash2(k, i) * (200 - 2 * r), y = r + (.25 + hash2(i, k + 3) * .75) * (120 - 2 * r);
      const gr = gg.createRadialGradient(x, y - r * .3, r * .1, x, y, r);
      if (lit) { gr.addColorStop(0, 'rgba(255,236,170,.9)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); }
      else { gr.addColorStop(0, 'rgba(92,100,122,.98)'); gr.addColorStop(.7, 'rgba(48,54,70,.95)'); gr.addColorStop(1, 'rgba(30,34,46,0)'); }
      gg.fillStyle = gr; gg.beginPath(); gg.arc(x, y, r, 0, Math.PI * 2); gg.fill();
    }
  });
}

/** Le vieux tracteur orange tout rouillé (avec la carte posée dessus). (x, y) = le sol sous la roue arrière */
function drawTractor(g, x, y, s, t, card) {
  g.save();
  g.translate(x, y); g.scale(s, s);
  // ombre
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(10, 2, 110, 10, 0, 0, Math.PI * 2); g.fill();
  // carrosserie
  const body = g.createLinearGradient(0, -110, 0, -20);
  body.addColorStop(0, '#F08A2C'); body.addColorStop(1, '#A6501A');
  g.fillStyle = body;
  rr(g, -20, -78, 110, 44, 8); g.fill();                 // capot
  rr(g, -62, -60, 56, 30, 6); g.fill();                  // siège / châssis
  g.fillStyle = 'rgba(90,40,10,.55)';                     // rouille
  for (const [rx, ry, rr2] of [[10, -60, 8], [55, -50, 6], [-40, -45, 7], [75, -70, 4]]) { g.beginPath(); g.arc(rx, ry, rr2, 0, Math.PI * 2); g.fill(); }
  // grille avant
  g.strokeStyle = '#3A2010'; g.lineWidth = 2;
  for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(82, -72 + i * 9); g.lineTo(90, -72 + i * 9); g.stroke(); }
  // arceau de la cabine
  g.strokeStyle = '#2A2A30'; g.lineWidth = 5; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(-60, -60); g.lineTo(-60, -140); g.lineTo(-6, -140); g.lineTo(-6, -60); g.stroke();
  // pot d'échappement
  g.fillStyle = '#2A2A30'; g.fillRect(24, -112, 7, 36);
  // la carte divine, fièrement posée sur le capot
  if (card) {
    g.save(); g.translate(40, -128); g.rotate(-.08 + Math.sin(t * 6) * .03);
    drawFront(g, card, -34, -48, 68, 95, t);
    g.restore();
  }
  // roues (elles tournent)
  for (const [wx, wy, r] of [[-34, -34, 34], [66, -18, 18]]) {
    g.save(); g.translate(wx, wy); g.rotate(t * 14);
    g.fillStyle = '#16161A'; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#2E2E34'; g.lineWidth = r * .22; g.setLineDash([r * .28, r * .22]); g.beginPath(); g.arc(0, 0, r * .86, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#E8B04A'; g.beginPath(); g.arc(0, 0, r * .45, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#8A5A10'; g.lineWidth = 2;
    for (let i = 0; i < 5; i++) { g.rotate(Math.PI * 2 / 5); g.beginPath(); g.moveTo(0, 0); g.lineTo(r * .45, 0); g.stroke(); }
    g.restore();
  }
  g.restore();
}
