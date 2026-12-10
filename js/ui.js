'use strict';
// Particules, boutons, icônes, compteur de MemeCoins, boîte à codes, petits dessins (cartouches, viseur, barillet).

/**
 * Les particules. kind :
 *   'glow'  boule de lumière     'star'  étoile à 4 branches   'conf'   confetti
 *   'spark' étincelle filante    'ember' braise qui monte      'smoke'  fumée
 *   'shard' éclat qui tombe      'coin'  petite pièce qui tourne
 *   'heart' petit cœur           'snow'  flocon qui tombe en se balançant
 */
const ADDITIVE = { glow: 1, ember: 1, spark: 1 }; // dessinées en mode « lumière » (les couleurs s'additionnent)
class Particles {
  constructor() { this.l = []; }
  emit(x, y, vx, vy, col, kind) {
    const p = { x, y, vx, vy, kind, life: 0, max: .6 + Math.random() * .9, rot: Math.random() * 6.28, spin: (Math.random() - .5) * 12, h: Math.random() };
    if (kind === 'conf') { p.size = 6 + Math.random() * 6; p.grav = 420; p.drag = 1.6; p.max += .8; }
    else if (kind === 'star') { p.size = 4 + Math.random() * 7; p.grav = 60; p.drag = 2.4; }
    else if (kind === 'spark') { p.size = 1.5 + Math.random() * 2; p.grav = 260; p.drag = 2.6; p.max = .35 + Math.random() * .45; }
    else if (kind === 'ember') { p.size = 1.5 + Math.random() * 2.5; p.grav = -70; p.drag = 1.2; p.max = 1 + Math.random() * 1.2; }
    else if (kind === 'smoke') { p.size = 12 + Math.random() * 18; p.grav = -30; p.drag = 2.2; p.max = 1 + Math.random() * .8; }
    else if (kind === 'shard') { p.size = 6 + Math.random() * 10; p.grav = 900; p.drag = .7; p.max = 1 + Math.random() * .7; p.spin *= 1.6; }
    else if (kind === 'coin') { p.size = 7 + Math.random() * 4; p.grav = 1000; p.drag = .6; p.max = 1.1 + Math.random() * .5; }
    else if (kind === 'heart') { p.size = 7 + Math.random() * 9; p.grav = -60; p.drag = 2; p.max = 1 + Math.random() * .8; p.spin *= .25; }
    else if (kind === 'snow') { p.size = 1.5 + Math.random() * 3; p.grav = 0; p.drag = 0; p.max = 6 + Math.random() * 4; }
    else { p.size = 2 + Math.random() * 4; p.grav = 40; p.drag = 2.2; }
    p.col = col ? mix(col, WHITE, Math.random() * .4) : null;
    this.l.push(p);
    if (this.l.length > 1500) this.l.splice(0, this.l.length - 1500); // trop de particules : on enlève les plus vieilles
  }
  burst(x, y, col, n, min, max, kind) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = min + Math.random() * (max - min);
      const up = kind === 'conf' ? 150 : kind === 'coin' ? 380 : kind === 'shard' ? 200 : kind === 'heart' ? 120 : 0;
      this.emit(x, y, Math.cos(a) * sp, Math.sin(a) * sp - up, col, kind);
    }
  }
  update(dt) {
    // on garde les vivantes en place dans le même tableau (pas de nouveau tableau à chaque image)
    const l = this.l;
    let j = 0;
    for (let i = 0; i < l.length; i++) {
      const p = l[i];
      p.life += dt;
      if (p.life >= p.max) continue;
      const d = Math.exp(-p.drag * dt);
      p.vx *= d; p.vy *= d; p.vy += p.grav * dt;
      if (p.kind === 'snow') p.vx = Math.sin(p.life * 1.7 + p.h * 9) * 22;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt;
      l[j++] = p;
    }
    l.length = j;
  }
  draw(g) {
    // 2 passes : d'abord les particules normales, puis toutes les « lumières » d'un coup
    // (changer le mode de mélange coûte cher : on le fait 2 fois par image au lieu d'une fois par particule)
    for (const p of this.l) if (!ADDITIVE[p.kind]) this.drawOne(g, p);
    g.globalCompositeOperation = 'lighter';
    for (const p of this.l) if (ADDITIVE[p.kind]) this.drawOne(g, p);
    g.globalCompositeOperation = 'source-over';
  }
  drawOne(g, p) {
    const a = 1 - p.life / p.max;
    const cs = x => p.col ? rgb(p.col, x) : hsl(p.h + p.life * .3, 85, 60, x);
    const k = p.kind;
    if (k === 'glow' || k === 'ember') {
      const fl = k === 'ember' ? .6 + .4 * Math.sin(p.life * 25 + p.h * 9) : 1;
      g.fillStyle = cs(a * .35 * fl); g.beginPath(); g.arc(p.x, p.y, p.size * 2, 0, 6.283); g.fill();
      g.fillStyle = p.col ? rgb(mix(p.col, WHITE, .6), a * fl) : hsl(p.h, 85, 85, a * fl);
      g.beginPath(); g.arc(p.x, p.y, p.size / 2, 0, 6.283); g.fill();
    } else if (k === 'spark') {
      g.strokeStyle = p.col ? rgb(mix(p.col, WHITE, .5), a) : hsl(p.h, 90, 75, a);
      g.lineWidth = p.size * a + .3; g.lineCap = 'round';
      g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * .045, p.y - p.vy * .045); g.stroke();
    } else if (k === 'smoke') {
      const sz = p.size * (1 + p.life * 1.8);
      g.fillStyle = `rgba(40,42,48,${a * .3})`;
      g.beginPath(); g.arc(p.x, p.y, sz, 0, 6.283); g.fill();
    } else if (k === 'star') {
      g.fillStyle = cs(a); star(g, p.x, p.y, p.size, p.size * .35, 4, p.rot); g.fill();
    } else if (k === 'snow') {
      g.fillStyle = `rgba(255,255,255,${Math.min(1, a * 3) * .85})`;
      g.beginPath(); g.arc(p.x, p.y, p.size, 0, 6.283); g.fill();
    } else if (k === 'heart') {
      g.save(); g.translate(p.x, p.y); g.rotate(Math.sin(p.rot) * .4);
      const sc = p.size * (1 + .15 * Math.sin(p.life * 12));
      heartPath(g, 0, 0, sc);
      g.fillStyle = p.col ? rgb(p.col, Math.min(1, a * 1.8)) : `rgba(255,90,150,${Math.min(1, a * 1.8)})`; g.fill();
      g.restore();
    } else if (k === 'shard') {
      g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
      const s = p.size;
      g.beginPath(); g.moveTo(0, -s); g.lineTo(s * .7, s * .6); g.lineTo(-s * .5, s * .4); g.closePath();
      g.fillStyle = cs(Math.min(1, a * 1.6)); g.fill();
      g.lineWidth = 1; g.strokeStyle = `rgba(255,255,255,${a * .7})`; g.stroke();
      g.restore();
    } else if (k === 'coin') {
      g.save(); g.translate(p.x, p.y); g.scale(Math.cos(p.rot * 1.5) || .01, 1); g.globalAlpha = Math.min(1, a * 2);
      coin(g, 0, 0, p.size);
      g.restore();
    } else {
      g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
      const f = Math.abs(Math.cos(p.rot * 1.7));
      g.fillStyle = cs(Math.min(1, a * 2));
      g.fillRect(-p.size / 2, -p.size * .3 * f, p.size, p.size * .6 * f + .5);
      g.restore();
    }
  }
}
/** Forme de cœur centrée sur (x, y), taille s */
function heartPath(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * .9);
  g.bezierCurveTo(x - s * 1.4, y + s * .1, x - s * .9, y - s * 1.1, x, y - s * .35);
  g.bezierCurveTo(x + s * .9, y - s * 1.1, x + s * 1.4, y + s * .1, x, y + s * .9);
  g.closePath();
}

