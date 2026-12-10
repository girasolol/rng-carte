'use strict';
// Écran boss : un nouveau boss toutes les 2 h. On l'affronte avec 3 cartes max, et le battre = gagner sa carte (comme un raid).
// La logique du combat (stats, simulation, essais) est dans state.js, les réglages dans data.js.

/** Puissance affichée d'une carte en combat */
const powerOf = c => Math.round((c.atk + c.def) * POWER[c.r]);
/** Durée de chaque action quand on rejoue le combat (secondes) */
const BOSS_ANIM = { hit: .5, smash: .75, aoe: .95, enrage: 1.1, roulette: 2.6 };

/** Barre de vie. ghost = l'ancienne vie (partie blanche qui descend en retard quand on prend un coup) */
function hpBar(g, x, y, w, h, frac, c1, c2, ghost = 0) {
  rr(g, x, y, w, h, h / 2); g.fillStyle = 'rgba(0,0,0,.55)'; g.fill();
  g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,255,255,.18)'; g.stroke();
  const gw = Math.max(0, w * Math.min(1, ghost));
  if (gw > w * frac + 1) { rr(g, x, y, gw, h, h / 2); g.fillStyle = 'rgba(255,240,220,.8)'; g.fill(); }
  const fw = Math.max(0, w * frac);
  if (fw > 2) {
    rr(g, x, y, fw, h, h / 2);
    const gr = g.createLinearGradient(x, 0, x + w, 0);
    gr.addColorStop(0, c1); gr.addColorStop(1, c2);
    g.fillStyle = gr; g.fill();
    g.save(); g.clip(); // reflet
    const gl = g.createLinearGradient(0, y, 0, y + h);
    gl.addColorStop(0, 'rgba(255,255,255,.4)'); gl.addColorStop(.5, 'rgba(255,255,255,0)');
    g.fillStyle = gl; g.fillRect(x, y, fw, h);
    g.restore();
  }
}

class Boss {
  constructor() {
    this.t = 0; this.parts = new Particles(); this.L = {};
    this.mode = 'prep'; // prep (préparer l'équipe) | pick (choisir les cartes) | fight | result
    this.back = new Btn('RETOUR', ...BTN.alt, () => game.go(new Home()));
    this.auto = new Btn('ÉQUIPE AUTO', ...BTN.alt, () => { this.setTeam(this.bestTeam()); game.toast('Meilleure équipe choisie !', GOLD_L); });
    this.fightBtn = new Btn('COMBATTRE', ...BTN.main, () => this.start(), { onDisabled: () => game.toast(this.blockReason(), GOLD_L) });
    this.done = new Btn('VALIDER', ...BTN.main, () => { this.mode = 'prep'; });
    this.cont = new Btn('CONTINUER', ...BTN.main, () => { this.mode = 'prep'; this.t = 0; this.slammed = false; BG.mood(null); });
    this.rouletteBtn = new Btn('ROULETTE RUSSE', [201, 48, 44], [110, 20, 20], () => { this.pendingRoulette = true; this.rouletteBtn.visible = false; });
    this.rouletteBtn.visible = false;
    this.pick = { scroll: 0, hover: [] };
    this.slotHover = [0, 0, 0];
    this.floats = []; this.flash = 0; this.bossShake = 0; this.heroes = []; this.slashes = []; this.bossHit = 0;
    this.fireworks = 0; this.slammed = false;
    this.load();
  }
  /** (Re)charge le boss de la période actuelle */
  load() {
    this.boss = currentBoss(); this.period = bossPeriod();
    this.setTeam(this.bestTeam());
  }
  eligible() { return CARDS.filter(c => count(c.id) > 0 && bossAllowed(c, this.boss)).sort((a, b) => powerOf(b) - powerOf(a)); }
  /** Les 3 cartes les plus fortes, avec 1 seule divine max */
  bestTeam() {
    const team = [];
    for (const c of this.eligible()) {
      if (team.length >= BOSS_TEAM) break;
      if (c.r === 'DIVIN' && team.filter(k => k.r === 'DIVIN').length >= BOSS_MAX_DIVINE) continue;
      team.push(c);
    }
    return team;
  }
  setTeam(team) { this.team = team; this.chance = bossWinChance(team, this.boss); }
  /** Le bouton Roulette russe est dispo ? (gadget acheté, 1 fois par combat, pas pendant la roulette) */
  canRoulette() {
    return this.mode === 'fight' && hasGadget('roulette') && this.battle && !this.battle.usedRoulette && !this.battle.done
      && !this.pendingRoulette && !(this.cur && this.cur.type === 'roulette');
  }
  blockReason() {
    if (bossWon()) return 'Boss déjà vaincu ! Reviens pour le prochain.';
    if (bossTriesLeft() <= 0) return 'Plus d\'essais pour ce boss…';
    if (!this.team.length) return 'Choisis au moins une carte !';
    return '';
  }
  rules() {
    return this.boss.r === 'MYTHIQUE' ? 'Boss Mythique : toutes tes cartes, 3 max (1 divine max)'
      : 'Boss Légendaire : cartes Légendaire et en dessous, 3 max';
  }

