'use strict';
// La progression : Sigma Pass (XP, paliers), missions du jour, calendrier de l'avent,
// et les gadgets qui marchent avec le temps (Imprimante à MemeCoins, Presse dorée).
// Les réglages (récompenses, prix, XP) sont dans data.js.

/** Messages mis de côté pendant l'ouverture d'un booster (sinon « Mission terminée : carte légendaire » spoile la carte) */
let heldMsgs = null;
/** Petit message à l'écran (le jeu n'est pas encore chargé quand ce fichier est lu, d'où le test) */
const say = (msg, col) => {
  if (heldMsgs) heldMsgs.push([msg, col]);
  else if (typeof game !== 'undefined' && game.toast) game.toast(msg, col);
};
const holdMsgs = () => { heldMsgs = heldMsgs || []; };
/** Affiche les messages mis de côté (quand toutes les cartes sont retournées, ou en changeant d'écran) */
function flushMsgs() { const m = heldMsgs; heldMsgs = null; if (m) m.forEach(([a, b]) => say(a, b)); }
const MONTHS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
/** Le jour d'aujourd'hui (heure locale), ex : 2026-12-10 -> 20261210 */
const dayKey = (d = new Date()) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
const isDecember = () => new Date().getMonth() === 11;
/** Temps avant minuit (nouvelles missions) */
const msToMidnight = () => { const d = new Date(), m = new Date(d); m.setHours(24, 0, 0, 0); return m - d; };

// ----- Récompenses (calendrier et pass) -----
/** Donne une récompense { coins, boosters, xp, ammo, pack }. Renvoie le booster spécial ouvert (ou null). */
function grantReward(r) {
  if (r.coins) state.coins += r.coins;
  if (r.boosters) state.bonus = (state.bonus || 0) + r.boosters;
  if (r.ammo && hasGadget('reroll')) { state.ammo = AMMO_MAX; state.reload = 0; state.ammoLock = 0; }
  else if (r.ammo) state.coins += 500; // pas de fusil : on donne des MemeCoins à la place
  if (r.xp) giveXp(r.xp, true);
  const res = r.pack ? openSpecial(r.pack) : null;
  save();
  return res;
}
/** Texte d'une récompense, ex : « 500 MemeCoins + Booster Doré » */
function rewardText(r) {
  const out = [];
  if (r.pack) out.push(SPECIAL_PACKS[r.pack].name);
  if (r.boosters) out.push(`${r.boosters} booster${r.boosters > 1 ? 's' : ''}`);
  if (r.coins) out.push(`${fmtNum(r.coins)} MemeCoins`);
  if (r.xp) out.push(`${fmtNum(r.xp)} XP`);
  if (r.ammo) out.push(hasGadget('reroll') ? 'Fusil rechargé' : '+500 MemeCoins');
  return out.join(' + ');
}

// ----- Sigma Pass -----
const passSeason = () => { const d = new Date(); return d.getFullYear() * 12 + d.getMonth(); };
const passName = () => isDecember() ? 'Saison Noël Sigma' : 'Saison ' + MONTHS[new Date().getMonth()];
/** Temps avant la fin de la saison (fin du mois) */
const passMsLeft = () => { const d = new Date(), e = new Date(d.getFullYear(), d.getMonth() + 1, 1); return e - d; };
function syncPass() {
  const s = passSeason();
  if (!state.pass || state.pass.season !== s) state.pass = { season: s, xp: 0, premium: false, free: [], prem: [] };
  return state.pass;
}
/** Palier atteint + XP dans le palier en cours */
function passLevel() {
  let xp = syncPass().xp, tier = 0;
  while (tier < PASS_TIERS && xp >= passNeed(tier)) { xp -= passNeed(tier); tier++; }
  return { tier, into: xp, need: tier < PASS_TIERS ? passNeed(tier) : 0, max: tier >= PASS_TIERS };
}
/** Ajoute de l'XP (x2 avec la Couronne). quiet = pas de message pour l'XP elle-même. */
function giveXp(n, quiet = true) {
  if (!n) return;
  const before = passLevel().tier;
  syncPass().xp += Math.round(n * (hasGadget('crown') ? CROWN_XP : 1));
  const after = passLevel().tier;
  if (after > before) {
    say(`SIGMA PASS : palier ${after} atteint !`, '#C9A2FF');
    if (typeof SFX !== 'undefined') SFX.play('levelup');
  } else if (!quiet) say(`+${fmtNum(n)} XP`, '#C9A2FF');
}
const passClaimed = (tier, prem) => syncPass()[prem ? 'prem' : 'free'].includes(tier);
/** Peut-on récupérer la récompense de ce palier ? */
const passCanClaim = (tier, prem) => passLevel().tier >= tier && !passClaimed(tier, prem) && (!prem || syncPass().premium);
const passClaimable = () => {
  let n = 0;
  for (let i = 1; i <= PASS_TIERS; i++) { if (passCanClaim(i, false)) n++; if (passCanClaim(i, true)) n++; }
  return n;
};
/** Récupère une récompense. Renvoie { reward, res } (res = booster spécial ouvert), ou null */
function claimPass(tier, prem) {
  if (!passCanClaim(tier, prem)) return null;
  syncPass()[prem ? 'prem' : 'free'].push(tier);
  const reward = passRewards(tier)[prem ? 1 : 0];
  return { reward, res: grantReward(reward) };
}
function buyPremium() {
  const p = syncPass();
  if (p.premium || !pay(PASS_PREMIUM)) return false;
  p.premium = true;
  save();
  return true;
}

