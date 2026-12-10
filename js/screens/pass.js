'use strict';
// Sigma Pass : une saison par mois. L'XP gagnée en jouant fait monter les paliers (30),
// chaque palier a une récompense gratuite et une récompense Premium (Pass Premium acheté avec des MemeCoins).
// Onglet MISSIONS : 3 missions par jour qui donnent de l'XP. Réglages dans data.js, logique dans progress.js.

const PASS_COL = [170, 120, 255]; // violet du pass

class Pass {
  constructor() {
    this.t = 0; this.parts = new Particles(); this.L = {};
    this.tab = 'rewards';
    this.back = new Btn('RETOUR', ...BTN.alt, () => game.go(new Home()));
    this.all = new Btn('TOUT RÉCUPÉRER', ...BTN.main, () => this.claimAll(), { onDisabled: () => game.toast('Rien à récupérer pour l\'instant', STEEL_L, true) });
    this.prem = new Btn('PREMIUM', [214, 162, 64], [120, 70, 20], () => this.buyPrem(), {
      icon: 'crown', onDisabled: () => game.toast(`Il faut ${fmtNum(PASS_PREMIUM)} MemeCoins pour le Pass Premium`, GOLD_L, true) });
    this.tabR = new Btn('RÉCOMPENSES', ...BTN.alt, () => this.setTab('rewards'));
    this.tabM = new Btn('MISSIONS', ...BTN.alt, () => this.setTab('missions'));
    this.qBtns = [0, 1, 2].map(i => new Btn('RÉCUPÉRER', ...BTN.main, () => this.claimQ(i)));
    this.hover = {}; this.scroll = 0; this.target = 0; this.levelPop = 0;
    this.lay();
    const lv = passLevel();
    this.target = this.scroll = clamp((lv.tier - 2) * this.L.rh, 0, this.L.maxScroll); // on arrive sur le palier en cours
  }
  setTab(k) { this.tab = k; this.t = Math.min(this.t, .5); }
  lay() {
    const P = H > W * 1.1, L = this.L;
    L.P = P;
    L.pw = Math.min(760, W - 32); L.px = (W - L.pw) / 2;
    L.lvY = P ? 160 : 126; L.lvH = P ? 100 : 82;
    L.tabY = L.lvY + L.lvH + 12;
    L.top = L.tabY + 74; L.bot = H - (P ? 100 : 92);
    L.rh = P ? 110 : 98;
    L.maxScroll = Math.max(0, PASS_TIERS * L.rh + 10 - (L.bot - L.top));
    const tw = Math.min(220, (L.pw - 12) / 2);
    this.tabR.set(W / 2 - tw - 6, L.tabY, tw, 44); this.tabM.set(W / 2 + 6, L.tabY, tw, 44);
    [this.tabR.c1, this.tabR.c2] = this.tab === 'rewards' ? [PASS_COL, [70, 40, 130]] : BTN.alt;
    [this.tabM.c1, this.tabM.c2] = this.tab === 'missions' ? [PASS_COL, [70, 40, 130]] : BTN.alt;
    const premium = syncPass().premium;
    this.prem.text = premium ? 'PREMIUM ACTIF' : 'PREMIUM';
    this.prem.price = premium ? 0 : PASS_PREMIUM;
    this.prem.enabled = premium || canPay(PASS_PREMIUM);
    const pbw = P ? Math.min(230, L.pw * .44) : 250;
    this.prem.set(L.px + L.pw - pbw - 14, L.lvY + L.lvH / 2 - 24, pbw, 48);
    if (P) { const bw = (W - 52) / 2; this.back.set(20, H - 80, bw, 56); this.all.set(32 + bw, H - 80, bw, 56); }
    else { this.back.set(W / 2 - 250, H - 78, 230, 56); this.all.set(W / 2 + 20, H - 78, 270, 56); }
    this.all.visible = this.tab === 'rewards';
    this.all.enabled = this.claimableNoPack().length > 0;
    // colonnes d'une ligne de palier : numéro | gratuit | premium
    L.nx = L.px + (P ? 34 : 44); L.bw = (L.pw - (P ? 76 : 100) - 12) / 2;
    L.fx = L.px + (P ? 72 : 96); L.mx = L.fx + L.bw + 12;
  }
  rowY(i) { return this.L.top + 6 + (i - 1) * this.L.rh - this.scroll; }
  /** Les récompenses récupérables qui ne sont pas des boosters spéciaux (pour TOUT RÉCUPÉRER) */
  claimableNoPack() {
    const out = [];
    for (let i = 1; i <= PASS_TIERS; i++) for (const prem of [false, true]) if (passCanClaim(i, prem) && !passRewards(i)[prem ? 1 : 0].pack) out.push([i, prem]);
    return out;
  }
  boxAt(x, y) {
    const L = this.L;
    if (this.tab !== 'rewards' || y < L.top || y > L.bot) return null;
    for (let i = 1; i <= PASS_TIERS; i++) {
      const ry = this.rowY(i);
      if (y < ry || y > ry + L.rh - 10) continue;
      if (x >= L.fx && x <= L.fx + L.bw) return [i, false];
      if (x >= L.mx && x <= L.mx + L.bw) return [i, true];
    }
    return null;
  }
  claim(i, prem, quiet = false) {
    const r = claimPass(i, prem);
    if (!r) return null;
    const L = this.L, x = (prem ? L.mx : L.fx) + L.bw / 2, y = clamp(this.rowY(i) + L.rh / 2 - 5, L.top, L.bot);
    if (r.reward.coins) game.flyCoins(x, y, r.reward.coins);
    this.parts.burst(x, y, prem ? GOLD : PASS_COL, 30, 80, 340, 'star');
    this.parts.burst(x, y, null, 20, 120, 380, 'conf');
    FX.ring(x, y, prem ? THEME.goldLight : PASS_COL, L.bw * .8, .45, 6);
    if (!quiet) {
      SFX.play('claim');
      game.toast(rewardText(r.reward) + ' !', prem ? GOLD_L : '#C9A2FF', true);
    }
    if (r.res) setTimeout(() => { if (game.screen === this) game.go(new Opening(r.res, { pack: r.reward.pack, back: () => new Pass() })); }, 700);
    return r;
  }
  claimAll() {
    const list = this.claimableNoPack();
    let coins = 0;
    list.forEach(([i, prem], k) => { const r = this.claim(i, prem, true); if (r && r.reward.coins) coins += r.reward.coins; });
    if (list.length) { SFX.play('claim'); FX.shake(.25); game.toast(`${list.length} récompense${list.length > 1 ? 's' : ''} récupérée${list.length > 1 ? 's' : ''} !`, '#C9A2FF', true); }
  }
  buyPrem() {
    if (syncPass().premium) { game.toast('Tu as déjà le Pass Premium pour cette saison !', GOLD_L, true); return; }
    if (!buyPremium()) return;
    const b = this.prem;
    SFX.play('unlock'); FX.flash(THEME.goldLight, .5, .6); FX.shake(.5);
    FX.ring(b.x + b.w / 2, b.y + b.h / 2, THEME.goldLight, Math.max(W, H) * .7, .9, 16);
    this.parts.burst(b.x + b.w / 2, b.y + b.h / 2, GOLD, 100, 150, 600, 'star');
    this.parts.burst(b.x + b.w / 2, b.y + b.h / 2, null, 80, 200, 700, 'conf');
    BG.pulse(THEME.gold, .7);
    game.toast('PASS PREMIUM DÉBLOQUÉ !', GOLD_L, true);
  }
  claimQ(i) {
    const x = questList()[i];
    if (!x) return;
    const xp = claimQuest(x.q.id);
    if (!xp) return;
    const b = this.qBtns[i];
    SFX.play('claim');
    this.parts.burst(b.x + b.w / 2, b.y + b.h / 2, PASS_COL, 40, 100, 400, 'star');
    FX.ring(b.x + b.w / 2, b.y + b.h / 2, PASS_COL, 140, .5, 6);
    game.toast(`+${fmtNum(xp * (hasGadget('crown') ? CROWN_XP : 1))} XP !`, '#C9A2FF', true);
  }

