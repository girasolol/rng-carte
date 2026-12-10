'use strict';
// Les effets « de film » partagés par tous les écrans : tremblement de caméra, ondes de choc, flashs,
// ralenti, bords rouges quand on se fait taper, petites ondes au clic... et le fond animé (BG).

const FX = {
  t: 0, trauma: 0, ox: 0, oy: 0, rot: 0,
  rings: [], flashes: [], ripples: [], slow: 1, slowT: 0, hurtA: 0, zoomK: 0,
  /** Secousse de caméra (.2 = petit choc, 1 = énorme). Les secousses s'additionnent puis se calment toutes seules. */
  shake(a) { this.trauma = Math.min(1.2, this.trauma + a); },
  /** Flash plein écran d'une couleur [r, g, b] */
  flash(col = WHITE, a = .8, dur = .4) { this.flashes.push({ col: col || WHITE, a, dur, t: 0 }); },
  /** Onde de choc : un anneau qui grandit puis s'efface (col = null : arc-en-ciel) */
  ring(x, y, col, r = 220, dur = .6, w = 14, delay = 0) { this.rings.push({ x, y, col, r, dur, w, t: -delay, h: Math.random() }); },
  /** Ralenti : le jeu tourne à la vitesse f (.3 = 3x plus lent) pendant dur secondes « réelles » */
  slowmo(f, dur) { this.slow = Math.min(this.slow, f); this.slowT = Math.max(this.slowT, dur); },
  /** Petit coup de zoom de la caméra (impact) */
  punch(a) { this.zoomK = Math.max(this.zoomK, a); },
  /** Bords de l'écran qui rougissent */
  hurt(a) { this.hurtA = Math.max(this.hurtA, a); },
  ripple(x, y) { this.ripples.push({ x, y, t: 0 }); },
  /** Renvoie le dt à donner au jeu (plus petit pendant un ralenti) */
  update(dt) {
    this.t += dt;
    let k = 1;
    if (this.slowT > 0) {
      this.slowT -= dt; k = this.slow;
      if (this.slowT <= 0) this.slow = 1;
      else if (this.slowT < .15) k = lerp(1, this.slow, this.slowT / .15); // on ressort du ralenti en douceur
    }
    this.trauma = Math.max(0, this.trauma - dt * 1.5);
    this.zoomK = Math.max(0, this.zoomK - dt * 2.5);
    // secousse « douce » (somme de sinus) : la caméra tremble sans sauter n'importe comment
    const s = this.trauma * this.trauma, t = this.t;
    this.ox = s * 30 * (Math.sin(t * 47.3) * .6 + Math.sin(t * 91.7 + 1.3) * .4);
    this.oy = s * 30 * (Math.sin(t * 53.9 + 2.1) * .6 + Math.sin(t * 83.1 + .4) * .4);
    this.rot = s * .04 * Math.sin(t * 39.7 + 3.3);
    tick(this.rings, dt, r => r.dur);
    tick(this.flashes, dt, f => f.dur);
    tick(this.ripples, dt, () => .45);
    this.hurtA = Math.max(0, this.hurtA - dt * 1.3);
    return dt * k;
  },
  /** Applique la secousse et le zoom (autour du dessin de l'écran) */
  apply(g) {
    if (this.trauma <= 0 && this.zoomK <= 0) return;
    const z = 1 + .04 * eoc(this.zoomK);
    g.translate(W / 2 + this.ox, H / 2 + this.oy); g.rotate(this.rot); g.scale(z, z); g.translate(-W / 2, -H / 2);
  },
  drawRings(g) {
    if (!this.rings.length) return;
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const r of this.rings) {
      if (r.t < 0) continue;
      const p = r.t / r.dur, rad = Math.max(1, r.r * eoc(p)), a = 1 - p;
      const col = a2 => r.col ? rgb(r.col, a2) : hsl(r.h + p * .5, 90, 62, a2);
      g.beginPath(); g.arc(r.x, r.y, rad, 0, Math.PI * 2);
      g.lineWidth = Math.max(.5, r.w * (1 - p * .6) * 2.4); g.strokeStyle = col(a * .18); g.stroke();
      g.lineWidth = Math.max(.5, r.w * (1 - p * .6)); g.strokeStyle = col(a * .75); g.stroke();
      g.lineWidth = Math.max(.5, r.w * .3 * (1 - p)); g.strokeStyle = `rgba(255,255,255,${a * .85})`; g.stroke();
    }
    g.restore();
  },
  drawOverlay(g) {
    for (const r of this.ripples) { // petite onde dorée là où on touche
      const p = r.t / .45, a = 1 - p;
      g.beginPath(); g.arc(r.x, r.y, 6 + 26 * eoc(p), 0, Math.PI * 2);
      g.lineWidth = 2.5 * a + .5; g.strokeStyle = `rgba(244,216,150,${a * .7})`; g.stroke();
    }
    if (this.hurtA > .01) {
      const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .72);
      v.addColorStop(0, 'rgba(255,30,30,0)'); v.addColorStop(1, `rgba(255,30,30,${.55 * this.hurtA})`);
      g.fillStyle = v; g.fillRect(0, 0, W, H);
    }
    for (const f of this.flashes) {
      const p = f.t / f.dur;
      g.fillStyle = rgb(f.col, f.a * (1 - p) * (1 - p));
      g.fillRect(0, 0, W, H);
    }
  },
};