  lay() {
    const P = H > W * 1.1, L = this.L;
    L.P = P;
    if (P) {
      L.bw = Math.min(150, W * .28); L.bh = L.bw * 1.4; L.bx = W / 2; L.by = 160 + L.bh / 2;
      L.sgap = 16; L.sw = Math.min(130, (W - 60 - 2 * L.sgap) / 3); L.sh = L.sw * 1.4;
      L.sx = W / 2; L.sy = L.by + L.bh / 2 + 56 + L.sh / 2;
      const bw = Math.min(460, W - 60), hw = (bw - 14) / 2;
      this.auto.set(W / 2 - bw / 2, H - 156, hw, 54); this.fightBtn.set(W / 2 - bw / 2 + hw + 14, H - 156, hw, 54);
      this.back.set(W / 2 - bw / 2, H - 88, bw, 54);
    } else {
      L.bh = Math.min(380, H - 330); L.bw = L.bh / 1.4; L.bx = Math.max(L.bw / 2 + 60, W * .27); L.by = 158 + L.bh / 2;
      L.sgap = 22; L.sw = Math.min(160, (W - L.bx - L.bw / 2 - 120 - 2 * L.sgap) / 3); L.sh = L.sw * 1.4;
      L.sx = (L.bx + L.bw / 2 + W) / 2; L.sy = 184 + L.sh / 2;
      this.back.set(W / 2 - 390, H - 90, 220, 58); this.auto.set(W / 2 - 150, H - 90, 240, 58); this.fightBtn.set(W / 2 + 110, H - 90, 280, 58);
    }
    L.infoY = L.sy + L.sh / 2 + (P ? 42 : 46);
    L.slots = [0, 1, 2].map(i => ({ x: L.sx + (i - 1) * (L.sw + L.sgap), y: L.sy }));
    this.fightBtn.enabled = !this.blockReason();
    this.fightBtn.text = bossWon() ? 'BOSS VAINCU' : bossTriesLeft() <= 0 ? 'PLUS D\'ESSAIS' : 'COMBATTRE';
    // Choix des cartes (grille qui défile)
    L.pTop = P ? 150 : 120; L.pBot = H - 100;
    L.pgap = 14; L.pcw = P ? (W - 40 - 2 * L.pgap) / 3 : 130; L.pch = L.pcw * 1.4;
    L.pcols = P ? 3 : Math.max(3, Math.floor((W - 80 + L.pgap) / (L.pcw + L.pgap)));
    L.px0 = (W - (L.pcols * L.pcw + (L.pcols - 1) * L.pgap)) / 2;
    const rows = Math.ceil(this.eligible().length / L.pcols);
    L.pMax = Math.max(0, rows * (L.pch + 26 + L.pgap) - (L.pBot - L.pTop) + 10);
    this.done.set(W / 2 - 130, H - 82, 260, 58);
    this.cont.set(W / 2 - 140, H - 96, 280, 60);
    for (const b of [this.back, this.auto, this.fightBtn]) b.visible = this.mode === 'prep';
    this.done.visible = this.mode === 'pick'; this.cont.visible = this.mode === 'result';
    this.rouletteBtn.set(W / 2 - 150, H - (P ? 150 : 118), 300, 56);
    if (this.mode !== 'fight') this.rouletteBtn.visible = false;
  }
  pickPos(i) {
    const L = this.L;
    return { x: L.px0 + (i % L.pcols) * (L.pcw + L.pgap), y: L.pTop + 10 + Math.floor(i / L.pcols) * (L.pch + 26 + L.pgap) - this.pick.scroll };
  }