// ----- Missions du jour -----
function syncQuests() {
  const d = dayKey();
  if (!state.quests || state.quests.day !== d) {
    // tirage « fixe » pour la journée : tout le monde a les mêmes missions
    const rnd = seeded(d * 31 + 67);
    const pool = QUESTS.filter(q => !q.december || isDecember()), list = [];
    while (list.length < QUEST_DAILY && pool.length) list.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0].id);
    state.quests = { day: d, list, prog: {}, claimed: [] };
  }
  return state.quests;
}
/** Les missions d'aujourd'hui : [{ q, prog, done, claimed }] */
const questList = () => {
  const Q = syncQuests();
  return Q.list.map(id => QUESTS.find(q => q.id === id)).filter(Boolean)
    .map(q => ({ q, prog: Math.min(q.n, Q.prog[q.id] || 0), done: (Q.prog[q.id] || 0) >= q.n, claimed: Q.claimed.includes(q.id) }));
};
/** Quelque chose s'est passé dans le jeu (ev = 'open', 'sell', 'boss'...) : on avance les missions concernées */
function questEvent(ev, n = 1) {
  const Q = syncQuests();
  for (const id of Q.list) {
    const q = QUESTS.find(k => k.id === id);
    if (!q || q.ev !== ev) continue;
    const was = Q.prog[id] || 0;
    Q.prog[id] = was + n;
    if (was < q.n && was + n >= q.n) say('Mission terminée : ' + q.txt + ' !', '#9BE36A');
  }
}
const questsReady = () => questList().filter(x => x.done && !x.claimed).length;
function claimQuest(id) {
  const x = questList().find(k => k.q.id === id);
  if (!x || !x.done || x.claimed) return 0;
  syncQuests().claimed.push(id);
  giveXp(x.q.xp);
  save();
  return x.q.xp;
}

// ----- Calendrier de l'avent -----
function syncAdvent() {
  const y = new Date().getFullYear();
  if (!state.advent || state.advent.year !== y) state.advent = { year: y, opened: [], streak: 0, lastDay: 0 };
  return state.advent;
}
/** Le jour du calendrier (1 à 24), 25+ après Noël, 0 hors décembre */
const adventToday = () => { const d = new Date(); return d.getMonth() === 11 ? d.getDate() : 0; };
const adventOpened = day => syncAdvent().opened.includes(day);
/** État d'une case : 'open' (déjà ouverte), 'today', 'late' (ratée, à rattraper), 'locked' (pas encore) */
function adventStatus(day) {
  if (adventOpened(day)) return 'open';
  const today = adventToday();
  if (!today || day > today) return 'locked';
  return day === today ? 'today' : 'late';
}
const adventReady = () => { const d = adventToday(); return d >= 1 && d <= ADVENT.length && !adventOpened(d); };
/** Ouvre une case. Renvoie { reward, res, streakBonus } ou { err } */
function openAdvent(day) {
  const st = adventStatus(day), A = syncAdvent();
  if (st === 'open' || st === 'locked') return { err: st };
  if (st === 'late' && !pay(ADVENT_CATCHUP)) return { err: 'coins' };
  A.opened.push(day);
  let streakBonus = 0;
  if (st === 'today') { // série : case du jour ouverte le jour même, jours d'affilée
    A.streak = A.lastDay === day - 1 ? A.streak + 1 : 1;
    A.lastDay = day;
    streakBonus = ADVENT_STREAK[A.streak] || 0;
    if (streakBonus) state.coins += streakBonus;
  }
  questEvent('advent');
  giveXp(ADVENT_XP);
  const reward = ADVENT[day - 1];
  return { reward, res: grantReward(reward), streakBonus };
}

// ----- Gadgets qui marchent avec le temps -----
/** MemeCoins prêts à récolter dans l'imprimante */
function printerStock() {
  if (!hasGadget('printer')) return 0;
  const now = Date.now();
  if (!state.printer || state.printer > now) state.printer = now;
  return Math.floor(Math.min(PRINTER_CAP, (now - state.printer) / 3600000) * PRINTER_RATE);
}
function collectPrinter() {
  const n = printerStock();
  if (n < 1) return 0;
  state.coins += n;
  state.printer = Date.now();
  save();
  return n;
}
/** Temps avant le prochain Booster Doré de la presse (0 = prêt) */
const pressLeft = () => hasGadget('press') ? Math.max(0, (state.press || 0) + PRESS_PERIOD - Date.now()) : 0;
function usePress() {
  if (!hasGadget('press') || pressLeft() > 0) return null;
  state.press = Date.now();
  return openSpecial('gold');
}