const ptr = { x: -999, y: -999, down: false, sx: 0, sy: 0, lastY: 0, drag: false, mouse: true };

// ----- Icônes (dessinées en traits blancs, centrées sur cx, cy, taille s) -----
const ICONS = {
  play(g, s) { g.beginPath(); g.moveTo(-s * .35, -s * .45); g.lineTo(s * .5, 0); g.lineTo(-s * .35, s * .45); g.closePath(); g.fill(); },
  cards(g, s) {
    g.save(); g.rotate(-.25); rr(g, -s * .55, -s * .42, s * .62, s * .84, s * .1); g.stroke(); g.restore();
    g.save(); g.rotate(.18); rr(g, -s * .15, -s * .45, s * .62, s * .84, s * .1); g.fillStyle = 'rgba(255,255,255,.25)'; g.fill(); g.stroke(); g.restore();
  },
  shop(g, s) {
    rr(g, -s * .45, -s * .15, s * .9, s * .6, s * .1); g.stroke();
    g.beginPath(); g.arc(0, -s * .15, s * .25, Math.PI, 0); g.stroke();
  },
  gear(g, s) {
    g.beginPath();
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = i % 2 ? s * .36 : s * .5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.stroke();
    g.beginPath(); g.arc(0, 0, s * .15, 0, Math.PI * 2); g.stroke();
  },
  swords(g, s) {
    for (const k of [-1, 1]) {
      g.save(); g.scale(k, 1);
      g.beginPath(); g.moveTo(-s * .45, -s * .45); g.lineTo(s * .3, s * .3); g.stroke();
      g.beginPath(); g.moveTo(s * .12, s * .45); g.lineTo(s * .45, s * .12); g.stroke();
      g.restore();
    }
  },
  key(g, s) {
    g.beginPath(); g.arc(-s * .22, 0, s * .2, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(0, 0); g.lineTo(s * .5, 0); g.moveTo(s * .38, 0); g.lineTo(s * .38, s * .18); g.moveTo(s * .25, 0); g.lineTo(s * .25, s * .14); g.stroke();
  },
  back(g, s) { g.beginPath(); g.moveTo(s * .4, 0); g.lineTo(-s * .4, 0); g.moveTo(-s * .1, -s * .3); g.lineTo(-s * .4, 0); g.lineTo(-s * .1, s * .3); g.stroke(); },
  close(g, s) { g.beginPath(); g.moveTo(-s * .3, -s * .3); g.lineTo(s * .3, s * .3); g.moveTo(s * .3, -s * .3); g.lineTo(-s * .3, s * .3); g.stroke(); },
  check(g, s) { g.beginPath(); g.moveTo(-s * .35, 0); g.lineTo(-s * .08, s * .28); g.lineTo(s * .4, -s * .3); g.stroke(); },
  eye(g, s) {
    g.beginPath(); g.moveTo(-s * .5, 0); g.quadraticCurveTo(0, -s * .45, s * .5, 0); g.quadraticCurveTo(0, s * .45, -s * .5, 0); g.stroke();
    g.beginPath(); g.arc(0, 0, s * .14, 0, Math.PI * 2); g.fill();
  },
  coins(g, s) { coin(g, -s * .12, s * .08, s * .32); coin(g, s * .14, -s * .1, s * .32); },
  target(g, s) {
    g.beginPath(); g.arc(0, 0, s * .4, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(0, 0, s * .15, 0, Math.PI * 2); g.fill();
  },
  stop(g, s) { rr(g, -s * .3, -s * .3, s * .6, s * .6, s * .08); g.fill(); },
  magic(g, s) { star(g, 0, 0, s * .5, s * .2, 4, 0); g.fill(); },
  gift(g, s) {
    rr(g, -s * .42, -s * .12, s * .84, s * .56, s * .06); g.stroke();
    rr(g, -s * .48, -s * .3, s * .96, s * .2, s * .05); g.stroke();
    g.beginPath(); g.moveTo(0, -s * .3); g.lineTo(0, s * .44); g.stroke();
    g.beginPath(); g.ellipse(-s * .14, -s * .38, s * .14, s * .08, -.5, 0, Math.PI * 2); g.ellipse(s * .14, -s * .38, s * .14, s * .08, .5, 0, Math.PI * 2); g.stroke();
  },
  crown(g, s) {
    g.beginPath(); g.moveTo(-s * .45, s * .3); g.lineTo(-s * .5, -s * .25); g.lineTo(-s * .2, 0); g.lineTo(0, -s * .38); g.lineTo(s * .2, 0);
    g.lineTo(s * .5, -s * .25); g.lineTo(s * .45, s * .3); g.closePath(); g.fill();
  },
  bolt(g, s) {
    g.beginPath(); g.moveTo(s * .12, -s * .5); g.lineTo(-s * .3, s * .08); g.lineTo(-s * .02, s * .08); g.lineTo(-s * .14, s * .5);
    g.lineTo(s * .3, -s * .1); g.lineTo(s * .02, -s * .1); g.closePath(); g.fill();
  },
  speed(g, s) {
    for (const o of [-.22, .12]) { g.beginPath(); g.moveTo(s * (o - .1), -s * .3); g.lineTo(s * (o + .2), 0); g.lineTo(s * (o - .1), s * .3); g.stroke(); }
  },
  skull(g, s) {
    g.beginPath(); g.arc(0, -s * .08, s * .38, Math.PI * .85, Math.PI * .15); g.lineTo(s * .2, s * .42); g.lineTo(-s * .2, s * .42); g.closePath(); g.stroke();
    g.beginPath(); g.arc(-s * .14, -s * .05, s * .09, 0, Math.PI * 2); g.arc(s * .14, -s * .05, s * .09, 0, Math.PI * 2); g.fill();
  },
};
function icon(g, name, cx, cy, s, col = '#fff') {
  const f = ICONS[name];
  if (!f) return;
  g.save();
  g.translate(cx, cy);
  g.strokeStyle = col; g.fillStyle = col; g.lineWidth = Math.max(1.5, s * .13); g.lineCap = 'round'; g.lineJoin = 'round';
  f(g, s);
  g.restore();
}
/** Icône choisie toute seule selon le texte du bouton (on peut aussi la donner avec opt.icon) */
const AUTO_ICONS = [['RETOUR', 'back'], ['FERMER', 'close'], ['ANNULER', 'close'], ['COLLECTION', 'cards'], ['MA COLLECTION', 'cards'],
  ['TOUTES', 'cards'], ['MARKET', 'shop'], ['GADGETS', 'gear'], ['BOSS', 'skull'], ['CODES', 'key'], ['OUVRIR', 'play'], ['CONTINUER', 'play'],
  ['COMBATTRE', 'swords'], ['VALIDER', 'check'], ['TOUT RÉVÉLER', 'eye'], ['VENDRE', 'coins'], ['ÉQUIPE AUTO', 'magic'], ['STOP', 'stop'],
  ['NOUVELLE CIBLE', 'target'], ['UTILISER', 'play'], ['ROULETTE', 'target'], ['AVENT', 'gift'], ['PASS', 'crown'], ['RÉCUPÉRER', 'gift'],
  ['TOUT RÉCUPÉRER', 'gift'], ['RÉCOLTER', 'coins'], ['ULTIME', 'bolt'], ['PASSER', 'speed'], ['MISSIONS', 'check'], ['RÉCOMPENSES', 'gift'],
  ['REVOIR', 'play'], ['ACTIF', 'check']];

class Btn {
  constructor(text, c1, c2, onClick, opt = {}) {
    Object.assign(this, { text, c1, c2, onClick, x: 0, y: 0, w: 0, h: 0, hover: 0, appear: 1, visible: true, enabled: true, press: 0, wig: 0, over: false });
    this.price = opt.price || 0;
    this.onDisabled = opt.onDisabled || null;
    this.icon = opt.icon; // nom d'une icône de ICONS (sinon choisie selon le texte, '' = aucune)
    this.sfx = opt.sfx || (text === 'RETOUR' || text === 'FERMER' ? 'back' : 'click');
    this.ripples = [];
  }
  set(x, y, w, h) { this.x = x; this.y = y; this.w = w; this.h = h; return this; }
  show(v) { if (v && !this.visible) this.appear = 0; this.visible = v; }
  has(px, py) { return this.visible && px >= this.x && px <= this.x + this.w && py >= this.y && py <= this.y + this.h; }
  update(dt) {
    const over = this.has(ptr.x, ptr.y) && this.enabled;
    if (over && !this.over && ptr.mouse) SFX.play('hover');
    this.over = over;
    this.hover = approach(this.hover, over ? 1 : 0, 12, dt);
    this.appear = Math.min(1, this.appear + dt * 3);
    this.press = Math.max(0, this.press - dt * 5);
    this.wig = Math.max(0, this.wig - dt * 3);
    for (const r of this.ripples) r.t += dt;
    this.ripples = this.ripples.filter(r => r.t < .5);
    if (over) game.cursor = true;
  }
  click(px, py) {
    if (!this.has(px, py)) return false;
    if (this.enabled) {
      this.press = 1;
      this.ripples.push({ x: px, y: py, t: 0 });
      SFX.play(this.sfx);
      this.onClick();
    } else {
      this.wig = 1; // le bouton fait « non » de la tête
      SFX.play('error');
      if (this.onDisabled) this.onDisabled();
    }
    return true;
  }
  iconName() {
    if (this.icon !== undefined) return this.icon;
    const f = AUTO_ICONS.find(([k]) => this.text.startsWith(k));
    return f ? f[1] : '';
  }
  draw(g, t) {
    if (!this.visible) return;
    const { x, w, h } = this, r = h / 2, depth = 5;
    const y = this.y - 2 * this.hover + 4 * this.press; // la face s'enfonce quand on appuie
    const cx = x + w / 2, cy = y + h / 2;
    g.save();
    const sc = (1 + .04 * this.hover) * eob(this.appear);
    g.translate(cx + Math.sin(this.wig * 30) * 7 * this.wig, this.y + h / 2); g.scale(sc, sc); g.translate(-cx, -this.y - h / 2);
    const a = this.enabled ? this.c1 : [72, 76, 86], b = this.enabled ? this.c2 : [48, 51, 58];
    // ombre au sol + tranche du bouton (effet 3D)
    rr(g, x + 2, this.y + depth + 6, w - 4, h, r); g.fillStyle = 'rgba(0,0,0,.35)'; g.fill();
    rr(g, x, this.y + depth, w, h, r); g.fillStyle = rgb(mix(b, BLACK, .45)); g.fill();
    if (this.enabled) glowRR(g, x, y, w, h, r, al => rgb(this.c1, al), .2 + .7 * this.hover + .1 * Math.sin(t * 4), 16);
    rr(g, x, y, w, h, r);
    const gr = g.createLinearGradient(x, y, x + w * .3, y + h);
    gr.addColorStop(0, rgb(mix(a, WHITE, .08 * this.hover))); gr.addColorStop(1, rgb(b));
    g.fillStyle = gr; g.fill();
    g.save(); g.clip();
    // reflet en haut
    const gl = g.createLinearGradient(0, y, 0, y + h * .55);
    gl.addColorStop(0, 'rgba(255,255,255,.38)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gl; g.fillRect(x, y, w, h * .55);
    // ombre en bas
    const gd = g.createLinearGradient(0, y + h * .6, 0, y + h);
    gd.addColorStop(0, 'rgba(0,0,0,0)'); gd.addColorStop(1, 'rgba(0,0,0,.22)');
    g.fillStyle = gd; g.fillRect(x, y + h * .6, w, h * .4);
    if (this.enabled) { // éclat qui traverse le bouton
      const p = (t % 2.6) / 2.6, bx = x - 80 + p * (w + 160);
      g.beginPath(); g.moveTo(bx, y); g.lineTo(bx + 30, y); g.lineTo(bx + 10, y + h); g.lineTo(bx - 20, y + h); g.closePath();
      g.fillStyle = `rgba(255,255,255,${.18 + .12 * this.hover})`; g.fill();
    }
    for (const rp of this.ripples) { // onde quand on clique
      const p = rp.t / .5;
      g.beginPath(); g.arc(rp.x, rp.y + (y - this.y), w * eoc(p), 0, Math.PI * 2);
      g.fillStyle = `rgba(255,255,255,${.35 * (1 - p)})`; g.fill();
    }
    g.restore();
    rr(g, x + .5, y + .5, w - 1, h - 1, r); g.lineWidth = 2; g.strokeStyle = `rgba(255,255,255,${this.enabled ? .4 + .3 * this.hover : .15})`; g.stroke();
    // contenu : [icône] texte [pièce prix]
    const size = Math.min(20, h * .36);
    const fill = this.enabled ? '#fff' : '#9AA0AC', out = 'rgba(14,16,20,.6)';
    const ic = this.iconName(), priceTxt = this.price ? fmtNum(this.price) : '';
    let sz = size, tw, iw, pw, cr, total;
    for (let k = 0; k < 3; k++) {
      g.font = font(800, sz);
      tw = g.measureText(this.text).width;
      iw = ic ? sz * 1.15 + sz * .45 : 0;
      cr = sz * .62;
      pw = priceTxt ? sz * .6 + cr * 2 + 6 + g.measureText(priceTxt).width : 0;
      total = iw + tw + pw;
      if (total <= w - 30) break;
      sz *= (w - 30) / total;
    }
    let px = cx - total / 2;
    g.font = font(800, sz);
    if (ic) {
      g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowOffsetY = 1.5;
      icon(g, ic, px + sz * .57, cy, sz * 1.15, fill);
      g.restore();
      px += iw;
    }
    otext(g, this.text, px, cy + 1, fill, out, 4, 'left');
    px += tw;
    if (priceTxt) {
      px += sz * .6;
      coin(g, px + cr, cy, cr);
      g.font = font(800, sz);
      otext(g, priceTxt, px + cr * 2 + 6, cy + 1, fill, out, 4, 'left');
    }
    g.restore();
  }
}

/** Pastille des MemeCoins (en haut de chaque écran). Elle grossit quand des pièces arrivent. */
function coinChip(g, x, y, alignRight = false) {
  const inf = isInfinite(); // code « Mc Pao » : ∞ + temps restant
  const txt = inf ? '∞' : fmtNum(game.coinsShown), timer = inf ? fmtTime(infiniteLeft()) : '';
  g.font = font(800, 16);
  const tw = inf ? g.measureText(timer).width + 12 : 0;
  g.font = font(800, inf ? 30 : 22);
  const w = g.measureText(txt).width + 70 + tw, h = 48;
  if (alignRight) x -= w;
  const pop = game.coinPop, sc = 1 + .2 * eob(Math.min(1, pop)) * pop;
  g.save();
  g.translate(x + w / 2, y + h / 2); g.scale(sc, sc); g.translate(-x - w / 2, -y - h / 2);
  glowRR(g, x, y, w, h, h / 2, a => inf ? hsl(game.t * .3, 85, 62, a) : `rgba(255,199,44,${a})`, inf ? .7 : .15 + pop * 1.2, 14);
  rr(g, x, y, w, h, h / 2); g.fillStyle = PANEL; g.fill();
  g.save(); g.clip(); // reflet qui passe
  const p = ((game.t + 1) % 5) / 5, bx = x - 60 + p * (w + 120);
  const sh = g.createLinearGradient(bx - 30, 0, bx + 30, 0);
  sh.addColorStop(0, 'rgba(255,230,150,0)'); sh.addColorStop(.5, 'rgba(255,230,150,.12)'); sh.addColorStop(1, 'rgba(255,230,150,0)');
  g.fillStyle = sh; g.fillRect(x, y, w, h);
  g.restore();
  g.lineWidth = 2; g.strokeStyle = inf ? hsl(game.t * .3, 85, 65) : `rgba(255,199,44,${.5 + .5 * Math.min(1, pop)})`; g.stroke();
  // la pièce fait un tour sur elle-même de temps en temps
  const spin = (game.t % 4) < .7 ? Math.cos((game.t % 4) / .7 * Math.PI * 2) : 1;
  g.save(); g.translate(x + 25, y + h / 2); g.scale(Math.abs(spin) < .08 ? .08 : spin, 1);
  coin(g, 0, 0, 15);
  g.restore();
  g.textAlign = 'left'; g.textBaseline = 'middle';
  g.font = font(800, inf ? 30 : 22); g.fillStyle = '#FFE58A';
  g.fillText(txt, x + 47, y + h / 2 + (inf ? 1 : 2));
  if (inf) {
    g.font = font(800, 16); g.fillStyle = 'rgba(255,255,255,.7)';
    g.fillText(timer, x + w - tw - 14, y + h / 2 + 2);
  }
  g.restore();
  game.coinTarget = { x: x + 25, y: y + h / 2 };
  game.chipBox = { x, y, w, h, right: alignRight };
}

/**
 * Boîte « code secret » : un vrai champ texte HTML par-dessus le canvas (pour avoir le clavier sur mobile).
 * onSubmit(code) renvoie un message d'erreur (la boîte reste ouverte) ou null (la boîte se ferme).
 */
const CodeBox = {
  open: false,
  show(sub, onSubmit) {
    const box = document.getElementById('codeBox'), input = document.getElementById('codeInput');
    const err = document.getElementById('codeErr');
    document.getElementById('codeSub').textContent = sub;
    err.textContent = ''; input.value = '';
    this.onSubmit = onSubmit; this.open = true;
    box.hidden = false;
    SFX.play('zoom');
    requestAnimationFrame(() => box.classList.add('show'));
    setTimeout(() => input.focus(), 50);
  },
  hide() {
    const box = document.getElementById('codeBox');
    this.open = false; box.classList.remove('show');
    setTimeout(() => { if (!this.open) box.hidden = true; }, 200);
  },
  init() {
    const form = document.getElementById('codeForm'), input = document.getElementById('codeInput');
    const err = document.getElementById('codeErr'), card = form;
    form.addEventListener('submit', e => {
      e.preventDefault();
      const msg = this.onSubmit ? this.onSubmit(input.value) : null;
      if (msg) {
        err.textContent = msg;
        SFX.play('error');
        card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); // petite secousse
        input.select();
      } else this.hide();
    });
    document.getElementById('codeCancel').addEventListener('click', () => { SFX.play('back'); this.hide(); });
    document.getElementById('codeBox').addEventListener('pointerdown', e => { if (e.target.id === 'codeBox') this.hide(); });
    input.addEventListener('keydown', e => { if (e.key === 'Escape') this.hide(); else SFX.play('tick'); e.stopPropagation(); });
  },
};
CodeBox.init();
/**
 * Ouvre la boîte à codes et utilise le code tapé (voir redeemCode dans state.js).
 * onCard(card, isNew) si le code donne une carte, onInfinite() pour le code des MemeCoins infinis.
 */
function promptCode(sub, onCard, onInfinite) {
  CodeBox.show(sub, raw => {
    if (!String(raw).trim()) return 'Tape un code !';
    const res = redeemCode(raw);
    if (res.err === 'faux') return 'Code faux…';
    if (res.err === 'utilise') return 'Code déjà utilisé !';
    if (res.infinite) {
      SFX.play('unlock');
      game.toast('∞ MemeCoins infinis pendant 5 min ! ∞', GOLD_L);
      if (onInfinite) onInfinite();
    } else onCard(res.card, count(res.card.id) === 1);
    return null;
  });
}

/** Une cartouche (fusil à re-tirage) : douille dorée + pointe, ou vide en gris */
function shell(g, x, y, s, full) {
  const w = 10 * s, h = 26 * s;
  g.save();
  rr(g, x - w / 2, y - h / 2 + 7 * s, w, h - 7 * s, 2 * s);
  if (full) {
    const sg = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    sg.addColorStop(0, '#8E1F1C'); sg.addColorStop(.4, '#E0443F'); sg.addColorStop(1, '#7A1816');
    g.fillStyle = sg;
  } else g.fillStyle = 'rgba(255,255,255,.12)';
  g.fill();
  rr(g, x - w / 2, y + h / 2 - 7 * s, w, 7 * s, 1.5 * s);
  g.fillStyle = full ? goldMetal(g, y + h / 2 - 7 * s, y + h / 2) : 'rgba(255,255,255,.18)'; g.fill();
  g.beginPath(); g.moveTo(x - w / 2, y - h / 2 + 7 * s); g.quadraticCurveTo(x, y - h / 2 - 3 * s, x + w / 2, y - h / 2 + 7 * s);
  g.fillStyle = full ? '#8E1F1C' : 'rgba(255,255,255,.08)'; g.fill();
  g.restore();
}
/** Pastille « cartouches » : 3 douilles + recharge. Renvoie sa largeur. */
function ammoChip(g, x, y, alignRight = false) {
  const h = 48, sub = state.ammoLock && state.ammo ? 'ce booster seulement !'
    : state.ammo < AMMO_MAX ? `recharge dans ${reloadLeft()}` : 'chargé !';
  g.font = font(700, 13);
  const w = 30 + AMMO_MAX * 16 + 12 + g.measureText(sub).width + 18;
  if (alignRight) x -= w;
  if (state.ammo) glowRR(g, x, y, w, h, h / 2, a => `rgba(224,68,63,${a})`, .3 + .15 * Math.sin(game.t * 4), 10);
  rr(g, x, y, w, h, h / 2); g.fillStyle = PANEL; g.fill();
  g.lineWidth = 2; g.strokeStyle = state.ammo ? 'rgba(224,68,63,.85)' : 'rgba(255,255,255,.18)'; g.stroke();
  for (let i = 0; i < AMMO_MAX; i++) shell(g, x + 26 + i * 16, y + h / 2, 1, i < state.ammo);
  g.fillStyle = 'rgba(255,255,255,.7)'; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillText(sub, x + 30 + AMMO_MAX * 16, y + h / 2 + 1);
  return w;
}
/** Viseur rouge (survol d'une carte qu'on peut re-tirer) */
function crosshair(g, x, y, r, a, t) {
  g.save();
  g.globalAlpha = a; g.translate(x, y);
  radialGlow(g, 0, 0, r * 1.6, al => `rgba(255,60,60,${al})`, .25);
  g.rotate(t * .8);
  const pr = r * (1 + .06 * Math.sin(t * 8));
  g.strokeStyle = '#FF4B4B'; g.lineWidth = 3; g.lineCap = 'round';
  g.shadowColor = 'rgba(255,60,60,.8)'; g.shadowBlur = 10 * SC * DPR;
  g.beginPath(); g.arc(0, 0, pr, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(0, 0, pr * .25, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 4; i++) {
    g.rotate(Math.PI / 2);
    g.beginPath(); g.moveTo(pr * .55, 0); g.lineTo(pr * 1.3, 0); g.stroke();
  }
  g.restore();
}

/** Barillet de revolver (gadget Roulette russe) : 6 chambres, une seule balle (en haut quand rot = 0) */
function cylinder(g, x, y, r, rot, live = true) {
  g.save();
  g.translate(x, y); g.rotate(rot);
  const body = g.createRadialGradient(-r * .35, -r * .35, r * .1, 0, 0, r);
  body.addColorStop(0, '#C3CAD6'); body.addColorStop(.5, '#6E7889'); body.addColorStop(1, '#2A2F38');
  g.beginPath();
  for (let i = 0; i < 6; i++) { // bord festonné entre les chambres
    const a = i / 6 * Math.PI * 2 + Math.PI / 6;
    g.arc(Math.cos(a) * r * .18, Math.sin(a) * r * .18, r * .86, a - .62, a + .62);
  }
  g.closePath(); g.fillStyle = body; g.fill();
  g.lineWidth = Math.max(1, r * .04); g.strokeStyle = '#1A1D23'; g.stroke();
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 - Math.PI / 2, cx = Math.cos(a) * r * .55, cy = Math.sin(a) * r * .55;
    g.beginPath(); g.arc(cx, cy, r * .2, 0, Math.PI * 2); g.fillStyle = '#0D0F12'; g.fill();
    if (i === 0 && live) { // la balle
      const b = g.createRadialGradient(cx - r * .06, cy - r * .06, 0, cx, cy, r * .17);
      b.addColorStop(0, '#FFF1CC'); b.addColorStop(.6, '#D6A240'); b.addColorStop(1, '#8C621C');
      g.beginPath(); g.arc(cx, cy, r * .15, 0, Math.PI * 2); g.fillStyle = b; g.fill();
    }
  }
  g.beginPath(); g.arc(0, 0, r * .14, 0, Math.PI * 2); g.fillStyle = '#9AA3B2'; g.fill();
  g.lineWidth = Math.max(1, r * .03); g.strokeStyle = '#1A1D23'; g.stroke();
  // reflet métallique fixe (ne tourne pas avec le barillet)
  g.rotate(-rot);
  const hl = g.createLinearGradient(-r, -r, r, r);
  hl.addColorStop(0, 'rgba(255,255,255,.25)'); hl.addColorStop(.45, 'rgba(255,255,255,0)');
  g.beginPath(); g.arc(0, 0, r * .9, 0, Math.PI * 2); g.fillStyle = hl; g.fill();
  g.restore();
}

/** Texte « titre de film » : chaque lettre arrive l'une après l'autre en grossissant (age = temps depuis l'apparition) */
function slamText(g, txt, cx, cy, size, age, fillFn, outline = INKS, stagger = .045) {
  g.font = font(800, size);
  const ws = [...txt].map(ch => g.measureText(ch).width), total = ws.reduce((a, b) => a + b, 0);
  let x = cx - total / 2;
  [...txt].forEach((ch, i) => {
    const p = clamp((age - i * stagger) / .28);
    if (p > 0 && ch !== ' ') {
      const s = lerp(2.6, 1, eob(p)), a = clamp(p * 2.5);
      g.save();
      g.globalAlpha *= a;
      g.translate(x + ws[i] / 2, cy); g.scale(s, s);
      otext(g, ch, 0, 0, fillFn(i), outline, size * .16);
      g.restore();
    }
    x += ws[i];
  });
}

/** Booster spécial (type = clé de SPECIAL_PACKS) : le paquet normal, teinté de sa couleur, avec son nom */
function drawSpecialPack(g, type, cx, cy, w, h, t, tilt = 0) {
  const P = SPECIAL_PACKS[type], c = P.col, s = w / 210;
  radialGlow(g, cx, cy, h * .75, a => type === 'myth' ? hsl(t * .3, 90, 62, a) : rgb(c, a), .35 + .1 * Math.sin(t * 3));
  drawPack(g, cx, cy, w, h, t, true, tilt);
  g.save();
  packPath(g, cx - w / 2, cy - h / 2, w, h); g.clip();
  g.globalCompositeOperation = 'color'; // garde les reliefs du paquet, change juste la couleur
  if (type === 'myth') {
    const gr = g.createLinearGradient(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2);
    for (let i = 0; i <= 6; i++) gr.addColorStop(i / 6, hsl(t * .2 + i / 6, 90, 55));
    g.fillStyle = gr;
  } else g.fillStyle = rgb(c);
  g.globalAlpha = type === 'gold' ? .55 : .75;
  g.fillRect(cx - w / 2, cy - h / 2, w, h);
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  if (type === 'xmas') { // flocons
    g.fillStyle = 'rgba(255,255,255,.75)';
    for (let i = 0; i < 9; i++) {
      const fx = cx - w / 2 + hash2(i, 3) * w, fy = cy - h / 2 + ((hash2(i, 5) * h + t * 14 * s) % h);
      star(g, fx, fy, 5 * s, 1.5 * s, 6, 0); g.fill();
    }
  }
  g.restore();
  // étiquette avec le nom
  g.font = font(800, Math.max(9, 15 * s));
  const tw = Math.max(g.measureText(P.name).width + 16 * s, w * .74), ly = cy + h * .363 - 14 * s; // cache le texte « BOOSTER • 3 CARTES »
  rr(g, cx - tw / 2, ly, tw, 28 * s, 14 * s); g.fillStyle = 'rgba(10,11,14,.92)'; g.fill();
  g.lineWidth = 1.5 * s; g.strokeStyle = type === 'myth' ? hsl(t * .3, 90, 70) : rgb(mix(c, WHITE, .4)); g.stroke();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(P.name, cx, ly + 14.5 * s);
}

/** Icône d'une récompense (calendrier, pass) centrée sur (x, y), taille s */
function rewardIcon(g, r, x, y, s, t) {
  if (r.pack) { drawSpecialPack(g, r.pack, x, y, s * .62, s * .88, t); return; }
  if (r.boosters) {
    const n = Math.min(3, r.boosters);
    for (let i = n - 1; i >= 0; i--) {
      g.save(); g.translate(x + (i - (n - 1) / 2) * s * .16, y + i * s * .03); g.rotate((i - (n - 1) / 2) * .14);
      drawPack(g, 0, 0, s * .5, s * .71, t + i, i === 0);
      g.restore();
    }
    pillTxt(g, 'x' + r.boosters, x + s * .3, y + s * .32, s * .26, GOLD_L);
    return;
  }
  if (r.xp && !r.coins) {
    radialGlow(g, x, y, s * .6, a => `rgba(170,120,255,${a})`, .5);
    g.fillStyle = '#B48CFF'; star(g, x, y, s * .42, s * .2, 5, Math.sin(t) * .2); g.fill();
    g.lineWidth = s * .04; g.strokeStyle = '#fff'; g.stroke();
    g.font = font(800, s * .2); otext(g, 'XP', x, y + s * .03, '#fff', '#3A1D6E', s * .06);
    return;
  }
  if (r.ammo && !r.coins) { for (let k = 0; k < 3; k++) shell(g, x + (k - 1) * s * .22, y, s * .03, true); return; }
  // pile de pièces
  const n = r.coins >= 5000 ? 5 : r.coins >= 1000 ? 4 : 3;
  radialGlow(g, x, y, s * .6, a => `rgba(255,200,60,${a})`, .35);
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 + t * .3, rr2 = i ? s * .17 : 0;
    coin(g, x + Math.cos(a) * rr2 * (i ? 1 : 0), y + Math.sin(a) * rr2 * .6 * (i ? 1 : 0) - i * s * .02, s * .2);
  }
  if (r.ammo || r.xp) pillTxt(g, r.ammo ? '+ fusil' : '+ XP', x, y + s * .38, s * .2, r.ammo ? '#FF8A8A' : '#C9A2FF');
}
/** Petite étiquette arrondie avec un texte */
function pillTxt(g, txt, x, y, size, col) {
  g.font = font(800, size);
  const w = g.measureText(txt).width + size * .9;
  rr(g, x - w / 2, y - size * .62, w, size * 1.24, size * .62); g.fillStyle = 'rgba(10,11,14,.9)'; g.fill();
  g.lineWidth = Math.max(1, size * .08); g.strokeStyle = col; g.stroke();
  g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, x, y + size * .05);
}
