'use strict';
// Particules, fond animé, boutons et compteur de MemeCoins.

class Particles {
  constructor() { this.l = []; }
  emit(x, y, vx, vy, col, kind) {
    const p = { x, y, vx, vy, kind, life: 0, max: .6 + Math.random() * .9, rot: Math.random() * 6.28, spin: (Math.random() - .5) * 12, h: Math.random() };
    if (kind === 'conf') { p.size = 6 + Math.random() * 6; p.grav = 420; p.drag = 1.6; p.max += .8; }
    else if (kind === 'star') { p.size = 4 + Math.random() * 7; p.grav = 60; p.drag = 2.4; }
    else { p.size = 2 + Math.random() * 4; p.grav = 40; p.drag = 2.2; }
    p.col = col ? mix(col, WHITE, Math.random() * .4) : null;
    this.l.push(p);
  }
  burst(x, y, col, n, min, max, kind) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = min + Math.random() * (max - min);
      this.emit(x, y, Math.cos(a) * sp, Math.sin(a) * sp - (kind === 'conf' ? 150 : 0), col, kind);
    }
  }
  update(dt) {
    for (const p of this.l) {
      p.life += dt;
      const d = Math.exp(-p.drag * dt);
      p.vx *= d; p.vy *= d; p.vy += p.grav * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt;
    }
    this.l = this.l.filter(p => p.life < p.max);
  }
  draw(g) {
    for (const p of this.l) {
      const a = 1 - p.life / p.max;
      const cs = x => p.col ? rgb(p.col, x) : hsl(p.h, 85, 60, x);
      if (p.kind === 'glow') {
        g.globalCompositeOperation = 'lighter';
        g.fillStyle = cs(a * .35); g.beginPath(); g.arc(p.x, p.y, p.size * 2, 0, 6.283); g.fill();
        g.fillStyle = p.col ? rgb(mix(p.col, WHITE, .6), a) : hsl(p.h, 85, 85, a);
        g.beginPath(); g.arc(p.x, p.y, p.size / 2, 0, 6.283); g.fill();
        g.globalCompositeOperation = 'source-over';
      } else if (p.kind === 'star') {
        g.fillStyle = cs(a); star(g, p.x, p.y, p.size, p.size * .35, 4, p.rot); g.fill();
      } else {
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
        const f = Math.abs(Math.cos(p.rot * 1.7));
        g.fillStyle = cs(Math.min(1, a * 2));
        g.fillRect(-p.size / 2, -p.size * .3 * f, p.size, p.size * .6 * f + .5);
        g.restore();
      }
    }
  }
}

// Fond sobre : dégradé anthracite, fines lignes diagonales et une lueur dorée très légère.
const BG = {
  update() {},
  draw(g, t) {
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, BG_TOP); gr.addColorStop(1, BG_BOTTOM);
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.drawImage(cached('bg-lines', W, H, gg => {
      gg.strokeStyle = 'rgba(255,255,255,.025)'; gg.lineWidth = 1; gg.beginPath();
      for (let i = -H; i < W; i += 28) { gg.moveTo(i, H); gg.lineTo(i + H, 0); }
      gg.stroke();
    }), 0, 0, W, H);
    radialGlow(g, W * .5 + Math.sin(t * .15) * 80, H * .15, Math.max(W, H) * .55, a => `rgba(214,162,64,${a})`, .07);
    radialGlow(g, W * .5, H * 1.05, Math.max(W, H) * .5, a => `rgba(96,108,128,${a})`, .12);
    const v = g.createRadialGradient(W / 2, H / 2, Math.max(W, H) * .4, W / 2, H / 2, Math.max(W, H) * .75);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)');
    g.fillStyle = v; g.fillRect(0, 0, W, H);
  },
};

const ptr = { x: -999, y: -999, down: false, sx: 0, sy: 0, lastY: 0, drag: false, mouse: true };