  // ----- Combat -----
  start() {
    const battle = startBossFight(this.team);
    if (!battle) return;
    this.battle = battle; this.mode = 'fight'; this.cur = null; this.evT = 0; this.applied = false; this.speed = 1; this.endT = 0;
    this.introT = 1.1; this.fightT = 0; // « FIGHT ! » avant le premier coup
    SFX.play('fight'); FX.flash([255, 60, 60], .4, .4); FX.shake(.4); BG.mood([200, 40, 40]);
    this.pendingRoulette = false; this.isNew = false; this.over = false; this.claimed = false;
    this.heroes = this.team.map(c => { const f = fighter(c); return { card: c, hp: f.maxHp, shown: f.maxHp, ghost: f.maxHp, gT: 0, maxHp: f.maxHp, shake: 0 }; });
    const bf = bossFighter(this.boss);
    this.bossHp = this.bossShown = this.bossGhost = this.bossMax = bf.maxHp; this.bossGT = 0;
    this.bossShake = 0; this.flash = 0; this.floats = []; this.slashes = [];
  }
  float(txt, x, y, col, size) { this.floats.push({ txt, x, y, col, size, t: 0, rot: (Math.random() - .5) * .3 }); }
  /** Coup de lame lumineux sur une carte */
  slash(x, y, col, big) { this.slashes.push({ x, y, col, big, t: 0, a: -2.4 + (Math.random() - .5) * .8 }); }
  /** Applique l'action en cours (au moment de l'impact) */
  apply(e) {
    const L = this.L;
    if (e.type === 'hit') {
      const h = this.heroes[e.from], col = partCol(h.card.r);
      this.bossHp = e.hp; this.bossShake = e.crit ? 1 : .6; this.bossHit = 1; this.bossGT = .35;
      this.float((e.crit ? 'CRITIQUE ! -' : '-') + fmtNum(e.dmg), L.bx + (Math.random() - .5) * L.bw * .5, L.by - L.bh * .2,
        e.crit ? '#FFE58A' : '#FFFFFF', e.crit ? 34 : 26);
      this.parts.burst(L.bx, L.by, col, e.crit ? 40 : 18, 80, e.crit ? 420 : 280, 'glow');
      this.parts.burst(L.bx, L.by, col, e.crit ? 40 : 16, 200, e.crit ? 800 : 500, 'spark');
      this.slash(L.bx, L.by, col || [255, 255, 255], e.crit);
      FX.ring(L.bx, L.by, col, L.bh * (e.crit ? 1.2 : .7), .4, e.crit ? 12 : 6);
      if (e.crit) { SFX.play('crit'); FX.slowmo(.25, .3); FX.flash([255, 230, 140], .35, .3); FX.shake(.55); FX.punch(1); }
      else { SFX.play('hit'); FX.shake(.18); FX.punch(.4); }
    } else if (e.type === 'smash' || e.type === 'aoe') {
      const hits = e.type === 'aoe' ? e.hits : [e];
      for (const hh of hits) {
        const h = this.heroes[hh.to], s = L.slots[hh.to];
        h.hp = hh.hp; h.shake = 1; h.gT = .35;
        this.float('-' + fmtNum(hh.dmg), s.x, s.y - L.sh * .2, '#FF7A7A', 26);
        this.parts.burst(s.x, s.y, [255, 90, 90], 16, 80, 300, 'glow');
        this.parts.burst(s.x, s.y, [255, 120, 90], 14, 150, 450, 'spark');
        if (e.type === 'smash') { this.slash(s.x, s.y, [255, 70, 70], true); this.parts.burst(s.x, s.y, partCol(h.card.r), 10, 100, 360, 'shard'); }
        if (!h.hp) {
          this.float('KO', s.x, s.y + 10, '#B8C0CE', 38); SFX.play('ko');
          this.parts.burst(s.x, s.y, THEME.steelLight, 30, 60, 260, 'star'); this.parts.burst(s.x, s.y, null, 10, 20, 120, 'smoke');
        }
      }
      if (e.type === 'aoe') {
        SFX.play('aoe');
        this.flash = .5; this.float('ATTAQUE DE ZONE !', L.bx, L.by - L.bh / 2 - 10, '#FF7A7A', 28);
        FX.ring(L.bx, L.by, [255, 60, 60], Math.max(W, H) * 1.1, .8, 30); FX.ring(L.bx, L.by, [255, 160, 90], Math.max(W, H) * .8, .7, 10, .08);
        FX.shake(.75); FX.hurt(.8);
      } else { SFX.play('smash'); FX.shake(.5); FX.hurt(.55); }
    } else if (e.type === 'roulette') {
      this.flash = 1;
      SFX.play('bang'); FX.shake(1.1); FX.punch(1);
      if (e.good) { // BANG sur le boss
        this.bossHp = e.hp; this.bossShake = 1; this.bossHit = 1; this.bossGT = .5;
        FX.ring(L.bx, L.by, THEME.goldLight, Math.max(W, H), .8, 24);
        this.float('BANG ! -' + fmtNum(e.dmg), L.bx, L.by - L.bh * .15, '#FFE58A', 42);
        this.parts.burst(L.bx, L.by, THEME.goldLight, 90, 160, 620, 'star');
        this.parts.burst(L.bx, L.by, [255, 120, 60], 60, 140, 520, 'glow');
      } else { // BANG sur l'équipe
        this.float('BANG… SUR TON ÉQUIPE !', W / 2, H * .45, '#FF7A7A', 34);
        FX.hurt(1);
        for (const hh of e.hits) {
          const h = this.heroes[hh.to], s = L.slots[hh.to];
          h.hp = hh.hp; h.shake = 1; h.gT = .5;
          this.float('-' + fmtNum(hh.dmg), s.x, s.y - L.sh * .2, '#FF7A7A', 26);
          this.parts.burst(s.x, s.y, [255, 70, 70], 30, 100, 380, 'glow');
          if (!h.hp) this.float('KO', s.x, s.y + 10, '#B8C0CE', 34);
        }
      }
    } else if (e.type === 'enrage') {
      this.float('LE BOSS S\'ÉNERVE !', L.bx, L.by - L.bh / 2 - 10, '#FF7A7A', 32);
      this.flash = .8;
      SFX.play('roar'); FX.shake(1.2); FX.hurt(1); BG.pulse([255, 40, 40], .7);
      FX.ring(L.bx, L.by, [255, 40, 40], Math.max(W, H) * 1.2, 1, 30);
      this.heroes.forEach(h => { h.hp = 0; h.shake = 1; });
    }
  }
  finish() {
    this.mode = 'result'; this.rt = 0;
    const L = this.L;
    if (this.battle.win) {
      SFX.play('victory'); setTimeout(() => SFX.play('reveal', rank(this.boss.r)), 700);
      this.parts.burst(W / 2, H / 2, THEME.goldLight, 140, 160, 760, 'star');
      this.parts.burst(W / 2, H / 2, partCol(this.boss.r), 100, 140, 620, 'glow');
      this.parts.burst(W / 2, H / 2 - 40, null, 90, 200, 640, 'conf');
      FX.ring(W / 2, H / 2, THEME.goldLight, Math.max(W, H), 1, 22); FX.shake(.6);
      BG.mood(partCol(this.boss.r) || [255, 59, 107]); BG.pulse(THEME.goldLight, .7);
      this.flash = 1; this.fireworks = 3.5;
    } else {
      SFX.play('defeat'); BG.mood([70, 75, 90]);
      this.parts.burst(L.bx, L.by, [255, 90, 90], 50, 80, 360, 'glow');
    }
  }