// ----- Le fond : dégradé anthracite, aurores qui ondulent, lignes qui défilent, étoiles et poussières dorées -----
const BG = {
  stars: [], motes: [], tint: [214, 162, 64], want: null, pulseCol: WHITE, pulseA: 0, ready: false,
  init() {
    for (let i = 0; i < 110; i++) this.stars.push({ x: Math.random(), y: Math.random(), z: .25 + Math.random() * .75, ph: Math.random() * 6.28 });
    for (let i = 0; i < 26; i++) this.motes.push({ x: Math.random(), y: Math.random(), z: .4 + Math.random() * .6, ph: Math.random() * 6.28, gold: Math.random() < .6 });
    this.ready = true;
  },
  /** Teinte d'ambiance [r, g, b] (null = or par défaut). Elle change doucement. */
  mood(col) { this.want = col; },
  /** Grosse lueur colorée qui part du centre (révélation, victoire...) */
  pulse(col, a = .5) { this.pulseCol = col || WHITE; this.pulseA = Math.max(this.pulseA, a); },
  update(dt) {
    if (!this.ready) this.init();
    const tg = this.want || THEME.gold;
    this.tint = this.tint.map((v, i) => approach(v, tg[i], 1.8, dt));
    this.pulseA = Math.max(0, this.pulseA - dt * .8);
    for (const s of this.stars) { s.y -= dt * .006 * s.z; s.x -= dt * .002 * s.z; if (s.y < 0) s.y += 1; if (s.x < 0) s.x += 1; }
    for (const m of this.motes) { m.y -= dt * .018 * m.z; if (m.y < -.05) { m.y = 1.05; m.x = Math.random(); } }
  },
  draw(g, t) {
    const M = Math.max(W, H);
    // Tout ce qui est flou (dégradé, aurores, rayon, lueur, vignette) est dessiné dans une petite image
    // 4 fois plus petite, puis étirée sur tout l'écran : même rendu, mais beaucoup moins de calcul.
    const lw = Math.max(8, Math.ceil(W / 4)), lh = Math.max(8, Math.ceil(H / 4));
    if (!this.lo) this.lo = document.createElement('canvas');
    if (this.lo.width !== lw || this.lo.height !== lh) { this.lo.width = lw; this.lo.height = lh; }
    const lg = this.lo.getContext('2d');
    lg.setTransform(lw / W, 0, 0, lh / H, 0, 0); // on dessine avec les mêmes coordonnées que l'écran
    const gr = lg.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, BG_TOP); gr.addColorStop(1, BG_BOTTOM);
    lg.fillStyle = gr; lg.fillRect(0, 0, W, H);
    // Aurores : 3 grosses taches de lumière qui se baladent lentement
    radialGlow(lg, W * (.3 + .15 * Math.sin(t * .11)), H * (.18 + .08 * Math.sin(t * .17)), M * .6, a => rgb(this.tint, a), .1);
    radialGlow(lg, W * (.78 + .1 * Math.sin(t * .13 + 2)), H * (.75 + .1 * Math.sin(t * .09)), M * .55, a => `rgba(70,96,150,${a})`, .12);
    radialGlow(lg, W * (.5 + .3 * Math.sin(t * .07 + 4)), H * (.5 + .2 * Math.sin(t * .1 + 1)), M * .45, a => `rgba(130,80,170,${a})`, .05);
    // Un grand rayon de lumière qui traverse l'écran de temps en temps
    const sw = (t % 11) / 11, bx = -M * .6 + sw * (W + M * 1.2);
    const beam = lg.createLinearGradient(bx - 160, 0, bx + 160, H * .4);
    beam.addColorStop(0, 'rgba(255,240,200,0)'); beam.addColorStop(.5, `rgba(255,240,200,${.035 * Math.sin(sw * Math.PI)})`); beam.addColorStop(1, 'rgba(255,240,200,0)');
    lg.fillStyle = beam; lg.fillRect(0, 0, W, H);
    if (this.pulseA > .01) radialGlow(lg, W / 2, H / 2, M * .8, a => this.pulseCol ? rgb(this.pulseCol, a) : hsl(t * .3, 85, 60, a), this.pulseA * .5);
    // Vignette : les bords sont plus sombres
    const v = lg.createRadialGradient(W / 2, H / 2, M * .38, W / 2, H / 2, M * .78);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.6)');
    lg.fillStyle = v; lg.fillRect(0, 0, W, H);
    g.imageSmoothingEnabled = true;
    g.drawImage(this.lo, 0, 0, W, H);
    // Fines lignes diagonales qui défilent doucement
    const per = 28, off = (t * 7) % per;
    g.drawImage(cached('bg-lines', W + per, H, gg => {
      gg.strokeStyle = 'rgba(255,255,255,.022)'; gg.lineWidth = 1; gg.beginPath();
      for (let i = -H; i < W + per; i += per) { gg.moveTo(i, H); gg.lineTo(i + H, 0); }
      gg.stroke();
    }), -off, 0, W + per, H);
    // Étoiles qui scintillent
    for (const s of this.stars) {
      const a = (.25 + .75 * (.5 + .5 * Math.sin(t * (1 + s.z * 2) + s.ph))) * s.z * .55, sz = .8 + s.z * 1.4;
      g.fillStyle = `rgba(230,236,255,${a})`;
      g.fillRect(s.x * W, s.y * H, sz, sz);
    }
    // Poussières dorées floues qui montent
    for (const m of this.motes) {
      const sz = 18 + 40 * m.z, a = (.25 + .2 * Math.sin(t * .8 + m.ph)) * m.z;
      g.globalAlpha = Math.max(0, a);
      g.drawImage(m.gold ? moteSprite('g', [244, 216, 150]) : moteSprite('s', [170, 190, 230]),
        m.x * W + Math.sin(t * .4 + m.ph) * 20 - sz / 2, m.y * H - sz / 2, sz, sz);
    }
    g.globalAlpha = 1;
  },
};
/** Petite tache de lumière floue (dessinée une fois puis réutilisée) */
function moteSprite(k, col) {
  return cached('mote-' + k, 64, 64, gg => {
    const gr = gg.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, rgb(col, .9)); gr.addColorStop(.35, rgb(col, .35)); gr.addColorStop(1, rgb(col, 0));
    gg.fillStyle = gr; gg.fillRect(0, 0, 64, 64);
  });
}

/** Avance le temps de chaque élément et enlève ceux qui sont finis, sans recréer de tableau (moins de travail pour le ramasse-miettes) */
function tick(arr, dt, dur) {
  let n = 0;
  for (const o of arr) { o.t += dt; if (o.t < dur(o)) arr[n++] = o; }
  arr.length = n;
}