class Btn {
  constructor(text, c1, c2, onClick, opt = {}) {
    Object.assign(this, { text, c1, c2, onClick, x: 0, y: 0, w: 0, h: 0, hover: 0, appear: 1, visible: true, enabled: true, press: 0 });
    this.price = opt.price || 0;
    this.onDisabled = opt.onDisabled || null;
  }
  set(x, y, w, h) { this.x = x; this.y = y; this.w = w; this.h = h; return this; }
  show(v) { if (v && !this.visible) this.appear = 0; this.visible = v; }
  has(px, py) { return this.visible && px >= this.x && px <= this.x + this.w && py >= this.y && py <= this.y + this.h; }
  update(dt) {
    const over = this.has(ptr.x, ptr.y) && this.enabled;
    this.hover = approach(this.hover, over ? 1 : 0, 12, dt);
    this.appear = Math.min(1, this.appear + dt * 3);
    this.press = Math.max(0, this.press - dt * 5);
    if (over) game.cursor = true;
  }
  click(px, py) {
    if (!this.has(px, py)) return false;
    if (this.enabled) { this.press = 1; this.onClick(); } else if (this.onDisabled) this.onDisabled();
    return true;
  }
  draw(g, t) {
    if (!this.visible) return;
    const { x, y, w, h } = this, cx = x + w / 2, cy = y + h / 2;
    g.save();
    const sc = (1 + .06 * this.hover - .06 * this.press) * eob(this.appear);
    g.translate(cx, cy); g.scale(sc, sc); g.translate(-cx, -cy);
    const a = this.enabled ? this.c1 : [72, 76, 86], b = this.enabled ? this.c2 : [48, 51, 58];
    rr(g, x, y + 5, w, h, h / 2); g.fillStyle = 'rgba(0,0,0,.4)'; g.fill();
    if (this.enabled) glowRR(g, x, y, w, h, h / 2, al => rgb(this.c1, al), .25 + .6 * this.hover + .1 * Math.sin(t * 4), 14);
    rr(g, x, y, w, h, h / 2);
    const gr = g.createLinearGradient(x, y, x + w, y + h);
    gr.addColorStop(0, rgb(a)); gr.addColorStop(1, rgb(b));
    g.fillStyle = gr; g.fill();
    g.save(); g.clip();
    const gl = g.createLinearGradient(0, y, 0, y + h * .55);
    gl.addColorStop(0, 'rgba(255,255,255,.35)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gl; g.fillRect(x, y, w, h * .55);
    if (this.enabled) {
      const p = (t % 2.6) / 2.6, bx = x - 80 + p * (w + 160);
      g.beginPath(); g.moveTo(bx, y); g.lineTo(bx + 30, y); g.lineTo(bx + 10, y + h); g.lineTo(bx - 20, y + h); g.closePath();
      g.fillStyle = 'rgba(255,255,255,.22)'; g.fill();
    }
    g.restore();
    rr(g, x, y, w, h, h / 2); g.lineWidth = 2; g.strokeStyle = `rgba(255,255,255,${this.enabled ? .45 : .15})`; g.stroke();
    const size = Math.min(20, h * .36);
    const fill = this.enabled ? '#fff' : '#9AA0AC', out = 'rgba(14,16,20,.6)';
    if (this.price) {
      const label = this.text + '  ', priceTxt = fmtNum(this.price);
      let sz = size, lw, pw, cr, total;
      for (let k = 0; k < 2; k++) {
        g.font = font(800, sz);
        lw = g.measureText(label).width; pw = g.measureText(priceTxt).width; cr = sz * .62;
        total = lw + cr * 2 + 6 + pw;
        if (total <= w - 28) break;
        sz *= (w - 28) / total;
      }
      const sx = cx - total / 2;
      g.font = font(800, sz);
      otext(g, label, sx, cy + 1, fill, out, 4, 'left');
      coin(g, sx + lw + cr, cy, cr);
      g.font = font(800, sz);
      otext(g, priceTxt, sx + lw + cr * 2 + 6, cy + 1, fill, out, 4, 'left');
    } else {
      fitFont(g, this.text, 800, size, w - 30);
      otext(g, this.text, cx, cy + 1, fill, out, 4);
    }
    g.restore();
  }
}

function coinChip(g, x, y, alignRight = false) {
  g.font = font(800, 22);
  const txt = fmtNum(game.coinsShown);
  const w = g.measureText(txt).width + 70, h = 48;
  if (alignRight) x -= w;
  const sc = 1 + .18 * game.coinPop;
  g.save();
  g.translate(x + w / 2, y + h / 2); g.scale(sc, sc); g.translate(-x - w / 2, -y - h / 2);
  rr(g, x, y, w, h, h / 2); g.fillStyle = PANEL; g.fill();
  g.lineWidth = 2; g.strokeStyle = `rgba(255,199,44,${.5 + .5 * game.coinPop})`; g.stroke();
  coin(g, x + 25, y + h / 2, 15);
  g.font = font(800, 22); g.fillStyle = '#FFE58A'; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillText(txt, x + 47, y + h / 2 + 2);
  g.restore();
  game.coinTarget = { x: x + 25, y: y + h / 2 };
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
        card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); // petite secousse
        input.select();
      } else this.hide();
    });
    document.getElementById('codeCancel').addEventListener('click', () => this.hide());
    document.getElementById('codeBox').addEventListener('pointerdown', e => { if (e.target.id === 'codeBox') this.hide(); });
    input.addEventListener('keydown', e => { if (e.key === 'Escape') this.hide(); e.stopPropagation(); });
  },
};
CodeBox.init();