  update(dt) {
    this.t += dt;
    if (this.mode === 'prep' && bossPeriod() !== this.period) { this.load(); game.toast('Un nouveau boss est apparu !', GOLD_L); }
    this.lay();
    const L = this.L;
    // à l'arrivée, le boss tombe du ciel et écrase le sol
    if (!this.slammed && this.t > .45) {
      this.slammed = true;
      if (this.mode === 'prep' && !bossWon()) { SFX.play('smash'); FX.shake(.45); FX.ring(L.bx, L.by + L.bh * .4, [255, 80, 80], L.bh * 1.3, .6, 10); this.parts.burst(L.bx, L.by + L.bh / 2, null, 14, 40, 200, 'smoke'); }
    }
    if (this.mode === 'fight' && this.introT > 0) { this.introT -= dt; this.fightT += dt; }
    else if (this.mode === 'fight') {
      this.fightT += dt;
      // On prend le coup suivant seulement quand le précédent est fini (la roulette peut s'intercaler)
      if (!this.cur && !this.over) {
        if (this.pendingRoulette) { this.cur = this.battle.roulette(); this.pendingRoulette = false; }
        if (!this.cur) this.cur = this.battle.next();
        if (!this.cur) this.over = true;
        if (this.cur && this.cur.type === 'roulette') { SFX.play('spin', BOSS_ANIM.roulette * .72 / Math.min(this.speed, 1.5)); Sound.duck(.2, 2.5); }
        if (this.cur && this.cur.type === 'enrage') SFX.play('tease');
        // victoire : la carte est donnée et sauvegardée tout de suite
        if (this.battle.done && this.battle.win && !this.claimed) { this.isNew = claimBossWin(this.boss); this.claimed = true; }
      }
      if (this.cur) {
        const e = this.cur, dur = BOSS_ANIM[e.type], impact = e.type === 'roulette' ? .72 : .5;
        this.evT += dt * (e.type === 'roulette' ? Math.min(this.speed, 1.5) : this.speed);
        if (!this.applied && this.evT >= dur * impact) { this.apply(e); this.applied = true; }
        if (this.evT >= dur) { this.cur = null; this.evT = 0; this.applied = false; if (this.battle.done) this.over = true; }
      } else if (this.over && (this.endT += dt * this.speed) > .8) this.finish();
      this.rouletteBtn.visible = this.canRoulette();
      this.rouletteBtn.update(dt);
    }
    if (this.mode === 'fight' || this.mode === 'result') {
      this.bossShown = approach(this.bossShown, this.bossHp, 10, dt);
      // la partie blanche de la barre de vie attend un peu, puis rattrape
      if ((this.bossGT -= dt) <= 0) this.bossGhost = approach(this.bossGhost, this.bossShown, 4, dt);
      for (const h of this.heroes) {
        h.shown = approach(h.shown, h.hp, 10, dt); h.shake = Math.max(0, h.shake - dt * 3);
        if ((h.gT -= dt) <= 0) h.ghost = approach(h.ghost, h.shown, 4, dt);
      }
      this.bossHit = Math.max(0, this.bossHit - dt * 5);
      for (const sl of this.slashes) sl.t += dt;
      this.slashes = this.slashes.filter(sl => sl.t < .4);
      if (this.fireworks > 0) { // feux d'artifice de la victoire
        this.fireworks -= dt;
        if (Math.random() < dt * 5) {
          const x = W * (.1 + Math.random() * .8), y = H * (.1 + Math.random() * .45), c = [THEME.goldLight, null, partCol(this.boss.r)][Math.floor(Math.random() * 3)];
          this.parts.burst(x, y, c, 46, 80, 360, 'spark'); this.parts.burst(x, y, c, 20, 40, 220, 'glow');
          FX.ring(x, y, c, 120, .5, 4);
          SFX.play('boom');
        }
      }
      this.bossShake = Math.max(0, this.bossShake - dt * 3);
      this.flash = Math.max(0, this.flash - dt * 2);
      for (const f of this.floats) f.t += dt;
      this.floats = this.floats.filter(f => f.t < 1.2);
      if (this.mode === 'fight') game.cursor = true;
    }
    if (this.mode === 'result') this.rt += dt;
    if (!bossWon() && Math.random() < dt * 14) { // braises rouges qui montent autour du boss
      this.parts.emit(L.bx + (Math.random() - .5) * L.bw * 1.2, L.by + L.bh * (.2 + Math.random() * .3), (Math.random() - .5) * 30, -40 - Math.random() * 60,
        Math.random() < .7 ? [255, 70, 40] : partCol(this.boss.r), 'ember');
    }
    if (this.mode === 'prep') {
      L.slots.forEach((s, i) => {
        const over = Math.abs(ptr.x - s.x) < L.sw / 2 && Math.abs(ptr.y - s.y) < L.sh / 2;
        if (over && this.slotHover[i] < .05 && ptr.mouse) SFX.play('hover');
        this.slotHover[i] = approach(this.slotHover[i], over ? 1 : 0, 12, dt);
        if (over) game.cursor = true;
      });
    }
    if (this.mode === 'pick') {
      this.eligible().forEach((c, i) => {
        const p = this.pickPos(i);
        const over = ptr.y > L.pTop && ptr.y < L.pBot && ptr.x >= p.x && ptr.x <= p.x + L.pcw && ptr.y >= p.y && ptr.y <= p.y + L.pch;
        this.pick.hover[i] = approach(this.pick.hover[i] || 0, over ? 1 : 0, 12, dt);
        if (over) game.cursor = true;
      });
    }
    for (const b of [this.back, this.auto, this.fightBtn, this.done, this.cont]) b.update(dt);
    this.parts.update(dt);
  }

