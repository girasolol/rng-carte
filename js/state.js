'use strict';
// La sauvegarde (dans le navigateur) et la logique : tirage RNG, boosters, vente.

const state = (() => {
  const empty = { counts: {}, coins: 0, lastFree: 0, opened: 0, usedCodes: [] };
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const s = Object.assign(empty, JSON.parse(raw));
      // anciennes sauvegardes : le code 67 était noté dans secretClaimed
      if (s.secretClaimed && !s.usedCodes.includes('67')) s.usedCodes.push('67');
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
  if (kind === 'buy') { if (state.coins < BOOSTER_PRICE) return null; state.coins -= BOOSTER_PRICE; }
  const res = [];
  for (let i = 0; i < PER_BOOSTER; i++) {
    const card = drawRandomCard();
    const before = count(card.id);
    state.counts[card.id] = before + 1;
    res.push({ card, isNew: before === 0 });
  }
  state.opened++;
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
  if (marketBought(o.card) || state.coins < o.price) return false;
  state.coins -= o.price;
  state.counts[o.card.id] = count(o.card.id) + 1;
  state.market.bought.push(o.card.id);
  save();
  return true;
}
const fmtLong = ms => { const s = Math.ceil(ms / 1000); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(v => String(v).padStart(2, '0')).join(':'); };

// ----- Codes -----
/** Utilise un code. Renvoie { error } ou { card, isNew, coins }. */
function redeemCode(raw) {
  const code = String(raw || '').trim().toUpperCase();
  const def = CODES[code];
  if (!code) return { error: 'Tape un code !' };
  if (!def) return { error: 'Code faux…' };
  if (state.usedCodes.includes(code)) return { error: 'Code déjà utilisé !' };
  state.usedCodes.push(code);
  const card = def.card ? CARDS.find(c => c.id === def.card) : null, isNew = card ? count(card.id) === 0 : false;
  if (card) state.counts[card.id] = count(card.id) + 1;
  if (def.coins) state.coins += def.coins;
  save();
  return { card, isNew, coins: def.coins || 0 };
}
