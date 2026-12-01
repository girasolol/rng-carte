'use strict';
// La sauvegarde (dans le navigateur) et la logique : tirage RNG, boosters, vente.

const state = (() => {
  const empty = { counts: {}, coins: 0, lastFree: 0, opened: 0 };
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return Object.assign(empty, JSON.parse(raw));
  } catch (e) { /* stockage indisponible */ }
  return empty;
})();
function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { /* tant pis */ }
}
const count = id => state.counts[id] || 0;
const uniqueOwned = () => CARDS.filter(c => count(c.id) > 0).length;
const totalCards = () => CARDS.reduce((s, c) => s + count(c.id), 0);
const msLeft = () => Math.max(0, Math.min(COOLDOWN, COOLDOWN - (Date.now() - state.lastFree)));
const freeReady = () => msLeft() === 0;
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
/** kind : 'free' (timer), 'buy' (MemeCoins) ou 'test' (bouton temporaire) */
function openBooster(kind) {
  if (kind === 'free') { if (!freeReady()) return null; state.lastFree = Date.now(); }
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
function sellCopies(card, n) {
  n = Math.min(n, count(card.id));
  if (n <= 0) return 0;
  state.counts[card.id] -= n;
  const value = n * RAR[card.r].sell;
  state.coins += value;
  save();
  return value;
}
const duplicatesValue = () => CARDS.reduce((s, c) => s + Math.max(0, count(c.id) - 1) * RAR[c.r].sell, 0);