  click(x, y) {
    const L = this.L;
    if (this.mode === 'fight') { if (!this.rouletteBtn.click(x, y) && this.speed < 3) { this.speed = 3; SFX.play('click'); } return; } // touche = accélérer
    if (this.mode === 'result') { this.cont.click(x, y); return; }
    if (this.mode === 'pick') {
      if (this.done.click(x, y)) return;
      if (y < L.pTop || y > L.pBot) return;
      this.eligible().forEach((c, i) => {
        const p = this.pickPos(i);
        if (x < p.x || x > p.x + L.pcw || y < p.y || y > p.y + L.pch) return;
        const j = this.team.indexOf(c);
        if (j >= 0) { this.setTeam(this.team.filter(k => k !== c)); SFX.play('back'); }
        else if (this.team.length >= BOSS_TEAM) { SFX.play('error'); game.toast(`${BOSS_TEAM} cartes max ! Retire-en une d'abord.`, GOLD_L, true); }
        else if (c.r === 'DIVIN' && this.team.some(k => k.r === 'DIVIN')) { SFX.play('error'); game.toast('1 seule carte divine par équipe !', GOLD_L, true); }
        else { this.setTeam([...this.team, c]); SFX.play('flip'); this.parts.burst(x, y, partCol(c.r), 20, 60, 240, 'glow'); FX.ring(x, y, partCol(c.r), 80, .35, 4); }
      });
      return;
    }
    for (const b of [this.back, this.auto, this.fightBtn]) if (b.click(x, y)) return;
    L.slots.forEach((s, i) => {
      if (Math.abs(x - s.x) > L.sw / 2 || Math.abs(y - s.y) > L.sh / 2) return;
      if (this.team[i]) { this.setTeam(this.team.filter((c, j) => j !== i)); SFX.play('back'); } // retirer la carte
      else if (!this.eligible().length) { SFX.play('error'); game.toast('Aucune carte autorisée… ouvre des boosters !', GOLD_L, true); }
      else { this.mode = 'pick'; this.pick.scroll = 0; SFX.play('zoom'); }
    });
  }
  drag(dy) { if (this.mode === 'pick') this.pick.scroll = clamp(this.pick.scroll - dy, 0, this.L.pMax); }
  key(k) {
    if (k === 'Escape' || k === 'Backspace') {
      if (this.mode === 'pick') this.mode = 'prep';
      else if (this.mode === 'prep') game.go(new Home());
      else if (this.mode === 'result') this.mode = 'prep';
    } else if ((k === ' ' || k === 'Enter') && this.mode === 'fight') this.speed = 3;
  }

