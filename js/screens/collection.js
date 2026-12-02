'use strict';
// Écran collection : grille, taux de drop, zoom et vente.

class Collection {
  constructor() {
    this.t = 0; this.parts = new Particles();
    this.refreshCards();
    this.codeHover = 0; // petit lien discret « insérer un code »
    this.scroll = 0; this.target = 0;
    this.zoom = -1; this.zt = 0; this.closing = false; this.zspk = 0; this.confirm = 0;
    this.L = {};
    this.back = new Btn('RETOUR', ...BTN.alt, () => game.go(new Home()));
    this.sellAll = new Btn('VENDRE LES DOUBLONS', ...BTN.sell, () => this.doSellAll(),
      { onDisabled: () => game.toast('Aucun doublon à vendre', STEEL_L) });
    this.sellOne = new Btn('VENDRE 1', ...BTN.sell, () => this.doSellOne(),
      { onDisabled: () => game.toast('Cette carte est invendable !', GOLD_L) });
    this.close = new Btn('FERMER', [72, 78, 90], [40, 44, 52], () => { this.closing = true; });
    // Onglet « toutes les cartes » : on voit et on inspecte tout, même ce qu'on n'a pas encore
    this.all = false;
    this.tab = new Btn('TOUTES LES CARTES', ...BTN.alt, () => this.toggleAll());
    this.lay();
  }
  toggleAll() {
    this.all = !this.all;
    this.tab.text = this.all ? 'MA COLLECTION' : 'TOUTES LES CARTES';
    this.zoom = -1; this.closing = false; this.zt = 0;
    this.scroll = this.target = 0; this.t = 0; // relance l'apparition des cartes
  }
  /** Les cartes divines pas encore débloquées n'apparaissent nulle part */
  refreshCards() {
    this.cards = visibleCards().sort((a, b) => rank(a.r) - rank(b.r));
    this.hover = this.cards.map(() => 0);
  }
  /** Est-ce qu'on peut voir / ouvrir cette carte ? */
  canView(c) { return this.all || count(c.id) > 0; }
  lay() {
    const P = H > W * 1.1, L = this.L;
    L.P = P;
    L.head = P ? 250 : 178;
    L.foot = 92;
    L.gap = P ? 14 : 20;
    L.cw = P ? Math.min(180, (W - 40 - 2 * L.gap) / 3) : 170;
    L.ch = L.cw * 1.4;
    L.cols = P ? 3 : Math.max(2, Math.floor((W - 80 + L.gap) / (L.cw + L.gap)));
    L.gridW = L.cols * L.cw + (L.cols - 1) * L.gap;
    L.x0 = (W - L.gridW) / 2;
    const rows = Math.ceil(this.cards.length / L.cols);
    L.gridH = rows * (L.ch + L.gap);
    L.panelW = Math.min(560, W - 40);
    L.panelH = 60 + ORDER.filter(r => !RAR[r].hideRate).length * 50 + 40;
    L.content = 24 + L.gridH + 20 + L.panelH + 20;
    L.maxScroll = Math.max(0, L.content - (H - L.head - L.foot));
    if (P) {
      const bw = (W - 60) / 2;
      this.back.set(20, H - 76, bw, 56); this.tab.set(40 + bw, H - 76, bw, 56);
    } else {
      this.back.set(W / 2 - 250, H - 76, 240, 56); this.tab.set(W / 2 + 10, H - 76, 240, 56);
    }
    this.sellAll.visible = !this.all;
    if (P) this.sellAll.set(24, 178, W - 48, 54);
    else this.sellAll.set(W - 400, 98, 380, 54);
    // lien « insérer un code » : petit texte à droite, juste sous le bouton de vente
    L.codeX = W - 24; L.codeY = P ? 242 : 168; L.codeW = 130; L.codeH = 22;
    const v = duplicatesValue();
    this.sellAll.price = v; this.sellAll.enabled = v > 0;
    this.sellAll.text = v > 0 ? 'VENDRE LES DOUBLONS' : 'AUCUN DOUBLON';
    if (!v) this.sellAll.price = 0;
    // zoom
    if (P) {
      L.zw = Math.min(320, W - 140); L.zh = L.zw * 1.4;
      L.zx = W / 2; L.zy = 30 + L.zh / 2;
      L.ix = 30; L.iy = L.zy + L.zh / 2 + 34; L.iw = W - 60;
    } else {
      L.zh = Math.min(470, H - 110); L.zw = L.zh / 1.4;
      L.zx = Math.max(L.zw / 2 + 40, W * .33); L.zy = H / 2;
      L.ix = L.zx + L.zw / 2 + 50; L.iy = Math.max(40, H / 2 - 250); L.iw = Math.min(440, W - L.ix - 40);
    }
  }
  cardPos(i) {
    const L = this.L;
    return { x: L.x0 + (i % L.cols) * (L.cw + L.gap), y: L.head + 24 + Math.floor(i / L.cols) * (L.ch + L.gap) - this.scroll };
  }
  inGrid(y) { return y > this.L.head && y < H - this.L.foot; }
  update(dt) {
    this.t += dt; this.lay();
    this.scroll = approach(this.scroll, this.target, 14, dt);
    const L = this.L;
    if (this.zoom >= 0) {
      this.zt += this.closing ? -dt / .28 : dt / .45;
      if (this.closing && this.zt <= 0) { this.zoom = -1; this.closing = false; this.zt = 0; this.confirm = 0; }
      else {
        this.zt = clamp(this.zt);
        const card = this.cards[this.zoom], k = rank(card.r);
        if (!this.closing && k >= 2) {
          this.zspk += dt;
          const iv = [1, 1, .14, .07, .04, .02][k];
          while (this.zspk > iv) {
            this.zspk -= iv;
            this.parts.emit(L.zx + (Math.random() - .5) * L.zw * 1.2, L.zy + (Math.random() - .5) * L.zh * 1.1,
              0, -30 - Math.random() * 50, partCol(card.r), 'star');
          }
        }
        const n = count(card.id), val = RAR[card.r].sell;
        this.sellOne.visible = !this.all && n > 0; // pas de vente dans l'aperçu
        this.sellOne.enabled = canSell(card);
        this.sellOne.price = this.sellOne.enabled ? val : 0;
        this.sellOne.text = !this.sellOne.enabled ? 'INVENDABLE'
          : this.confirm > 0 ? 'SÛR ? RE-TOUCHE' : (n > 1 ? 'VENDRE 1 DOUBLON' : 'VENDRE LA DERNIÈRE');
        this.confirm = Math.max(0, this.confirm - dt);
        this.sellOne.update(dt); this.close.update(dt);
      }
      game.cursor = true;
    } else {
      this.cards.forEach((c, i) => {
        const p = this.cardPos(i);
        const over = this.inGrid(ptr.y) && ptr.x >= p.x && ptr.x <= p.x + L.cw && ptr.y >= p.y && ptr.y <= p.y + L.ch;
        this.hover[i] = approach(this.hover[i], over ? 1 : 0, 12, dt);
        if (over && this.canView(c)) game.cursor = true;
      });
      const oc = this.overCode(ptr.x, ptr.y);
      this.codeHover = approach(this.codeHover, oc ? 1 : 0, 12, dt);
      if (oc) game.cursor = true;
    }
    this.back.update(dt); this.sellAll.update(dt); this.tab.update(dt);
    this.parts.update(dt);
  }
  doSellAll() {
    let total = 0;
    this.cards.forEach((c, i) => {
      const extra = count(c.id) - 1;
      if (extra > 0 && canSell(c)) {
        const v = sellCopies(c, extra);
        total += v;
        const p = this.cardPos(i), L = this.L;
        const y = clamp(p.y + L.ch / 2, L.head, H - L.foot);
        game.flyCoins(p.x + L.cw / 2, y, v);
        this.parts.burst(p.x + L.cw / 2, y, GOLD, 25, 80, 280, 'star');
      }
    });
    if (total) game.toast('+' + fmtNum(total) + ' MemeCoins', '#FFE58A');
  }
  doSellOne() {
    const card = this.cards[this.zoom], n = count(card.id), L = this.L;
    if (n <= 0) return;
    if (n === 1 && this.confirm <= 0) { this.confirm = 3; return; }
    const v = sellCopies(card, 1);
    this.confirm = 0;
    game.flyCoins(L.zx, L.zy, v);
    this.parts.burst(L.zx, L.zy, GOLD, 40, 100, 360, 'star');
    game.toast('+' + fmtNum(v) + ' MemeCoins', '#FFE58A');
    if (count(card.id) === 0) this.closing = true;
  }
  click(x, y) {
    if (this.zoom >= 0) {
      if (this.closing) return;
      if (this.sellOne.click(x, y) || this.close.click(x, y)) return;
      const L = this.L;
      if (Math.abs(x - L.zx) < L.zw / 2 && Math.abs(y - L.zy) < L.zh / 2) return;
      this.closing = true;
      return;
    }
    if (this.back.click(x, y) || this.tab.click(x, y) || this.sellAll.click(x, y)) return;
    if (this.overCode(x, y)) { this.askCode(); return; }
    if (!this.inGrid(y)) return;
    this.cards.forEach((c, i) => {
      const p = this.cardPos(i), L = this.L;
      if (x >= p.x && x <= p.x + L.cw && y >= p.y && y <= p.y + L.ch) {
        if (this.canView(c)) {
          this.zoom = i; this.zt = 0; this.closing = false; this.confirm = 0;
          this.sellOne.appear = 0; this.close.appear = 0;
          this.parts.burst(x, y, partCol(c.r), 30, 80, 300, 'glow');
        } else game.toast('Pas encore trouvée !', STEEL_L);
      }
    });
  }
  /** Le lien « insérer un code » (seulement dans « ma collection ») */
  overCode(x, y) {
    const L = this.L;
    return !this.all && this.zoom < 0 && x >= L.codeX - L.codeW && x <= L.codeX && Math.abs(y - L.codeY) <= L.codeH / 2;
  }
  /** Code secret -> carte divine débloquée (chaque code ne marche qu'une fois) */
  askCode() {
    setTimeout(() => { // laisse le clic se terminer avant d'ouvrir la boîte
      const code = window.prompt('Insérer un code :', '');
      if (code === null || !code.trim()) return;
      const res = redeemCode(code);
      if (res.err === 'faux') { game.toast('Code faux…', GOLD_TXT); return; }
      if (res.err === 'utilise') { game.toast('Code déjà utilisé !', GOLD_TXT); return; }
      const c = res.card;
      this.refreshCards();
      this.t = 0; // relance l'apparition des cartes
      this.parts.burst(W / 2, H / 2, THEME.goldLight, 120, 160, 700, 'star');
      this.parts.burst(W / 2, H / 2, partCol(c.r), 80, 120, 500, 'glow');
      game.toast('✨ ' + c.name + ' débloqué ! ✨', GOLD_L);
    }, 0);
  }
  drag(dy) { if (this.zoom < 0) { this.target = clamp(this.target - dy, 0, this.L.maxScroll); this.scroll = this.target; } }
  key(k) {
    if (k === 'Escape' || k === 'Backspace') { if (this.zoom >= 0) this.closing = true; else game.go(new Home()); }
  }
  draw(g) {
    const L = this.L, t = this.t;
    // Grille (zone qui défile)
    g.save();
    g.beginPath(); g.rect(0, L.head - 4, W, H - L.head - L.foot + 8); g.clip();
    let hov = -1, best = .01;
    this.hover.forEach((h, i) => { if (h > best) { best = h; hov = i; } });
    this.cards.forEach((c, i) => { if (i !== hov && i !== this.zoom) this.drawGridCard(g, i); });
    if (hov >= 0 && hov !== this.zoom) this.drawGridCard(g, hov);
    this.drawRates(g, L.head + 24 + L.gridH + 20 - this.scroll);
    g.restore();
    // Haut
    const P = L.P;
    g.font = font(800, P ? 44 : 42);
    const tg = g.createLinearGradient(0, 70, 0, 110);
    tg.addColorStop(0, '#FFFFFF'); tg.addColorStop(1, '#E8C27A');
    otext(g, this.all ? 'TOUTES LES CARTES' : 'MA COLLECTION', 24, P ? 100 : 76, tg, INKS, 7, 'left');
    const owned = uniqueOwned();
    g.font = font(600, 16); g.fillStyle = 'rgba(255,255,255,.75)'; g.textAlign = 'left'; g.textBaseline = 'middle';
    const nb = this.cards.length;
    g.fillText(this.all ? `${nb} mèmes dans le jeu  •  tu en as ${owned}  •  aperçu`
      : `${owned} / ${nb} mèmes  •  ${totalCards()} cartes  •  ${state.opened} boosters`, 26, P ? 138 : 112);
    const bw = P ? W - 48 : Math.min(560, W - 460), by = P ? 156 : 132;
    rr(g, 24, by, bw, 10, 5); g.fillStyle = 'rgba(255,255,255,.12)'; g.fill();
    const prog = owned / nb * eoc(clamp(t / .8));
    if (prog > .01) {
      rr(g, 24, by, bw * prog, 10, 5);
      const pg = g.createLinearGradient(24, 0, 24 + bw, 0);
      pg.addColorStop(0, '#8C621C'); pg.addColorStop(1, '#E8B865');
      g.fillStyle = pg; g.fill();
    }
    coinChip(g, W - 16, 16, true);
    this.sellAll.draw(g, t);
    if (!this.all) { // lien discret
      const h = this.codeHover;
      g.font = font(600, 13); g.textAlign = 'right'; g.textBaseline = 'middle';
      g.fillStyle = `rgba(255,255,255,${.28 + .4 * h})`;
      g.fillText('insérer un code', L.codeX, L.codeY);
      if (h > .05) {
        const tw = g.measureText('insérer un code').width;
        g.fillRect(L.codeX - tw, L.codeY + 9, tw, 1);
      }
    }
    // Bas
    const fg = g.createLinearGradient(0, H - L.foot - 20, 0, H);
    fg.addColorStop(0, 'rgba(15,17,20,0)'); fg.addColorStop(.4, 'rgba(15,17,20,.85)'); fg.addColorStop(1, 'rgba(15,17,20,.95)');
    g.fillStyle = fg; g.fillRect(0, H - L.foot - 20, W, L.foot + 20);
    this.back.draw(g, t); this.tab.draw(g, t);
    if (this.zoom >= 0) this.drawZoom(g);
    this.parts.draw(g);
  }
  drawGridCard(g, i) {
    const c = this.cards[i], L = this.L, p = this.cardPos(i);
    if (p.y > H || p.y + L.ch < L.head - 30) return;
    const ap = eob(clamp((this.t - i * .06) / .45));
    if (ap <= .01) return;
    const h = this.hover[i], sc = ap * (1 + .07 * h);
    g.save();
    g.translate(p.x + L.cw / 2, p.y + L.ch / 2 - 10 * h); g.scale(sc, sc);
    const n = count(c.id);
    if (this.canView(c)) {
      drawFront(g, c, -L.cw / 2, -L.ch / 2, L.cw, L.ch, this.t);
      if (n > 0) countBadge(g, n, c.r, -L.cw / 2, -L.ch / 2, L.cw);
    } else drawLocked(g, c.r, -L.cw / 2, -L.ch / 2, L.cw, L.ch, this.t);
    g.restore();
  }
  drawRates(g, y) {
    const L = this.L, x = (W - L.panelW) / 2, w = L.panelW;
    rr(g, x, y, w, L.panelH, 22); g.fillStyle = PANEL; g.fill();
    g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,255,255,.15)'; g.stroke();
    g.font = font(800, 20); g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText('TAUX DE DROP ET REVENTE', x + 22, y + 32);
    let ry = y + 64;
    for (const r of ORDER) {
      if (RAR[r].hideRate) continue; // rareté secrète : pas dans le tableau
      const R = RAR[r], colS = r === 'MYTHIQUE' || r === 'DIVIN' ? glowStyle(r, this.t, 1) : rgb(R.c);
      radialGlow(g, x + 30, ry + 12, 16, a => glowStyle(r, this.t, a), .6);
      g.beginPath(); g.arc(x + 30, ry + 12, 6, 0, Math.PI * 2); g.fillStyle = colS; g.fill();
      g.font = font(800, 17); g.fillStyle = colS; g.textAlign = 'left'; g.fillText(R.label, x + 48, ry + 10);
      g.font = font(600, 13); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillText(`ATK / DEF : ${R.min} à ${R.max}`, x + 48, ry + 30);
      g.font = font(800, 17); g.fillStyle = '#fff'; g.textAlign = 'right'; g.fillText(R.rate + ' %', x + w * .62, ry + 12);
      g.font = font(800, 17); g.fillStyle = '#FFE58A'; g.fillText(fmtNum(R.sell), x + w - 22, ry + 12);
      coin(g, x + w - 34 - g.measureText(fmtNum(R.sell)).width, ry + 12, 10);
      ry += 50;
    }
    g.font = font(600, 14); g.fillStyle = 'rgba(255,255,255,.55)'; g.textAlign = 'left';
    g.fillText(`1 booster = ${PER_BOOSTER} cartes. +1 gratuit / 10 min (max ${MAX_FREE}), ou ${BOOSTER_PRICE} MemeCoins.`, x + 22, ry + 16);
  }
  drawZoom(g) {
    const L = this.L, card = this.cards[this.zoom], t = this.t, k = rank(card.r);
    const z = this.zt, e = this.closing ? eio(z) : eob(z), f = clamp(z);
    g.fillStyle = `rgba(5,6,8,${.92 * f})`; g.fillRect(0, 0, W, H);
    const cf = a => glowStyle(card.r, t, a);
    if (k >= 1) radialGlow(g, L.zx, L.zy, L.zh * .75 * f, cf, .35);
    if (k >= 3) rays(g, L.zx, L.zy, L.zh * .95 * f, t * .4, cf, .25, 18);
    const from = this.cardPos(this.zoom);
    const cx = lerp(from.x + L.cw / 2, L.zx, e), cy = lerp(from.y + L.ch / 2, L.zy, e) + Math.sin(t * 2) * 5 * f;
    const sc = lerp(L.cw / L.zw, 1, e);
    const tilt = ptr.mouse ? clamp((ptr.x - L.zx) / 600, -1, 1) * .06 * f : Math.sin(t * 1.2) * .03 * f;
    g.save();
    g.translate(cx, cy); g.rotate(tilt + (1 - e) * .3); g.scale(sc, sc);
    drawFront(g, card, -L.zw / 2, -L.zh / 2, L.zw, L.zh, t);
    g.restore();
    // infos
    g.save();
    g.globalAlpha = f;
    g.translate(L.P ? 0 : (1 - eoc(f)) * 60, L.P ? (1 - eoc(f)) * 40 : 0);
    let y = L.iy;
    const x = L.ix, w = L.iw;
    fitFont(g, card.name, 800, 36, w);
    otext(g, card.name, x, y + 18, '#fff', INKS, 6, 'left');
    y += 52;
    g.font = font(800, 21);
    const lab = RAR[card.r].label.toUpperCase();
    g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillStyle = borderPaint(g, card.r, x, y - 12, 200, 24, t);
    g.fillText(lab, x, y);
    const lw = g.measureText(lab).width;
    for (let i = 0; i < RAR[card.r].stars; i++) { star(g, x + lw + 22 + i * 22, y - 1, 9, 4, 5, 0); g.fill(); }
    y += 32;
    g.font = font(600, 16); g.fillStyle = 'rgba(255,255,255,.72)';
    const chance = RAR[card.r].hideRate ? '???' : RAR[card.r].rate + ' %';
    g.fillText(`Chance : ${chance}   •   Exemplaires : ${count(card.id)}`, x, y);
    y += 36;
    for (const [label, v, c] of [['ATTAQUE', card.atk, [255, 77, 94]], ['DÉFENSE', card.def, [77, 168, 255]]]) {
      g.font = font(800, 15); g.fillStyle = 'rgba(255,255,255,.8)'; g.textAlign = 'left'; g.fillText(label, x, y);
      g.font = font(800, 22); g.fillStyle = '#fff'; g.textAlign = 'right'; g.fillText(String(v), x + w, y - 1);
      rr(g, x, y + 14, w, 14, 7); g.fillStyle = 'rgba(255,255,255,.12)'; g.fill();
      const fw = w * Math.min(1, v / 100) * eoc(f);
      if (fw > 4) {
        glowRR(g, x, y + 14, fw, 14, 7, a => rgb(c, a), .5, 6);
        rr(g, x, y + 14, fw, 14, 7);
        const bg = g.createLinearGradient(x, 0, x + w, 0);
        bg.addColorStop(0, rgb(mix(c, BLACK, .3))); bg.addColorStop(1, rgb(mix(c, WHITE, .3)));
        g.fillStyle = bg; g.fill();
      }
      y += 54;
    }
    g.font = font(800, 17); g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText('Ce qu\'on voit sur le mème', x, y);
    y += 16;
    y += paragraph(g, card.desc, x, y, w, 110, 17, 'rgb(222,216,238)') + 22;
    const bw = Math.min(w, 420);
    if (this.sellOne.visible) {
      this.sellOne.set(x, y, L.P ? w * .62 : bw * .66, 54);
      this.close.set(x + (L.P ? w * .62 : bw * .66) + 12, y, (L.P ? w * .38 : bw * .34) - 12, 54);
    } else this.close.set(x, y, L.P ? w : bw * .5, 54); // aperçu : juste FERMER
    this.sellOne.draw(g, t); this.close.draw(g, t);
    g.restore();
  }
}