  update(dt) {
    this.t += dt; this.lay();
    this.scroll = approach(this.scroll, this.target, 14, dt);
    const L = this.L, over = this.boxAt(ptr.x, ptr.y), key = over ? over.join(':') : '';
    for (let i = 1; i <= PASS_TIERS; i++) for (const prem of [false, true]) {
      const k = i + ':' + prem;
      const on = k === key;
      if (on && (this.hover[k] || 0) < .05 && ptr.mouse) SFX.play('hover');
      this.hover[k] = approach(this.hover[k] || 0, on ? 1 : 0, 12, dt);
    }
    if (over && passCanClaim(over[0], over[1])) game.cursor = true;
    const lv = passLevel();
    if (this.lastTier !== undefined && lv.tier > this.lastTier) this.levelPop = 1;
    this.lastTier = lv.tier;
    this.levelPop = Math.max(0, this.levelPop - dt * 1.5);
    // les récompenses à récupérer brillent
    if (this.tab === 'rewards' && Math.random() < dt * 10) {
      for (let i = 1; i <= PASS_TIERS; i++) for (const prem of [false, true]) {
        if (!passCanClaim(i, prem) || Math.random() > .3) continue;
        const y = this.rowY(i) + Math.random() * (L.rh - 10);
        if (y > L.top && y < L.bot) this.parts.emit((prem ? L.mx : L.fx) + Math.random() * L.bw, y, 0, -30, prem ? GOLD : PASS_COL, 'star');
      }
    }
    const qs = questList();
    this.qBtns.forEach((b, i) => {
      const x = qs[i];
      b.visible = this.tab === 'missions' && !!x;
      if (x) { b.enabled = x.done && !x.claimed; b.text = x.claimed ? 'FAIT' : 'RÉCUPÉRER'; b.icon = x.claimed ? 'check' : undefined; }
      b.update(dt);
    });
    for (const b of [this.back, this.all, this.prem, this.tabR, this.tabM]) b.update(dt);
    this.parts.update(dt);
  }
  click(x, y) {
    for (const b of [this.back, this.all, this.prem, this.tabR, this.tabM, ...this.qBtns]) if (b.click(x, y)) return;
    const box = this.boxAt(x, y);
    if (!box) return;
    const [i, prem] = box;
    if (passCanClaim(i, prem)) this.claim(i, prem);
    else if (passClaimed(i, prem)) { SFX.play('click'); game.toast('Déjà récupérée !', STEEL_L, true); }
    else if (prem && !syncPass().premium) { SFX.play('error'); game.toast('Récompense Premium : achète le Pass Premium !', GOLD_L, true); }
    else { SFX.play('error'); game.toast(`Atteins le palier ${i} pour la débloquer`, STEEL_L, true); }
  }
  drag(dy) { if (this.tab === 'rewards') { this.target = clamp(this.target - dy, 0, this.L.maxScroll); this.scroll = this.target; } }
  key(k) { if (k === 'Escape' || k === 'Backspace') game.go(new Home()); }