  // ----- Dessin -----
  draw(g) {
    const L = this.L, t = this.t, P = L.P;
    if (!L.slots) this.lay();
    g.save();
    // Haut
    g.font = font(800, P ? 44 : 42);
    const tg = g.createLinearGradient(0, 70, 0, 110);
    tg.addColorStop(0, '#FFFFFF'); tg.addColorStop(1, '#E8C27A');
    otext(g, 'COMBAT DE BOSS', 24, P ? 100 : 76, tg, INKS, 7, 'left');
    g.font = font(600, 16); g.fillStyle = 'rgba(255,255,255,.75)'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(`Nouveau boss dans ${fmtLong(bossMsLeft())}  •  Essais : ${bossTriesLeft()}/${BOSS_TRIES}`, 26, P ? 138 : 112);
    coinChip(g, W - 16, 16, true);

    this.drawBoss(g);
    this.drawTeam(g);
    this.drawSlashes(g);
    if (this.mode === 'prep') this.drawInfo(g);
    if (this.mode === 'fight') {
      g.font = font(700, 15); g.fillStyle = `rgba(255,255,255,${.4 + .2 * Math.sin(t * 4)})`; g.textAlign = 'center';
      g.fillText(this.speed > 1 ? 'Accéléré x3' : 'Touche l\'écran pour accélérer', W / 2, H - 40);
      if (this.rouletteBtn.visible) { // bouton + petit barillet + rappel des règles
        const b = this.rouletteBtn;
        radialGlow(g, b.x + b.w / 2, b.y + b.h / 2, b.w * .6, a => `rgba(201,48,44,${a})`, .25 + .1 * Math.sin(t * 4));
        b.draw(g, t);
        cylinder(g, b.x - 30, b.y + b.h / 2, 24, t * .8);
        g.font = font(600, 13); g.fillStyle = 'rgba(255,255,255,.55)'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('1 fois par combat  •  1 chance sur 2', b.x + b.w / 2, b.y - 12);
      }
      if (this.cur && this.cur.type === 'roulette') this.drawRoulette(g);
    }
    for (const f of this.floats) {
      const a = 1 - clamp((f.t - .8) / .4), pop = lerp(1.8, 1, eob(clamp(f.t / .22)));
      g.save(); g.globalAlpha = a; g.translate(f.x, f.y - eoc(clamp(f.t / 1.2)) * 60); g.rotate(f.rot * (1 - clamp(f.t * 4))); g.scale(pop, pop);
      g.font = font(800, f.size); otext(g, f.txt, 0, 0, f.col, INKS, 7);
      g.restore();
    }
    if (this.mode === 'fight' && this.fightT < 1.3) this.drawFightIntro(g);
    g.restore();
    for (const b of [this.back, this.auto, this.fightBtn]) b.draw(g, t);
    this.parts.draw(g);
    if (this.mode === 'pick') this.drawPicker(g);
    if (this.mode === 'result') this.drawResult(g);
    if (this.flash > 0 && this.mode !== 'prep') { g.fillStyle = `rgba(255,255,255,${this.flash * .5})`; g.fillRect(0, 0, W, H); }
  }
  /** « FIGHT ! » au début du combat */
  drawFightIntro(g) {
    const age = this.fightT, a = 1 - clamp((age - .9) / .4);
    g.save();
    g.globalAlpha = a;
    const bh = 130 * eoc(clamp(age / .2));
    g.fillStyle = 'rgba(8,4,4,.75)'; g.fillRect(0, H / 2 - bh / 2, W, bh);
    const lg = g.createLinearGradient(0, 0, W, 0);
    lg.addColorStop(0, 'rgba(255,60,60,0)'); lg.addColorStop(.5, 'rgba(255,60,60,.9)'); lg.addColorStop(1, 'rgba(255,60,60,0)');
    g.fillStyle = lg; g.fillRect(0, H / 2 - bh / 2 - 2, W, 4); g.fillRect(0, H / 2 + bh / 2 - 2, W, 4);
    slamText(g, 'COMBAT !', W / 2, H / 2, Math.min(96, W / 7), age - .05, () => {
      const gr = g.createLinearGradient(0, -40, 0, 40); gr.addColorStop(0, '#FFE1D6'); gr.addColorStop(1, '#FF4B4B'); return gr;
    }, INKS, .05);
    g.restore();
  }
  /** Coups de lame (arc de lumière) */
  drawSlashes(g) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';
    for (const sl of this.slashes) {
      const p = sl.t / .4, r = (sl.big ? 1.2 : .85) * this.L.bw * .5, a0 = sl.a, a1 = a0 + 2.2 * eoc(clamp(p * 2.5));
      const fade = 1 - clamp((p - .3) / .7);
      for (const [lw, al, c] of [[sl.big ? 26 : 16, .25, sl.col], [sl.big ? 10 : 6, .8, sl.col], [sl.big ? 4 : 2.5, 1, WHITE]]) {
        g.lineWidth = lw * fade; g.strokeStyle = rgb(c, al * fade);
        g.beginPath(); g.arc(sl.x - r * .3, sl.y + r * .3, r, a0, a1); g.stroke();
      }
    }
    g.restore();
  }
  /** Animation de la roulette russe : le barillet tourne, ralentit... puis BANG */
  drawRoulette(g) {
    const e = this.cur, dur = BOSS_ANIM.roulette, p = clamp(this.evT / dur), spin = clamp(this.evT / (dur * .72));
    const fade = p < .1 ? p / .1 : p > .85 ? (1 - p) / .15 : 1, cx = W / 2, cy = H * .45, r = Math.min(110, W * .16);
    g.save();
    g.globalAlpha = clamp(fade);
    g.fillStyle = 'rgba(5,6,8,.6)'; g.fillRect(0, 0, W, H);
    radialGlow(g, cx, cy, r * 2.4, a => `rgba(201,48,44,${a})`, .35);
    g.font = font(800, 38); otext(g, 'ROULETTE RUSSE', cx, cy - r - 46, '#FF7A7A', INKS, 7);
    // il tourne vite puis s'arrête : la balle finit en haut (BANG sur le boss) ou en bas (BANG sur l'équipe)
    const stop = e.good ? 0 : Math.PI, rot = stop + (1 - eoc(spin)) * Math.PI * 14;
    const shake = spin >= 1 ? 0 : spin > .8 ? (Math.random() - .5) * 6 : 0;
    cylinder(g, cx + shake, cy, r, rot);
    if (spin >= 1) { // résultat
      g.font = font(800, 30);
      otext(g, e.good ? 'BANG ! LE BOSS PREND CHER' : 'BANG… SUR TON ÉQUIPE', cx, cy + r + 44, e.good ? '#FFE58A' : '#FF7A7A', INKS, 6);
    } else {
      g.font = font(700, 18); g.fillStyle = 'rgba(255,255,255,.7)'; g.textAlign = 'center';
      g.fillText('Balle en haut : le boss  •  Balle en bas : ton équipe', cx, cy + r + 40);
    }
    g.restore();
  }
  /** Position du boss (il fonce sur sa cible quand il attaque) */
  bossPos() {
    const L = this.L;
    let x = L.bx, y = L.by + Math.sin(this.t * 1.6) * 6, s = 1;
    if (this.mode === 'prep' && this.t < .45) y -= (1 - eic(this.t / .45)) * (L.by + L.bh); // il tombe du ciel
    if (this.mode === 'fight' && this.cur) {
      const e = this.cur, k = Math.sin(clamp(this.evT / BOSS_ANIM[e.type]) * Math.PI);
      if (e.type === 'smash') { const tg = L.slots[e.to]; x += (tg.x - x) * .35 * k; y += (tg.y - y) * .35 * k; }
      if (e.type === 'aoe' || e.type === 'enrage') s = 1 + .12 * k;
    }
    return { x, y, s };
  }
  drawBoss(g) {
    const L = this.L, t = this.t, b = this.boss, won = bossWon() && this.mode === 'prep';
    const p = this.bossPos(), cf = a => glowStyle(b.r, t, a);
    if (!won) {
      rays(g, p.x, p.y, L.bh * .95, t * .3, cf, .22, 16);
      rays(g, p.x, p.y, L.bh * 1.1, -t * .2, a => `rgba(255,50,50,${a})`, .12 + .05 * Math.sin(t * 2), 9);
      radialGlow(g, p.x, p.y, L.bh * .8, a => `rgba(255,70,70,${a})`, .16 + .06 * Math.sin(t * 3)); // aura menaçante
      radialGlow(g, p.x, p.y, L.bh * .7, cf, .3);
    }
    g.save();
    g.translate(p.x, p.y); g.scale(p.s, p.s);
    if (this.bossShake > 0 && this.mode !== 'prep') g.translate(Math.sin(t * 70) * 7 * this.bossShake, 0);
    drawFront(g, b, -L.bw / 2, -L.bh / 2, L.bw, L.bh, t);
    if (this.mode !== 'prep' && this.bossShake > 0) { rr(g, -L.bw / 2, -L.bh / 2, L.bw, L.bh, 22 * L.bw / 240); g.fillStyle = `rgba(255,60,60,${this.bossShake * .35})`; g.fill(); }
    if (this.bossHit > 0) { rr(g, -L.bw / 2, -L.bh / 2, L.bw, L.bh, 22 * L.bw / 240); g.fillStyle = `rgba(255,255,255,${this.bossHit * .6})`; g.fill(); }
    if (won) {
      rr(g, -L.bw / 2, -L.bh / 2, L.bw, L.bh, 22 * L.bw / 240); g.fillStyle = 'rgba(8,9,12,.6)'; g.fill();
      g.save(); g.rotate(-.25); g.font = font(800, 44 * L.bw / 240); otext(g, 'VAINCU', 0, 0, GOLD_L, INKS, 7 * L.bw / 240); g.restore();
    }
    g.restore();
    // Étiquette + barre de vie sous le boss
    const y0 = L.by + L.bh / 2 + 18, R = RAR[b.r];
    g.font = font(800, 17); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = borderPaint(g, b.r, L.bx - 100, y0 - 10, 200, 20, t);
    g.fillText('BOSS ' + R.label.toUpperCase(), L.bx, y0);
    const bf = bossFighter(b), inFight = this.mode === 'fight' || this.mode === 'result';
    const shown = inFight ? this.bossShown : bf.maxHp, max = bf.maxHp;
    const bw = Math.min(L.bw * 1.15, 300);
    hpBar(g, L.bx - bw / 2, y0 + 14, bw, 14, shown / max, '#8C1C1C', '#FF5A5A', inFight ? this.bossGhost / max : 0);
    g.font = font(700, 12); g.fillStyle = '#fff';
    g.fillText(`${fmtNum(Math.round(shown))} / ${fmtNum(max)} PV`, L.bx, y0 + 21.5);
  }
  drawTeam(g) {
    const L = this.L, t = this.t;
    if (!L.P) {
      g.font = font(800, 16); g.fillStyle = 'rgba(255,255,255,.7)'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('TON ÉQUIPE', L.sx, L.sy - L.sh / 2 - 16);
    }
    const inFight = this.mode !== 'prep' && this.mode !== 'pick';
    L.slots.forEach((s, i) => {
      const c = inFight ? this.heroes[i] && this.heroes[i].card : this.team[i];
      let x = s.x, y = s.y;
      const hv = this.mode === 'prep' ? this.slotHover[i] : 0;
      y -= hv * 8;
      if (!c) {
        if (inFight) return;
        rr(g, x - L.sw / 2, y - L.sh / 2, L.sw, L.sh, 18);
        g.fillStyle = `rgba(255,255,255,${.04 + .04 * hv})`; g.fill();
        g.setLineDash([8, 6]); g.lineWidth = 2; g.strokeStyle = `rgba(232,184,101,${.35 + .35 * hv})`; g.stroke(); g.setLineDash([]);
        g.font = font(800, 46); g.fillStyle = `rgba(232,184,101,${.5 + .3 * hv})`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('+', x, y - 10);
        g.font = font(800, 14); g.fillText('CHOISIR', x, y + 26);
        return;
      }
      let h = null;
      if (inFight) {
        h = this.heroes[i];
        if (h.shake > 0) x += Math.sin(t * 60) * 6 * h.shake;
        if (this.mode === 'fight' && this.cur) { // la carte fonce sur le boss quand elle attaque
          const e = this.cur;
          if (e.type === 'hit' && e.from === i) {
            const k = Math.sin(clamp(this.evT / BOSS_ANIM.hit) * Math.PI), bp = this.bossPos();
            x += (bp.x - x) * .3 * k; y += (bp.y - y) * .3 * k;
          }
        }
      }
      const dead = h && h.hp <= 0;
      g.save();
      g.translate(x, y); g.scale(1 + .05 * hv, 1 + .05 * hv);
      if (dead) { g.rotate(.12); g.globalAlpha = .55; g.translate(0, 10); }
      drawFront(g, c, -L.sw / 2, -L.sh / 2, L.sw, L.sh, t);
      if (dead) {
        rr(g, -L.sw / 2, -L.sh / 2, L.sw, L.sh, 22 * L.sw / 240); g.fillStyle = 'rgba(8,9,12,.65)'; g.fill();
        g.globalAlpha = 1; g.font = font(800, 40 * L.sw / 160); otext(g, 'KO', 0, 0, '#B8C0CE', INKS, 6);
      }
      if (this.mode === 'prep' && hv > .3) { // retirer
        g.beginPath(); g.arc(L.sw / 2 - 10, -L.sh / 2 + 10, 14, 0, Math.PI * 2); g.fillStyle = '#C9302C'; g.fill();
        g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
        g.font = font(800, 16); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('✕', L.sw / 2 - 10, -L.sh / 2 + 11);
      }
      g.restore();
      // Sous la carte : puissance (préparation) ou barre de vie (combat)
      const yb = s.y + L.sh / 2 + 14;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      if (h) {
        hpBar(g, s.x - L.sw / 2, yb - 5, L.sw, 11, h.shown / h.maxHp, '#2E7D4F', '#5BE38F', h.ghost / h.maxHp);
      } else {
        g.font = font(800, 14); g.fillStyle = GOLD_L; g.fillText('Puissance ' + fmtNum(powerOf(c)), s.x, yb);
      }
    });
  }
  drawInfo(g) {
    const L = this.L, t = this.t;
    let y = L.infoY;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = font(600, 15); g.fillStyle = 'rgba(255,255,255,.65)';
    g.fillText(this.rules(), L.sx, y);
    y += 30;
    if (bossWon()) {
      g.font = font(800, 20); g.fillStyle = GOLD_L; g.fillText('Boss vaincu ! Sa carte est dans ta collection.', L.sx, y);
      return;
    }
    if (!this.team.length) {
      g.font = font(800, 18); g.fillStyle = GOLD_TXT; g.fillText('Touche une case pour choisir tes cartes', L.sx, y);
      return;
    }
    // Estimation volontairement floue : pas de pourcentage ni d'équipe conseillée, c'est au joueur de tester
    const c = this.chance;
    const [label, col] = c < .1 ? ['Quasi nulles', '#FF6A6A'] : c < .3 ? ['Faibles', '#FF9A6A']
      : c < .55 ? ['Correctes', '#E8B865'] : c < .8 ? ['Bonnes', '#9BE36A'] : ['Excellentes', '#5BE38F'];
    const txt = 'Tes chances : ';
    g.font = font(800, 18);
    const tw = g.measureText(txt).width, lw = g.measureText(label).width, x0 = L.sx - (tw + lw) / 2;
    g.textAlign = 'left'; g.fillStyle = '#fff'; g.fillText(txt, x0, y);
    g.fillStyle = col; g.fillText(label, x0 + tw, y);
  }
  drawPicker(g) {
    const L = this.L, t = this.t, list = this.eligible();
    g.fillStyle = 'rgba(5,6,8,.94)'; g.fillRect(0, 0, W, H);
    g.font = font(800, L.P ? 34 : 36); otext(g, 'CHOISIS TON ÉQUIPE', W / 2, L.P ? 60 : 50, GOLD_L, INKS, 6);
    g.font = font(600, 15); g.fillStyle = 'rgba(255,255,255,.7)'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(`${this.rules()}  •  ${this.team.length}/${BOSS_TEAM} choisies`, W / 2, L.P ? 100 : 88);
    g.save();
    g.beginPath(); g.rect(0, L.pTop, W, L.pBot - L.pTop); g.clip();
    list.forEach((c, i) => {
      const p = this.pickPos(i), hv = this.pick.hover[i] || 0, sel = this.team.includes(c);
      if (p.y > L.pBot || p.y + L.pch + 26 < L.pTop) return;
      g.save();
      g.translate(p.x + L.pcw / 2, p.y + L.pch / 2 - hv * 6); g.scale(1 + .05 * hv, 1 + .05 * hv);
      if (sel) glowRR(g, -L.pcw / 2, -L.pch / 2, L.pcw, L.pch, 22 * L.pcw / 240, a => `rgba(232,184,101,${a})`, 1.6, 14);
      drawFront(g, c, -L.pcw / 2, -L.pch / 2, L.pcw, L.pch, t);
      if (sel) {
        rr(g, -L.pcw / 2, -L.pch / 2, L.pcw, L.pch, 22 * L.pcw / 240); g.lineWidth = 4; g.strokeStyle = '#E8B865'; g.stroke();
        g.beginPath(); g.arc(L.pcw / 2 - 12, -L.pch / 2 + 12, 15, 0, Math.PI * 2); g.fillStyle = goldMetal(g, -L.pch / 2 - 3, -L.pch / 2 + 27); g.fill();
        g.lineWidth = 2; g.strokeStyle = INKS; g.stroke();
        g.font = font(800, 17); g.fillStyle = INKS; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('✓', L.pcw / 2 - 12, -L.pch / 2 + 13);
      }
      g.restore();
      g.font = font(800, 13); g.fillStyle = sel ? GOLD_L : 'rgba(255,255,255,.6)'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('Puissance ' + fmtNum(powerOf(c)), p.x + L.pcw / 2, p.y + L.pch + 13);
    });
    g.restore();
    this.done.draw(g, t);
  }
  drawResult(g) {
    const L = this.L, t = this.t, k = eoc(clamp(this.rt / .5)), win = this.battle.win;
    g.fillStyle = `rgba(5,6,8,${.8 * k})`; g.fillRect(0, 0, W, H);
    g.save(); g.globalAlpha = k;
    const pop = eob(clamp(this.rt / .5));
    g.save(); g.translate(W / 2, L.P ? 120 : 90); g.scale(pop, pop);
    g.font = font(800, L.P ? 58 : 64);
    if (win) otext(g, 'VICTOIRE !', 0, 0, goldMetal(g, -30, 30), INKS, 9);
    else otext(g, 'DÉFAITE…', 0, 0, '#B8C0CE', INKS, 9);
    g.restore();
    if (win) {
      const ch = Math.min(L.P ? 400 : 380, H - 330), cw = ch / 1.4, cy = (L.P ? 160 : 130) + ch / 2;
      rays(g, W / 2, cy, ch * 1.1, t * .4, a => glowStyle(this.boss.r, t, a), .3, 18);
      radialGlow(g, W / 2, cy, ch * .8, a => glowStyle(this.boss.r, t, a), .45);
      g.save(); g.translate(W / 2, cy + Math.sin(t * 2) * 6); g.scale(pop, pop); g.rotate(Math.sin(t * 1.3) * .03);
      drawFront(g, this.boss, -cw / 2, -ch / 2, cw, ch, t);
      if (this.isNew) badge(g, 'NOUVEAU', THEME.gold, THEME.goldDark, -cw / 2, -ch / 2, cw, t);
      g.restore();
      g.font = font(800, 22); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(`Tu as gagné la carte ${this.boss.name} !`, W / 2, cy + ch / 2 + 30);
    } else {
      g.font = font(700, 20); g.fillStyle = 'rgba(255,255,255,.8)'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const left = bossTriesLeft();
      g.fillText(left > 0 ? `Le boss a gagné. Il te reste ${left} essai${left > 1 ? 's' : ''}.` : 'Le boss a gagné, et tu n\'as plus d\'essais…', W / 2, H / 2 - 10);
      g.font = font(600, 16); g.fillStyle = 'rgba(255,255,255,.55)';
      g.fillText(left > 0 ? 'Change ton équipe et retente ta chance !' : `Nouveau boss dans ${fmtLong(bossMsLeft())}`, W / 2, H / 2 + 22);
    }
    g.restore();
    this.cont.draw(g, t);
  }
}
