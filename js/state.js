'use strict';
// La sauvegarde (dans le navigateur) et la logique : tirage RNG, boosters, vente.

const state = (() => {
  const empty = { counts: {}, coins: 0, lastFree: 0, opened: 0, codesUsed: [], gadgets: [], ammo: 0, reload: 0, ammoLock: 0, bonus: 0 };
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const s = Object.assign(empty, JSON.parse(raw));
      if (!Array.isArray(s.codesUsed)) s.codesUsed = [];
      if (!Array.isArray(s.gadgets)) s.gadgets = [];
      if (s.secretClaimed && !s.codesUsed.includes('67')) s.codesUsed.push('67'); // ancienne sauvegarde
      if (Array.isArray(s.usedCodes)) { // codes notés par l'ancien bouton CODES de l'accueil
        for (const c of s.usedCodes) if (!s.codesUsed.includes(c.toLowerCase())) s.codesUsed.push(c.toLowerCase());
        delete s.usedCodes;
      }
      // Son Goku : l'ancien code « 67 » est devenu « tractor » (pas de 2e Goku pour ceux qui l'ont déjà eu)
      if (s.codesUsed.includes('67') && !s.codesUsed.includes('tractor')) s.codesUsed.push('tractor');
      delete s.secretClaimed;
      return s;
    }
  } catch (e) { /* stockage indisponible */ }
  return empty;
})();
function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { /* tant pis */ }
}
const count = id => state.counts[id] || 0;
const uniqueOwned = () => CARDS.filter(c => count(c.id) > 0).length;
/** Les cartes qu'on a le droit de voir : les divines seulement une fois débloquées */
const visibleCards = () => CARDS.filter(c => !isSecret(c) || count(c.id) > 0);
/** Résultat : { card } ou { infinite: true } si ok, sinon { err: 'faux' | 'utilise' } */
function redeemCode(raw) {
  const code = String(raw).normalize('NFC').trim().toLowerCase(), id = CODES[code]; // NFC : « é » tapé de 2 façons = pareil
  if (code.replace(/\s+/g, '') === INFINITE_CODE) { // réutilisable : relance juste les 5 min
    state.infiniteUntil = Date.now() + INFINITE_TIME;
    save();
    return { infinite: true };
  }
  const card = id && CARDS.find(c => c.id === id);
  if (!card) return { err: 'faux' };
  if (state.codesUsed.includes(code)) return { err: 'utilise' };
  state.codesUsed.push(code); // chaque code ne marche qu'une seule fois
  state.counts[id] = count(id) + 1;
  save();
  return { card };
}
// MemeCoins infinis (code « Mc Pao ») : on peut tout payer et rien n'est retiré
const infiniteLeft = () => Math.max(0, Math.min(INFINITE_TIME, (state.infiniteUntil || 0) - Date.now()));
const isInfinite = () => infiniteLeft() > 0;
const canPay = n => isInfinite() || state.coins >= n;
function pay(n) {
  if (!canPay(n)) return false;
  if (!isInfinite()) state.coins -= n;
  return true;
}
const totalCards = () => CARDS.reduce((s, c) => s + count(c.id), 0);
// Boosters gratuits en stock : 1 de plus tous les COOLDOWN depuis state.lastFree, max MAX_FREE.
const freeElapsed = () => {
  const now = Date.now();
  if (state.lastFree > now) state.lastFree = now; // horloge du PC revenue en arrière
  return now - state.lastFree;
};
const freeCount = () => Math.min(MAX_FREE, Math.floor(freeElapsed() / COOLDOWN));
/** Temps avant le prochain booster gratuit (0 si le stock est plein) */
const msLeft = () => freeCount() >= MAX_FREE ? 0 : COOLDOWN - freeElapsed() % COOLDOWN;
const freeReady = () => freeCount() > 0;
const fmtTime = ms => { const s = Math.ceil(ms / 1000); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
const fmtNum = n => Math.round(n).toLocaleString('fr-CH');

/** Chance d'une rareté dans un booster (le Trèfle à 67 feuilles booste Épique, Légendaire et Mythique) */
const rarityRate = k => RAR[k].rate * (hasGadget('clover') && rank(k) >= 2 ? CLOVER_MUL : 1);
/** Tire une rareté au hasard. min = rareté minimum (boosters spéciaux) */
function rollRarity(min = 'COMMUN') {
  const pool = ORDER.filter(k => rank(k) >= rank(min) && rarityRate(k) > 0);
  let roll = Math.random() * pool.reduce((s, k) => s + rarityRate(k), 0);
  for (const k of pool) { roll -= rarityRate(k); if (roll < 0) return k; }
  return pool[pool.length - 1] || 'COMMUN';
}
function drawRandomCard(min) {
  let i = rank(rollRarity(min));
  let pool = [];
  while (i >= 0) { pool = CARDS.filter(c => c.r === ORDER[i]); if (pool.length) break; i--; }
  if (!pool.length) pool = CARDS;
  return pool[Math.floor(Math.random() * pool.length)];
}
/** kind : 'free' (stock gratuit), 'bonus' (boosters gagnés au calendrier / au pass) ou 'buy' (MemeCoins) */
function openBooster(kind) {
  if (kind !== 'free' && kind !== 'buy' && kind !== 'bonus') return null;
  if (kind === 'bonus') { if (!(state.bonus > 0)) return null; state.bonus--; }
  if (kind === 'free') {
    if (!freeReady()) return null;
    // stock plein : le minuteur repart de zéro maintenant ; sinon on retire juste un booster du stock
    if (freeCount() >= MAX_FREE) state.lastFree = Date.now() - (MAX_FREE - 1) * COOLDOWN;
    else state.lastFree += COOLDOWN;
  }
  if (kind === 'buy' && !pay(BOOSTER_PRICE)) return null;
  const res = [];
  for (let i = 0; i < PER_BOOSTER; i++) res.push(addDrawn(drawRandomCard()));
  return afterOpen(res);
}
/** Booster spécial (type = clé de SPECIAL_PACKS) : chaque carte a une rareté minimum. Gratuit (déjà gagné). */
function openSpecial(type) {
  const P = SPECIAL_PACKS[type];
  if (!P) return null;
  return afterOpen(P.min.map(min => addDrawn(drawRandomCard(min))));
}
function addDrawn(card) {
  const before = count(card.id);
  state.counts[card.id] = before + 1;
  return { card, isNew: before === 0 };
}
/** Ce qui se passe après chaque booster ouvert : fusil, missions, XP, sauvegarde */
function afterOpen(res) {
  state.opened++;
  holdMsgs(); // les messages attendent que les cartes soient retournées
  if (hasGadget('reroll')) {
    // cartouches entamées au booster d'avant : celles qui restent sont perdues (la recharge a déjà commencé)
    if (state.ammoLock) { state.ammo = 0; state.ammoLock = 0; }
    if (state.ammo < AMMO_MAX && ++state.reload >= RELOAD_EVERY) { state.reload = 0; state.ammo = AMMO_MAX; } // fusil rechargé
  }
  questEvent('open');
  let xp = XP_GAIN.booster;
  for (const d of res) {
    const k = rank(d.card.r);
    xp += XP_GAIN.rarity[k];
    if (k >= 2) questEvent('epic');
    if (k >= 3) questEvent('leg');
    if (d.isNew) questEvent('new');
  }
  giveXp(xp);
  save();
  return res;
}
/** noSell: true dans data.js = carte invendable */
const canSell = card => !card.noSell;
/** Prix de vente d'une carte (x2 avec la Couronne du Sigma) */
const sellValue = card => RAR[card.r].sell * (hasGadget('crown') ? CROWN_SELL : 1);
function sellCopies(card, n) {
  if (!canSell(card)) return 0;
  n = Math.min(n, count(card.id));
  if (n <= 0) return 0;
  state.counts[card.id] -= n;
  const value = n * sellValue(card);
  state.coins += value;
  questEvent('sell', n);
  giveXp(XP_GAIN.sell * n);
  save();
  return value;
}
const duplicatesValue = () => CARDS.reduce((s, c) => s + (canSell(c) ? Math.max(0, count(c.id) - 1) * sellValue(c) : 0), 0);

// ----- Market : 3 offres, les mêmes pour tout le monde pendant 12 h -----
const marketPeriod = () => Math.floor(Date.now() / MARKET_PERIOD);
const marketMsLeft = () => MARKET_PERIOD - Date.now() % MARKET_PERIOD;
/** Petit générateur pseudo-aléatoire : même graine = mêmes nombres (donc mêmes offres pendant 12 h) */
function seeded(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function marketOffers() {
  const rnd = seeded(marketPeriod() * 7919 + 67);
  const total = ORDER.reduce((s, k) => s + RAR[k].shopRate, 0);
  const offers = [];
  for (let n = 0; n < 200 && offers.length < MARKET_SIZE; n++) {
    let roll = rnd() * total, r = ORDER[0];
    for (const k of ORDER) { roll -= RAR[k].shopRate; if (roll < 0) { r = k; break; } }
    const pool = CARDS.filter(c => c.r === r && !offers.some(o => o.card === c));
    if (!pool.length) continue;
    const card = pool[Math.floor(rnd() * pool.length)];
    const price = Math.round(RAR[r].shop * (.85 + rnd() * .3) / 5) * 5; // le vendeur arrondit à sa sauce
    offers.push({ card, price, seller: MARKET_SELLERS[Math.floor(rnd() * MARKET_SELLERS.length)] });
  }
  return offers;
}
function syncMarket() {
  const p = marketPeriod();
  if (!state.market || state.market.period !== p) state.market = { period: p, bought: [] };
}
function marketBought(card) { syncMarket(); return state.market.bought.includes(card.id); }
function buyOffer(o) {
  if (marketBought(o.card) || !pay(o.price)) return false;
  state.counts[o.card.id] = count(o.card.id) + 1;
  state.market.bought.push(o.card.id);
  questEvent('market');
  giveXp(XP_GAIN.market);
  save();
  return true;
}
const fmtLong = ms => { const s = Math.ceil(ms / 1000); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(v => String(v).padStart(2, '0')).join(':'); };

// ----- Gadgets : achetés une seule fois, gardés pour toujours -----
const hasGadget = id => state.gadgets.includes(id);
function buyGadget(gd) {
  if (hasGadget(gd.id) || !pay(gd.price)) return false;
  state.gadgets.push(gd.id);
  if (gd.id === 'reroll') { state.ammo = AMMO_MAX; state.reload = 0; } // livré chargé
  if (gd.id === 'printer') state.printer = Date.now();                // l'imprimante démarre maintenant
  if (gd.id === 'press') state.press = 0;                             // 1er Booster Doré tout de suite
  save();
  return true;
}
/** Chance (0 à 1) qu'un booster contienne au moins 1 fois cette carte */
function boosterChance(card) {
  const total = ORDER.reduce((s, k) => s + rarityRate(k), 0);
  const pool = CARDS.filter(c => c.r === card.r).length;
  const one = rarityRate(card.r) / total / pool;
  return 1 - Math.pow(1 - one, PER_BOOSTER);
}
/** Fusil à re-tirage : la carte visée quitte la collection et une autre est tirée à sa place.
 *  Renvoie { card, isNew } comme openBooster, ou null s'il n'y a plus de cartouche. */
function rerollCard(card) {
  if (!hasGadget('reroll') || state.ammo <= 0 || count(card.id) <= 0 || isSecret(card)) return null; // jamais sur une carte de code
  // 1er tir : les cartouches ne valent plus que pour ce booster, et la recharge démarre
  if (!state.ammoLock) { state.ammoLock = state.opened; state.reload = 0; }
  state.ammo--;
  state.counts[card.id]--;
  const nc = drawRandomCard(), before = count(nc.id);
  state.counts[nc.id] = before + 1;
  questEvent('shoot');
  save();
  return { card: nc, isNew: before === 0 };
}
/** Boosters encore à ouvrir avant la prochaine recharge */
const reloadLeft = () => RELOAD_EVERY - (state.reload || 0);

// ----- Combat de boss -----
const bossPeriod = () => Math.floor(Date.now() / BOSS_PERIOD);
const bossMsLeft = () => BOSS_PERIOD - Date.now() % BOSS_PERIOD;
/** Le boss actuel (le même pour tout le monde pendant 2 h) */
function currentBoss() {
  const rnd = seeded(bossPeriod() * 104729 + 67);
  const r = rnd() < BOSS_MYTH_CHANCE ? 'MYTHIQUE' : 'LEGENDAIRE';
  const pool = CARDS.filter(c => c.r === r);
  return pool[Math.floor(rnd() * pool.length)];
}
function syncBoss() {
  const p = bossPeriod();
  if (!state.boss || state.boss.period !== p) state.boss = { period: p, tries: 0, won: false };
}
/** Essais par boss (+1 avec l'Armure Sigma) */
const bossMaxTries = () => BOSS_TRIES + (hasGadget('shield') ? SHIELD_TRIES : 0);
const bossTriesLeft = () => { syncBoss(); return Math.max(0, bossMaxTries() - state.boss.tries); };
const bossWon = () => { syncBoss(); return state.boss.won; };
/** Est-ce que cette carte a le droit de combattre ce boss ? */
const bossAllowed = (card, boss) => rank(card.r) <= rank(BOSS_MAX_RARITY[boss.r]);

/** Stats de combat d'une carte de l'équipe */
function fighter(card) {
  const m = POWER[card.r], hp = Math.round(card.def * m * HP_MUL);
  return { card, hp, maxHp: hp, atk: card.atk * m };
}
/** Stats de combat du boss */
function bossFighter(card) {
  const B = BOSS_STATS[card.r], R = RAR[card.r];
  const k = v => .85 + .3 * clamp((v - R.min) / (R.max - R.min)); // carte forte = boss un peu plus fort
  const hp = Math.round(B.hp * k(card.def));
  return { card, hp, maxHp: hp, atk: B.atk * k(card.atk) };
}
/**
 * Un combat de boss qui avance coup par coup : next() donne le coup suivant (null quand c'est fini).
 * Chaque tour : toutes nos cartes frappent, puis le boss frappe une carte (tous les 3 tours : attaque de zone).
 * roulette() = gadget Roulette russe : 1 chance sur 2 de blesser gravement le boss... ou toute notre équipe.
 * bonus(), heal() et ultimate() : ce que le joueur gagne en touchant l'écran au bon moment (écran boss).
 */
class Battle {
  constructor(team, bossCard, rnd = Math.random) {
    this.heroes = team.map(fighter); this.boss = bossFighter(bossCard); this.rnd = rnd;
    this.armor = hasGadget('shield') ? SHIELD_DMG : 1; // Armure Sigma : dégâts reçus réduits
    this.turn = 1; this.i = 0; this.done = false; this.win = false; this.usedRoulette = false;
  }
  roll() { return .85 + this.rnd() * .3; }
  alive() { return this.heroes.map((h, i) => i).filter(i => this.heroes[i].hp > 0); }
  end(win) { this.done = true; this.win = win; }
  next() {
    if (this.done) return null;
    // nos cartes frappent l'une après l'autre
    while (this.i < this.heroes.length && this.heroes[this.i].hp <= 0) this.i++;
    if (this.i < this.heroes.length) {
      const h = this.heroes[this.i], crit = this.rnd() < .12, dmg = Math.round(h.atk * this.roll() * (crit ? 1.6 : 1));
      this.boss.hp = Math.max(0, this.boss.hp - dmg);
      const e = { type: 'hit', from: this.i, dmg, crit, hp: this.boss.hp };
      this.i++;
      if (!this.boss.hp) this.end(true);
      return e;
    }
    // puis le boss
    if (this.turn > 20) { this.end(false); return { type: 'enrage' }; } // trop long : le boss s'énerve et gagne
    let e;
    const alive = this.alive();
    if (this.turn % 3 === 0) { // attaque de zone : touche tout le monde, moins fort
      e = { type: 'aoe', hits: alive.map(i => {
        const dmg = Math.round(this.boss.atk * .55 * this.roll() * this.armor);
        this.heroes[i].hp = Math.max(0, this.heroes[i].hp - dmg);
        return { to: i, dmg, hp: this.heroes[i].hp };
      }) };
    } else {
      const i = alive[Math.floor(this.rnd() * alive.length)], dmg = Math.round(this.boss.atk * this.roll() * this.armor);
      this.heroes[i].hp = Math.max(0, this.heroes[i].hp - dmg);
      e = { type: 'smash', to: i, dmg, hp: this.heroes[i].hp };
    }
    this.turn++; this.i = 0;
    if (!this.alive().length) this.end(false);
    return e;
  }
  roulette() {
    if (this.done || this.usedRoulette) return null;
    this.usedRoulette = true;
    if (this.rnd() < .5) { // BANG sur le boss
      const dmg = Math.round(this.boss.maxHp * ROULETTE_BOSS_DMG);
      this.boss.hp = Math.max(0, this.boss.hp - dmg);
      if (!this.boss.hp) this.end(true);
      return { type: 'roulette', good: true, dmg, hp: this.boss.hp };
    }
    const hits = this.alive().map(i => { // BANG sur notre équipe
      const h = this.heroes[i], dmg = Math.round(h.maxHp * ROULETTE_TEAM_DMG);
      h.hp = Math.max(0, h.hp - dmg);
      return { to: i, dmg, hp: h.hp };
    });
    if (!this.alive().length) this.end(false);
    return { type: 'roulette', good: false, hits };
  }
  /** Coup parfait : dégâts en plus sur le boss. Renvoie ses PV. */
  bonus(dmg) {
    if (this.done && !this.win) return this.boss.hp;
    this.boss.hp = Math.max(0, this.boss.hp - dmg);
    if (!this.boss.hp && !this.done) this.end(true);
    return this.boss.hp;
  }
  /** Parade : la carte récupère une partie des dégâts qu'elle vient de prendre. Renvoie ses PV. */
  heal(i, n) {
    const h = this.heroes[i];
    h.hp = Math.min(h.maxHp, h.hp + n);
    if (this.done && !this.win && this.alive().length) this.done = false; // la parade a sauvé l'équipe
    return h.hp;
  }
  /** ULTIME : toutes les cartes encore debout frappent en même temps */
  ultimate() {
    if (this.done) return null;
    const dmg = Math.round(this.alive().reduce((s, i) => s + this.heroes[i].atk, 0) * ULT_MUL * this.roll());
    this.boss.hp = Math.max(0, this.boss.hp - dmg);
    if (!this.boss.hp) this.end(true);
    return { type: 'ultimate', dmg, hp: this.boss.hp };
  }
}
/** Simule tout un combat d'un coup (sans roulette). Renvoie { win, log }. */
function simulateBattle(team, bossCard, rnd = Math.random) {
  const b = new Battle(team, bossCard, rnd), log = [];
  let e;
  while ((e = b.next())) log.push(e);
  return { win: b.win, log };
}
/** Chance de victoire estimée (on simule le combat plein de fois) */
function bossWinChance(team, bossCard, n = 300) {
  if (!team.length) return 0;
  let w = 0;
  for (let i = 0; i < n; i++) if (simulateBattle(team, bossCard).win) w++;
  return w / n;
}
/** Lance un essai : il est compté et sauvegardé tout de suite (recharger la page = essai perdu). Renvoie un Battle. */
function startBossFight(team) {
  const boss = currentBoss();
  if (bossTriesLeft() <= 0 || bossWon() || !team.length || team.length > BOSS_TEAM) return null;
  if (!team.every(c => count(c.id) > 0 && bossAllowed(c, boss))) return null;
  if (team.filter(c => c.r === 'DIVIN').length > BOSS_MAX_DIVINE) return null;
  state.boss.tries++;
  questEvent('boss');
  giveXp(XP_GAIN.bossTry);
  save();
  return new Battle(team, boss);
}
/** Boss battu : on gagne sa carte, et il ne peut plus être combattu avant le prochain (2 h) */
function claimBossWin(boss) {
  syncBoss();
  if (state.boss.won) return false;
  const isNew = count(boss.id) === 0;
  state.boss.won = true;
  state.counts[boss.id] = count(boss.id) + 1;
  giveXp(XP_GAIN.bossWin);
  save();
  return isNew;
}
