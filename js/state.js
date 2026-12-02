'use strict';
// La sauvegarde (dans le navigateur) et la logique : tirage RNG, boosters, vente.

const state = (() => {
  const empty = { counts: {}, coins: 0, lastFree: 0, opened: 0, codesUsed: [], gadgets: [], ammo: 0, reload: 0, ammoLock: 0 };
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

function rollRarity() {
  let roll = Math.random() * ORDER.reduce((s, k) => s + RAR[k].rate, 0);
  for (const k of ORDER) { roll -= RAR[k].rate; if (roll < 0) return k; }
  return 'COMMUN';
}
function drawRandomCard() {
  let i = rank(rollRarity());
  let pool = [];
  while (i >= 0) { pool = CARDS.filter(c => c.r === ORDER[i]); if (pool.length) break; i--; }
  if (!pool.length) pool = CARDS;
  return pool[Math.floor(Math.random() * pool.length)];
}
/** kind : 'free' (stock gratuit) ou 'buy' (MemeCoins) */
function openBooster(kind) {
  if (kind !== 'free' && kind !== 'buy') return null;
  if (kind === 'free') {
    if (!freeReady()) return null;
    // stock plein : le minuteur repart de zéro maintenant ; sinon on retire juste un booster du stock
    if (freeCount() >= MAX_FREE) state.lastFree = Date.now() - (MAX_FREE - 1) * COOLDOWN;
    else state.lastFree += COOLDOWN;
  }
  if (kind === 'buy' && !pay(BOOSTER_PRICE)) return null;
  const res = [];
  for (let i = 0; i < PER_BOOSTER; i++) {
    const card = drawRandomCard();
    const before = count(card.id);
    state.counts[card.id] = before + 1;
    res.push({ card, isNew: before === 0 });
  }
  state.opened++;
  if (hasGadget('reroll')) {
    // cartouches entamées au booster d'avant : celles qui restent sont perdues (la recharge a déjà commencé)
    if (state.ammoLock) { state.ammo = 0; state.ammoLock = 0; }
    if (state.ammo < AMMO_MAX && ++state.reload >= RELOAD_EVERY) { state.reload = 0; state.ammo = AMMO_MAX; } // fusil rechargé
  }
  save();
  return res;
}
/** noSell: true dans data.js = carte invendable */
const canSell = card => !card.noSell;
function sellCopies(card, n) {
  if (!canSell(card)) return 0;
  n = Math.min(n, count(card.id));
  if (n <= 0) return 0;
  state.counts[card.id] -= n;
  const value = n * RAR[card.r].sell;
  state.coins += value;
  save();
  return value;
}
const duplicatesValue = () => CARDS.reduce((s, c) => s + (canSell(c) ? Math.max(0, count(c.id) - 1) * RAR[c.r].sell : 0), 0);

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
  save();
  return true;
}
/** Chance (0 à 1) qu'un booster contienne au moins 1 fois cette carte */
function boosterChance(card) {
  const total = ORDER.reduce((s, k) => s + RAR[k].rate, 0);
  const pool = CARDS.filter(c => c.r === card.r).length;
  const one = RAR[card.r].rate / total / pool;
  return 1 - Math.pow(1 - one, PER_BOOSTER);
}
/** Fusil à re-tirage : la carte visée quitte la collection et une autre est tirée à sa place.
 *  Renvoie { card, isNew } comme openBooster, ou null s'il n'y a plus de cartouche. */
function rerollCard(card) {
  if (!hasGadget('reroll') || state.ammo <= 0 || count(card.id) <= 0) return null;
  // 1er tir : les cartouches ne valent plus que pour ce booster, et la recharge démarre
  if (!state.ammoLock) { state.ammoLock = state.opened; state.reload = 0; }
  state.ammo--;
  state.counts[card.id]--;
  const nc = drawRandomCard(), before = count(nc.id);
  state.counts[nc.id] = before + 1;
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
const bossTriesLeft = () => { syncBoss(); return BOSS_TRIES - state.boss.tries; };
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
 * Simule tout le combat d'un coup. Renvoie { win, log } : log = la liste des coups, rejouée ensuite à l'écran.
 * Chaque tour : toutes nos cartes frappent, puis le boss frappe une carte (tous les 3 tours : attaque de zone).
 */
function simulateBattle(team, bossCard, rnd = Math.random) {
  const heroes = team.map(fighter), boss = bossFighter(bossCard), log = [];
  const roll = () => .85 + rnd() * .3;
  for (let turn = 1; turn <= 20; turn++) {
    for (let i = 0; i < heroes.length; i++) {
      if (heroes[i].hp <= 0) continue;
      const crit = rnd() < .12, dmg = Math.round(heroes[i].atk * roll() * (crit ? 1.6 : 1));
      boss.hp = Math.max(0, boss.hp - dmg);
      log.push({ type: 'hit', from: i, dmg, crit, hp: boss.hp });
      if (!boss.hp) return { win: true, log, boss, heroes };
    }
    const alive = heroes.map((h, i) => i).filter(i => heroes[i].hp > 0);
    if (turn % 3 === 0) { // attaque de zone : touche tout le monde, moins fort
      log.push({ type: 'aoe', hits: alive.map(i => {
        const dmg = Math.round(boss.atk * .55 * roll());
        heroes[i].hp = Math.max(0, heroes[i].hp - dmg);
        return { to: i, dmg, hp: heroes[i].hp };
      }) });
    } else {
      const i = alive[Math.floor(rnd() * alive.length)], dmg = Math.round(boss.atk * roll());
      heroes[i].hp = Math.max(0, heroes[i].hp - dmg);
      log.push({ type: 'smash', to: i, dmg, hp: heroes[i].hp });
    }
    if (heroes.every(h => h.hp <= 0)) return { win: false, log, boss, heroes };
  }
  log.push({ type: 'enrage' }); // trop long : le boss s'énerve et gagne
  return { win: false, log, boss, heroes };
}
/** Chance de victoire estimée (on simule le combat plein de fois) */
function bossWinChance(team, bossCard, n = 300) {
  if (!team.length) return 0;
  let w = 0;
  for (let i = 0; i < n; i++) if (simulateBattle(team, bossCard).win) w++;
  return w / n;
}
/** Lance un essai : le résultat est calculé et sauvegardé tout de suite (pas de triche en rechargeant la page) */
function startBossFight(team) {
  const boss = currentBoss();
  if (bossTriesLeft() <= 0 || bossWon() || !team.length || team.length > BOSS_TEAM) return null;
  if (!team.every(c => count(c.id) > 0 && bossAllowed(c, boss))) return null;
  const res = simulateBattle(team, boss);
  state.boss.tries++;
  if (res.win) { state.boss.won = true; res.isNew = count(boss.id) === 0; state.counts[boss.id] = count(boss.id) + 1; }
  save();
  return res;
}