  draw(g) {
    const L = this.L, t = this.t, P = L.P;
    g.font = font(800, P ? 44 : 42);
    const tg = g.createLinearGradient(0, 60, 0, 110);
    tg.addColorStop(0, '#FFFFFF'); tg.addColorStop(1, '#C9A2FF');
    otext(g, 'SIGMA PASS', 24, P ? 100 : 76, tg, INKS, 7, 'left');
    g.font = font(600, 16); g.fillStyle = 'rgba(255,255,255,.75)'; g.textAlign = 'left'; g.textBaseline = 'middle';
    const ms = passMsLeft(), d = Math.floor(ms / 86400000), h = Math.floor(ms / 3600000) % 24;
    g.fillText(`${passName()}  •  fin dans ${d} j ${h} h`, 26, P ? 138 : 110);
    coinChip(g, W - 16, P ? 66 : 16, true);
    this.drawLevel(g);
    this.tabR.draw(g, t); this.tabM.draw(g, t);
    if (this.tab === 'rewards') this.drawRewards(g); else this.drawMissions(g);
    this.back.draw(g, t); this.all.draw(g, t);
    this.parts.draw(g);
  }
  drawLevel(g) {
    const L = this.L, t = this.t, lv = passLevel(), premium = syncPass().premium, x = L.px, y = L.lvY, w = L.pw, h = L.lvH;
    glowRR(g, x, y, w, h, 20, a => premium ? `rgba(214,162,64,${a})` : rgb(PASS_COL, a), .4 + .2 * Math.sin(t * 2) + this.levelPop, 12);
    rr(g, x, y, w, h, 20);
    const pg = g.createLinearGradient(x, y, x + w, y + h);
    pg.addColorStop(0, 'rgba(46,30,80,.95)'); pg.addColorStop(1, 'rgba(18,14,30,.95)');
    g.fillStyle = pg; g.fill();
    g.lineWidth = 2; g.strokeStyle = premium ? 'rgba(232,184,101,.8)' : 'rgba(201,162,255,.6)'; g.stroke();
    // badge du palier (hexagone)
    const bx = x + h * .55, by = y + h / 2, br = h * .38 * (1 + .2 * this.levelPop);
    radialGlow(g, bx, by, br * 1.8, a => rgb(PASS_COL, a), .4);
    g.beginPath();
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; g.lineTo(bx + Math.cos(a) * br, by + Math.sin(a) * br); }
    g.closePath();
    const hg = g.createLinearGradient(0, by - br, 0, by + br);
    hg.addColorStop(0, '#E6D2FF'); hg.addColorStop(1, '#6A3CC8');
    g.fillStyle = premium ? goldMetal(g, by - br, by + br) : hg; g.fill();
    g.lineWidth = 3; g.strokeStyle = INKS; g.stroke();
    g.font = font(800, br * .9); otext(g, String(lv.tier), bx, by + 2, '#fff', INKS, 5);
    // barre d'XP
    const tx = bx + br + 18, tw = this.prem.x - tx - 18;
    g.font = font(800, 18); g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(lv.max ? 'PALIER MAX !' : `PALIER ${lv.tier} → ${lv.tier + 1}`, tx, y + h * .3);
    const yb = y + h * .52, bh = 14;
    rr(g, tx, yb, tw, bh, 7); g.fillStyle = 'rgba(0,0,0,.5)'; g.fill();
    const k = lv.max ? 1 : lv.into / lv.need;
    if (k > .01) {
      rr(g, tx, yb, tw * k, bh, 7);
      const xg = g.createLinearGradient(tx, 0, tx + tw, 0);
      xg.addColorStop(0, '#7A4AE0'); xg.addColorStop(1, '#E6D2FF');
      g.fillStyle = xg; g.fill();
      g.save(); rr(g, tx, yb, tw * k, bh, 7); g.clip();
      const sp = ((t * .5) % 1.4 - .2) * tw;
      const sh = g.createLinearGradient(tx + sp - 40, 0, tx + sp + 40, 0);
      sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(.5, 'rgba(255,255,255,.5)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = sh; g.fillRect(tx, yb, tw, bh);
      g.restore();
    }
    g.font = font(700, 13); g.fillStyle = 'rgba(255,255,255,.7)';
    g.fillText(lv.max ? `${fmtNum(syncPass().xp)} XP au total` : `${fmtNum(lv.into)} / ${fmtNum(lv.need)} XP` + (hasGadget('crown') ? '  •  XP x2 (Couronne)' : ''), tx, yb + bh + 13);
    this.prem.draw(g, t);
  }
  drawRewards(g) {
    const L = this.L, t = this.t, lv = passLevel(), premium = syncPass().premium;
    g.save();
    g.beginPath(); g.rect(0, L.top, W, L.bot - L.top); g.clip();
    // en-têtes des colonnes (collés en haut)
    const hy = L.top + 2;
    // ligne verticale de progression
    const lx = L.nx, y1 = this.rowY(1) + L.rh / 2 - 5, yN = this.rowY(PASS_TIERS) + L.rh / 2 - 5, yc = lv.tier ? this.rowY(Math.min(lv.tier, PASS_TIERS)) + L.rh / 2 - 5 : y1;
    g.lineWidth = 6; g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,255,255,.1)'; g.beginPath(); g.moveTo(lx, y1); g.lineTo(lx, yN); g.stroke();
    if (lv.tier) { g.strokeStyle = rgb(PASS_COL); g.beginPath(); g.moveTo(lx, y1); g.lineTo(lx, yc); g.stroke(); }
    for (let i = 1; i <= PASS_TIERS; i++) {
      const y = this.rowY(i);
      if (y > L.bot || y + L.rh < L.top) continue;
      const got = lv.tier >= i, cy = y + L.rh / 2 - 5;
      // numéro du palier
      const r = 19;
      if (got) radialGlow(g, lx, cy, r * 2, a => rgb(PASS_COL, a), .4);
      g.beginPath(); g.arc(lx, cy, r, 0, Math.PI * 2); g.fillStyle = got ? '#7A4AE0' : '#2A2D36'; g.fill();
      g.lineWidth = 2.5; g.strokeStyle = got ? '#E6D2FF' : 'rgba(255,255,255,.2)'; g.stroke();
      g.font = font(800, 16); g.fillStyle = got ? '#fff' : 'rgba(255,255,255,.5)'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(i), lx, cy + 1);
      const [fr, pr] = passRewards(i);
      this.drawBox(g, i, false, fr, L.fx, y, got, true);
      this.drawBox(g, i, true, pr, L.mx, y, got, premium);
    }
    g.restore();
    // étiquettes des colonnes (par-dessus, en haut de la liste)
    g.font = font(800, 13); g.textAlign = 'center'; g.textBaseline = 'middle';
    const ly = L.top - 11;
    g.fillStyle = 'rgba(201,162,255,.9)'; g.fillText('GRATUIT', L.fx + L.bw / 2, ly);
    g.fillStyle = GOLD_TXT; g.fillText('PREMIUM', L.mx + L.bw / 2, ly);
    // fondu en haut et en bas de la liste
    for (const [y0, y1] of [[L.top, L.top + 18], [L.bot, L.bot - 18]]) {
      const fg = g.createLinearGradient(0, y0, 0, y1);
      fg.addColorStop(0, 'rgba(11,13,17,.8)'); fg.addColorStop(1, 'rgba(11,13,17,0)');
      g.fillStyle = fg; g.fillRect(0, Math.min(y0, y1), W, 18);
    }
  }
  drawBox(g, i, prem, r, x, y, got, access) {
    const L = this.L, t = this.t, w = L.bw, h = L.rh - 10, k = i + ':' + prem, hv = this.hover[k] || 0;
    const claimed = passClaimed(i, prem), can = passCanClaim(i, prem);
    g.save();
    g.translate(x + w / 2, y + h / 2); g.scale(1 + .03 * hv, 1 + .03 * hv); g.translate(-x - w / 2, -y - h / 2);
    if (can) glowRR(g, x, y, w, h, 16, a => prem ? `rgba(244,216,150,${a})` : rgb(PASS_COL, a), .8 + .5 * Math.sin(t * 5), 12);
    rr(g, x, y, w, h, 16);
    g.fillStyle = prem ? 'rgba(48,38,20,.9)' : 'rgba(34,28,52,.9)'; g.fill();
    g.lineWidth = 2; g.strokeStyle = can ? (prem ? GOLD_L : '#E6D2FF') : prem ? 'rgba(232,184,101,.35)' : 'rgba(201,162,255,.3)'; g.stroke();
    const is = Math.min(h * .8, w * .32);
    rewardIcon(g, r, x + 12 + is / 2, y + h / 2, is, t + i);
    const tx = x + 22 + is, tw = w - (tx - x) - 10;
    g.textAlign = 'left'; g.textBaseline = 'middle';
    paragraph(g, rewardText(r), tx, y + 10, tw, h - (can ? 34 : 18), 15, '#fff', 700);
    if (can) { g.font = font(800, 13); g.fillStyle = prem ? GOLD_L : '#E6D2FF'; g.globalAlpha = .7 + .3 * Math.sin(t * 6); g.fillText('TOUCHE POUR RÉCUPÉRER', tx, y + h - 14); g.globalAlpha = 1; }
    if (claimed || !got || !access) {
      rr(g, x, y, w, h, 16); g.fillStyle = claimed ? 'rgba(8,9,12,.55)' : 'rgba(8,9,12,.45)'; g.fill();
      if (claimed) {
        g.beginPath(); g.arc(x + w - 22, y + 22, 14, 0, Math.PI * 2); g.fillStyle = '#3FBF6F'; g.fill();
        icon(g, 'check', x + w - 22, y + 22, 18, '#fff');
      } else if (!access) icon(g, 'crown', x + w - 22, y + 22, 22, GOLD_L);
      else lockIcon(g, x + w - 22, y + 24, 9);
    }
    g.restore();
  }
  drawMissions(g) {
    const L = this.L, t = this.t, qs = questList(), P = L.P;
    let y = L.top - 14;
    g.font = font(600, 15); g.fillStyle = 'rgba(255,255,255,.7)'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(`Nouvelles missions dans ${fmtLong(msToMidnight())}`, W / 2, y);
    y += 22;
    const mh = Math.min(P ? 120 : 96, (L.bot - y - 70) / 3 - 12);
    qs.forEach((x, i) => {
      const ap = eob(clamp((t - i * .08) / .4)), my = y + i * (mh + 12);
      g.save(); g.translate(W / 2, my + mh / 2); g.scale(ap, ap); g.translate(-W / 2, -my - mh / 2);
      if (x.done && !x.claimed) glowRR(g, L.px, my, L.pw, mh, 18, a => `rgba(155,227,106,${a})`, .7 + .3 * Math.sin(t * 5), 12);
      rr(g, L.px, my, L.pw, mh, 18); g.fillStyle = 'rgba(26,28,36,.92)'; g.fill();
      g.lineWidth = 2; g.strokeStyle = x.claimed ? 'rgba(255,255,255,.12)' : x.done ? '#9BE36A' : 'rgba(201,162,255,.35)'; g.stroke();
      const bw = P ? 150 : 190, tx = L.px + 20, tw = L.pw - bw - 50;
      fitFont(g, x.q.txt, 800, 19, tw);
      g.fillStyle = x.claimed ? 'rgba(255,255,255,.45)' : '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText(x.q.txt, tx, my + mh * .3);
      const yb = my + mh * .56;
      rr(g, tx, yb, tw, 12, 6); g.fillStyle = 'rgba(0,0,0,.5)'; g.fill();
      const k = x.prog / x.q.n;
      if (k > .01) { rr(g, tx, yb, tw * k, 12, 6); g.fillStyle = x.done ? '#5BE38F' : '#9A6AF0'; g.fill(); }
      g.font = font(700, 13); g.fillStyle = 'rgba(255,255,255,.7)';
      g.fillText(`${x.prog} / ${x.q.n}   •   +${fmtNum(x.q.xp)} XP`, tx, yb + 26);
      this.qBtns[i].set(L.px + L.pw - bw - 16, my + mh / 2 - 24, bw, 48);
      g.restore();
      this.qBtns[i].draw(g, t);
    });
    y += qs.length * (mh + 12) + 8;
    g.font = font(800, 15); g.fillStyle = 'rgba(201,162,255,.9)'; g.textAlign = 'center';
    g.fillText('Comment gagner de l\'XP ?', W / 2, y + 6);
    g.font = font(600, 14); g.fillStyle = 'rgba(255,255,255,.6)';
    const lines = P ? ['Boosters (+ bonus selon la rareté), combats de boss,', 'Market, ventes, calendrier de l\'avent et missions.']
      : ['Boosters (+ bonus selon la rareté des cartes), combats de boss, Market, ventes, calendrier de l\'avent et missions.'];
    lines.forEach((l, i) => g.fillText(l, W / 2, y + 28 + i * 20));
  }
}
