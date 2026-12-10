'use strict';
// Le son du jeu : bruitages ET musique fabriqués en direct avec la Web Audio API (aucun fichier mp3 à charger).
//   SFX.play('flip')         joue un bruitage (la liste complète est dans SOUNDS, plus bas)
//   SFX.play('reveal', 3)    certains bruitages prennent un paramètre (ici : la rareté 0 à 5)
//   Music.mood('boss')       change de musique : 'calm' (menus) ou 'boss' (combat)
//   Sound.toggle()           son + musique -> musique coupée -> tout coupé -> son + musique...
// Les navigateurs bloquent le son tant que le joueur n'a pas cliqué : tout démarre au 1er clic (Sound.unlock).

const SOUND_KEY = 'rngmeme.sound.v1';
const SFX_VOL = .9, MUSIC_VOL = .42;
/** Numéro de note MIDI -> fréquence en Hz (60 = do du milieu, 69 = la 440 Hz) */
const nf = n => 440 * Math.pow(2, (n - 69) / 12);

const Sound = {
  ctx: null,
  mode: 0, // 0 = son + musique, 1 = musique coupée, 2 = tout coupé
  init() { try { this.mode = (+localStorage.getItem(SOUND_KEY) || 0) % 3; } catch (e) { /* rien */ } },
  /** Crée le moteur audio (appelé au premier clic / première touche) */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    let c;
    try { c = this.ctx = new AC(); } catch (e) { return; }
    // master -> compresseur (évite que ça sature quand plein de sons jouent en même temps) -> haut-parleurs
    this.master = c.createGain(); this.master.gain.value = 1.1;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = .003; comp.release.value = .25;
    this.master.connect(comp); comp.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.connect(this.master);
    this.music = c.createGain(); this.music.connect(this.master);
    // réverbération : l'écho d'une grande salle, fabriqué avec du bruit qui s'éteint doucement
    this.verb = c.createConvolver(); this.verb.buffer = this.impulse(2.4);
    const vg = c.createGain(); vg.gain.value = .32;
    this.verb.connect(vg); vg.connect(this.master);
    // 2 secondes de bruit blanc, réutilisées par tous les bruitages « souffle / choc / déchirure »
    const len = c.sampleRate * 2, nb = c.createBuffer(1, len, c.sampleRate), d = nb.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = nb;
    this.apply();
    Music.start();
    document.addEventListener('visibilitychange', () => { if (document.hidden) c.suspend(); else c.resume(); });
  },
  impulse(sec) {
    const c = this.ctx, len = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    return b;
  },
  /** Applique le réglage (son / musique coupés) */
  apply() {
    if (!this.ctx) return;
    const n = this.ctx.currentTime;
    this.sfx.gain.setTargetAtTime(this.mode < 2 ? SFX_VOL : 0, n, .03);
    this.music.gain.cancelScheduledValues(n);
    this.music.gain.setTargetAtTime(this.mode === 0 ? MUSIC_VOL : 0, n, .08);
  },
  toggle() {
    this.mode = (this.mode + 1) % 3;
    try { localStorage.setItem(SOUND_KEY, this.mode); } catch (e) { /* rien */ }
    this.apply();
    return this.mode;
  },
  /** Baisse la musique un moment (pour qu'on entende bien une grosse révélation) */
  duck(k, dur) {
    if (!this.ctx || this.mode !== 0) return;
    const g = this.music.gain, n = this.ctx.currentTime;
    g.cancelScheduledValues(n);
    g.setTargetAtTime(MUSIC_VOL * k, n, .06);
    g.setTargetAtTime(MUSIC_VOL, n + dur, .5);
  },
};
Sound.init();

/** Une « voix » : sert à programmer plusieurs notes / bruits qui partent du même instant t0 */
class Voice {
  constructor(out, t0) { this.out = out; this.t0 = t0; this.c = Sound.ctx; }
  /** Enveloppe de volume : monte en a secondes, tient hold secondes, puis s'éteint jusqu'à dur */
  env(p, t, a, hold, dur, vol) {
    p.setValueAtTime(.0001, t);
    p.exponentialRampToValueAtTime(Math.max(.0002, vol), t + a);
    if (hold) p.setValueAtTime(Math.max(.0002, vol), t + a + hold);
    p.exponentialRampToValueAtTime(.0001, t + Math.max(dur, a + hold + .01));
  }
  route(g, verb) {
    g.connect(this.out);
    if (verb) { const s = this.c.createGain(); s.gain.value = verb; g.connect(s); s.connect(Sound.verb); }
  }
  /**
   * Une note. type : sine, triangle, square, sawtooth. f -> to : fréquence de départ / d'arrivée (glissando).
   * lp -> lpTo : filtre qui adoucit le son. verb : quantité d'écho (0 à 1). det : désaccord en centièmes de demi-ton.
   */
  tone(at, { type = 'sine', f = 440, to = 0, dur = .2, vol = .2, a = .005, hold = 0, lp = 0, lpTo = 0, q = 1, verb = 0, det = 0, vib = 0 }) {
    const c = this.c, t = this.t0 + at, o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + dur);
    o.detune.value = det;
    let node = o;
    if (vib) { // vibrato : une 2e onde lente qui fait trembler la note
      const l = c.createOscillator(), lg = c.createGain();
      l.frequency.value = 5.2; lg.gain.value = vib; l.connect(lg); lg.connect(o.detune);
      l.start(t); l.stop(t + dur + .05);
    }
    if (lp) {
      const fl = c.createBiquadFilter();
      fl.type = 'lowpass'; fl.Q.value = q;
      fl.frequency.setValueAtTime(lp, t);
      if (lpTo) fl.frequency.exponentialRampToValueAtTime(lpTo, t + dur);
      o.connect(fl); node = fl;
    }
    node.connect(g);
    this.env(g.gain, t, a, hold, dur, vol);
    this.route(g, verb);
    o.start(t); o.stop(t + dur + .05);
  }
  /** Du bruit filtré (souffle, choc, déchirure, cymbale...). type : bandpass, lowpass, highpass */
  noise(at, { type = 'bandpass', f = 1000, to = 0, q = 1, dur = .2, vol = .2, a = .003, hold = 0, verb = 0 }) {
    const c = this.c, t = this.t0 + at, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = Sound.noiseBuf;
    fl.type = type; fl.Q.value = q;
    fl.frequency.setValueAtTime(f, t);
    if (to) fl.frequency.exponentialRampToValueAtTime(to, t + dur);
    s.connect(fl); fl.connect(g);
    this.env(g.gain, t, a, hold, dur, vol);
    this.route(g, verb);
    const off = Math.random() * 1.2;
    s.start(t, off); s.stop(t + dur + .05);
  }
  /** Plein de petits « ting » aigus au hasard (paillettes sonores) */
  shimmer(at, dur, n, vol = .03, base = 88) {
    for (let i = 0; i < n; i++) {
      this.tone(at + Math.random() * dur, { f: nf(base + Math.floor(Math.random() * 14)), dur: .25, vol: vol * (.5 + Math.random() * .5), verb: .6 });
    }
  }
  /** Coup de grosse caisse */
  kick(at, vol = .5, f = 150) { this.tone(at, { f, to: 38, dur: .32, vol, a: .002 }); }
  /** Explosion sourde (grave + souffle) */
  boom(at, vol = .6) {
    this.tone(at, { f: 130, to: 30, dur: .8, vol, a: .002 });
    this.noise(at, { type: 'lowpass', f: 900, to: 60, dur: .7, vol: vol * .6, verb: .3 });
  }
}

// ---------- Les bruitages ----------
// Chaque bruitage reçoit une voix v (et éventuellement un paramètre p). Les temps sont en secondes.
const ARP = [60, 64, 67, 72, 76, 79, 84, 88]; // do majeur, sur 3 octaves
const SOUNDS = {
  // Interface
  hover: v => v.tone(0, { f: 2100, dur: .045, vol: .025 }),
  click: v => { v.tone(0, { type: 'triangle', f: 640, to: 320, dur: .1, vol: .2 }); v.noise(0, { type: 'highpass', f: 3500, dur: .03, vol: .06 }); },
  back: v => v.tone(0, { type: 'triangle', f: 460, to: 230, dur: .12, vol: .18 }),
  error: v => { v.tone(0, { type: 'square', f: 155, dur: .08, vol: .06, lp: 1100 }); v.tone(.1, { type: 'square', f: 132, dur: .12, vol: .06, lp: 1100 }); },
  toast: v => { v.tone(0, { f: nf(86), dur: .22, vol: .05, verb: .3 }); v.tone(.06, { f: nf(93), dur: .3, vol: .045, verb: .3 }); },
  whoosh: v => v.noise(0, { f: 300, to: 2400, q: 1.3, dur: .36, a: .15, vol: .17 }),
  zoom: v => { v.noise(0, { f: 500, to: 3500, q: 1.6, dur: .3, a: .1, vol: .12 }); v.tone(.05, { f: nf(84), dur: .3, vol: .03, verb: .5 }); },
  toggle: v => { v.tone(0, { type: 'triangle', f: 900, dur: .05, vol: .12 }); v.tone(.05, { type: 'triangle', f: 1350, dur: .07, vol: .12 }); },
  // MemeCoins (i = numéro de la pièce : ça monte dans les aigus)
  coin: (v, i = 0) => {
    const f = nf(86 + Math.min(i, 16) * .5);
    v.tone(0, { f, dur: .11, vol: .055 }); v.tone(.03, { f: f * 1.5, dur: .2, vol: .05, verb: .25 });
  },
  cash: v => {
    v.noise(0, { type: 'highpass', f: 5000, dur: .12, vol: .1 });
    [84, 88, 91, 96].forEach((n, i) => v.tone(.04 + i * .045, { type: 'triangle', f: nf(n), dur: .5, vol: .07, verb: .4 }));
  },
  buy: v => {
    v.tone(0, { type: 'sine', f: nf(72), to: nf(84), dur: .18, vol: .1 });
    [79, 84, 88].forEach((n, i) => v.tone(.12 + i * .06, { type: 'triangle', f: nf(n), dur: .45, vol: .08, verb: .5 }));
    v.noise(.1, { type: 'highpass', f: 6000, dur: .2, vol: .06 });
  },
  stamp: v => { v.kick(0, .35, 110); v.noise(0, { type: 'lowpass', f: 1800, dur: .14, vol: .25 }); },
  unlock: v => {
    v.tone(0, { type: 'sawtooth', f: 110, to: 880, dur: .55, vol: .07, lp: 300, lpTo: 5000 });
    v.noise(0, { f: 400, to: 6000, q: 2, dur: .55, a: .4, vol: .1 });
    [72, 76, 79, 84].forEach(n => v.tone(.52, { type: 'triangle', f: nf(n), dur: 1.2, vol: .06, verb: .6 }));
    v.shimmer(.5, .7, 10);
  },
  appear: v => { [79, 84, 88, 91].forEach((n, i) => v.tone(i * .07, { f: nf(n), dur: .5, vol: .06, verb: .6 })); v.shimmer(.2, .5, 6); },
  tick: v => v.tone(0, { type: 'triangle', f: 1500, dur: .03, vol: .04 }),
  // Booster
  charge: (v, dur = 1.9) => { // le paquet tremble de plus en plus
    v.tone(0, { type: 'sawtooth', f: 55, to: 220, dur, a: dur * .9, vol: .07, lp: 200, lpTo: 2600, q: 4 });
    v.tone(0, { type: 'sawtooth', f: 55.6, to: 223, dur, a: dur * .9, vol: .05, lp: 200, lpTo: 2600 });
    v.noise(0, { type: 'lowpass', f: 150, to: 900, dur, a: dur * .85, vol: .16 });
    v.noise(0, { f: 2000, to: 8000, q: 3, dur, a: dur * .95, vol: .05 });
  },
  rip: v => {
    for (let i = 0; i < 7; i++) v.noise(i * .022, { f: 1500 + Math.random() * 3000, q: 2, dur: .04, vol: .22 });
    v.noise(0, { type: 'highpass', f: 900, to: 5000, dur: .28, vol: .18 });
  },
  boom: v => v.boom(0, .55),
  deal: v => v.noise(0, { f: 1200, to: 5200, q: 1, dur: .16, a: .04, vol: .11 }),
  land: v => v.noise(0, { type: 'lowpass', f: 700, dur: .08, vol: .1 }),
  flip: v => { v.noise(0, { f: 2600, q: 1.5, dur: .05, vol: .18 }); v.tone(0, { type: 'triangle', f: 700, to: 1400, dur: .08, vol: .08 }); },
  tease: v => v.tone(0, { type: 'sine', f: nf(60), to: nf(72), dur: .5, a: .3, vol: .04, verb: .5 }),
  // Révélation d'une carte : plus c'est rare, plus c'est grandiose (k = 0 commun ... 5 divin)
  reveal: (v, k = 0) => {
    if (k === 0) { v.tone(0, { type: 'triangle', f: nf(72), dur: .3, vol: .1, verb: .2 }); return; }
    if (k === 1) { [72, 79].forEach((n, i) => v.tone(i * .08, { type: 'triangle', f: nf(n), dur: .4, vol: .11, verb: .35 })); return; }
    const n = [0, 0, 4, 6, 8, 8][k];
    for (let i = 0; i < n; i++) v.tone(i * (k >= 4 ? .055 : .065), { type: 'triangle', f: nf(ARP[i] + (k === 4 ? 1 : 0)), dur: .5, vol: .085, verb: .45 });
    if (k === 2) { v.shimmer(.2, .4, 5); return; }
    // accord tenu (cordes synthé) + grosse explosion
    const root = k === 4 ? 61 : 60, chord = [root - 12, root, root + 4, root + 7, root + 12, root + 16];
    chord.forEach(m => {
      v.tone(.3, { type: 'sawtooth', f: nf(m), dur: k >= 4 ? 2.4 : 1.6, a: .08, hold: .4, vol: .03, lp: 1400, verb: .5, det: -8 });
      v.tone(.3, { type: 'sawtooth', f: nf(m), dur: k >= 4 ? 2.4 : 1.6, a: .08, hold: .4, vol: .03, lp: 1400, verb: .5, det: 8 });
    });
    v.boom(.28, k >= 4 ? .7 : .5);
    v.noise(.0, { type: 'highpass', f: 2000, to: 9000, dur: .35, a: .3, vol: .07 }); // aspiration avant l'explosion
    v.shimmer(.35, 1.2, k >= 4 ? 22 : 12);
    if (k === 5) { // divin : une chorale céleste
      [72, 76, 79, 84, 88].forEach(m => v.tone(.3, { f: nf(m), dur: 3.2, a: .5, hold: 1, vol: .045, verb: .8, vib: 12 }));
      [96, 100, 103, 108].forEach((m, i) => v.tone(.6 + i * .12, { f: nf(m), dur: 1.4, vol: .04, verb: .8 }));
    }
  },
  sparkle: v => v.shimmer(0, .25, 3, .025),
  // Fusil, boss, roulette
  shot: v => {
    v.noise(0, { type: 'lowpass', f: 7000, to: 300, dur: .4, vol: .7, a: .001, verb: .4 });
    v.kick(0, .6, 180);
    v.tone(.28, { type: 'square', f: 2600, dur: .02, vol: .06 }); v.tone(.36, { type: 'square', f: 1900, dur: .03, vol: .06 }); // on réarme
  },
  hit: v => { v.noise(0, { f: 1300, q: 1.2, dur: .09, vol: .28 }); v.tone(0, { type: 'square', f: 240, to: 90, dur: .12, vol: .08, lp: 1800 }); },
  crit: v => {
    v.noise(0, { f: 2400, q: .8, dur: .14, vol: .35 });
    v.tone(0, { type: 'sawtooth', f: 1200, to: 180, dur: .28, vol: .1, lp: 4000 });
    v.boom(0, .45);
    v.tone(.05, { f: nf(96), dur: .4, vol: .05, verb: .6 });
  },
  smash: v => { v.boom(0, .55); v.noise(0, { f: 600, q: .7, dur: .25, vol: .3 }); },
  aoe: v => {
    v.noise(0, { type: 'lowpass', f: 3500, to: 90, dur: .9, vol: .45, verb: .3 });
    v.tone(0, { type: 'sawtooth', f: 120, to: 35, dur: .9, vol: .12, lp: 900 });
    v.kick(0, .6);
  },
  ko: v => { v.tone(0, { type: 'triangle', f: nf(64), to: nf(45), dur: .55, vol: .13 }); v.noise(0, { type: 'lowpass', f: 500, dur: .3, vol: .12 }); },
  roar: v => {
    for (const d of [-14, 0, 11]) v.tone(0, { type: 'sawtooth', f: 82, to: 58, dur: 1.2, a: .15, hold: .4, vol: .07, lp: 700, det: d, vib: 40 });
    v.noise(0, { type: 'lowpass', f: 600, to: 200, dur: 1.2, a: .2, vol: .25 });
  },
  spin: (v, dur = 1.9) => { // le barillet tourne puis ralentit
    let t = 0, gap = .035;
    while (t < dur) {
      v.noise(t, { type: 'highpass', f: 4500, dur: .018, vol: .16 });
      v.tone(t, { type: 'square', f: 1700, dur: .012, vol: .03 });
      t += gap; gap *= 1.09;
    }
  },
  bang: v => {
    v.noise(0, { type: 'lowpass', f: 8000, to: 250, dur: .55, vol: .9, a: .001, verb: .5 });
    v.boom(0, .8);
  },
  fight: v => { v.boom(0, .5); [62, 65, 69, 74].forEach((n, i) => v.tone(.05 + i * .06, { type: 'sawtooth', f: nf(n), dur: .4, vol: .05, lp: 2500, verb: .4 })); },
  victory: v => {
    const lead = [[72, 0], [76, .13], [79, .26], [84, .39], [79, .62], [84, .75]];
    lead.forEach(([n, at]) => { v.tone(at, { type: 'square', f: nf(n), dur: .22, vol: .045, lp: 3500, verb: .3 }); v.tone(at, { type: 'triangle', f: nf(n + 12), dur: .25, vol: .04 }); });
    [48, 60, 64, 67, 72, 76].forEach(m => v.tone(.75, { type: 'sawtooth', f: nf(m), dur: 2.2, a: .05, hold: .6, vol: .035, lp: 2200, verb: .5, det: 6 }));
    v.kick(0, .5); v.kick(.39, .5); v.boom(.75, .5);
    v.shimmer(.8, 1.4, 18);
  },
  // Combat dynamique : coups au bon moment, parade, combo, ULTIME
  perfect: v => { v.tone(0, { type: 'triangle', f: nf(88), dur: .25, vol: .1, verb: .4 }); v.tone(.05, { type: 'triangle', f: nf(95), dur: .4, vol: .09, verb: .5 }); v.shimmer(.05, .3, 5, .03); },
  good: v => v.tone(0, { type: 'triangle', f: nf(84), dur: .22, vol: .09, verb: .3 }),
  miss: v => v.tone(0, { type: 'triangle', f: 180, to: 110, dur: .16, vol: .1 }),
  parry: v => {
    v.tone(0, { type: 'square', f: 1250, dur: .25, vol: .05, lp: 5000, verb: .5 }); v.tone(0, { type: 'square', f: 1710, dur: .3, vol: .04, lp: 5000, verb: .5 });
    v.noise(0, { type: 'highpass', f: 3000, dur: .12, vol: .2 });
  },
  combo: (v, i = 1) => v.tone(0, { type: 'square', f: nf(72 + Math.min(i, 12) * 2), dur: .12, vol: .035, lp: 3000, verb: .3 }),
  ultCharge: v => {
    v.tone(0, { type: 'sawtooth', f: 70, to: 900, dur: 1.4, a: 1.2, vol: .08, lp: 400, lpTo: 6000, q: 5 });
    v.noise(0, { f: 300, to: 7000, q: 2, dur: 1.4, a: 1.3, vol: .14 });
    v.shimmer(.6, .8, 14, .03);
  },
  phase: v => { SOUNDS.roar(v); v.boom(.1, .5); },
  // Animations des cartes à code
  kiTap: (v, p = 0) => {
    v.tone(0, { type: 'sawtooth', f: 90 + p * 500, to: 140 + p * 700, dur: .12, vol: .06, lp: 900 + p * 3000 });
    v.noise(0, { f: 400 + p * 2500, q: 1.5, dur: .08, vol: .08 });
  },
  kiBlast: v => {
    v.noise(0, { f: 200, to: 9000, q: 1, dur: .5, a: .45, vol: .2 });
    v.boom(.5, .9);
    v.tone(.5, { type: 'sawtooth', f: 60, to: 30, dur: 1.6, vol: .12, lp: 1500 });
    v.noise(.5, { type: 'lowpass', f: 6000, to: 200, dur: 1.8, vol: .35, verb: .5 });
    v.shimmer(.6, 1.2, 20, .04);
  },
  engine: (v, dur = 2) => {
    v.tone(0, { type: 'sawtooth', f: 48, to: 70, dur, a: .2, hold: dur * .6, vol: .1, lp: 400, vib: 60 });
    v.tone(0, { type: 'square', f: 24, to: 35, dur, a: .2, hold: dur * .6, vol: .06, lp: 250 });
    for (let t = 0; t < dur; t += .09) v.noise(t, { type: 'lowpass', f: 300, dur: .06, vol: .07 });
  },
  honk: v => { v.tone(0, { type: 'square', f: 392, dur: .16, vol: .06, lp: 1600 }); v.tone(.2, { type: 'square', f: 330, dur: .22, vol: .06, lp: 1600 }); },
  rub: v => v.noise(0, { f: 2400 + Math.random() * 1800, q: 7, dur: .07, vol: .07 }),
  heart: v => v.tone(0, { f: nf(84 + Math.floor(Math.random() * 5)), to: nf(91), dur: .14, vol: .04, verb: .4 }),
  shatter: v => {
    for (let i = 0; i < 14; i++) {
      v.noise(i * .025 + Math.random() * .02, { type: 'highpass', f: 3000 + Math.random() * 5000, dur: .08, vol: .14 });
      v.tone(i * .03, { f: 2500 + Math.random() * 3500, dur: .3, vol: .015, verb: .5 });
    }
    v.boom(0, .4);
  },
  choir: (v, p = 1) => { // « Aaaah » céleste
    for (const m of [60, 64, 67, 72, 76]) {
      v.tone(0, { type: 'sawtooth', f: nf(m), dur: 2.6, a: .6, hold: .8, vol: .022 * p, lp: 1100, verb: .8, vib: 14, det: -6 });
      v.tone(0, { type: 'sawtooth', f: nf(m), dur: 2.6, a: .6, hold: .8, vol: .022 * p, lp: 1100, verb: .8, vib: 14, det: 6 });
    }
  },
  plop: v => { v.tone(0, { f: 1100, to: 320, dur: .13, vol: .07 }); v.noise(0, { type: 'lowpass', f: 800, dur: .06, vol: .05 }); },
  thunder: v => { v.noise(0, { type: 'lowpass', f: 500, to: 70, dur: 2, a: .05, vol: .45, verb: .6 }); v.tone(0, { f: 60, to: 30, dur: 1.2, vol: .2 }); },
  wings: v => { for (let i = 0; i < 5; i++) v.noise(i * .07, { f: 900, q: 1, dur: .05, vol: .08 }); },
  // Calendrier, pass, gadgets
  door: v => {
    v.noise(0, { f: 500, to: 1300, q: 9, dur: .4, a: .1, vol: .1 });
    v.tone(0, { type: 'triangle', f: 160, to: 90, dur: .1, vol: .1 });
    SOUNDS.jingle(v);
  },
  jingle: v => { // grelots
    for (let i = 0; i < 9; i++) {
      v.noise(.05 + i * .045, { type: 'highpass', f: 6500, dur: .06, vol: .05 });
      v.tone(.05 + i * .045, { f: nf(96 + Math.floor(Math.random() * 7)), dur: .14, vol: .018, verb: .3 });
    }
  },
  gift: v => { [72, 76, 79, 84, 88].forEach((n, i) => v.tone(i * .06, { type: 'triangle', f: nf(n), dur: .5, vol: .07, verb: .5 })); v.shimmer(.2, .6, 10, .03); },
  levelup: v => {
    [67, 72, 76, 79, 84].forEach((n, i) => v.tone(i * .07, { type: 'square', f: nf(n), dur: .2, vol: .035, lp: 3500, verb: .4 }));
    v.tone(.35, { type: 'triangle', f: nf(88), dur: .8, vol: .07, verb: .6 });
    v.shimmer(.35, .7, 12, .03);
  },
  claim: v => { SOUNDS.cash(v); v.tone(.15, { type: 'triangle', f: nf(91), dur: .5, vol: .06, verb: .5 }); },
  printer: v => {
    for (let i = 0; i < 6; i++) v.noise(i * .06, { type: 'bandpass', f: 1800, q: 4, dur: .03, vol: .1 });
    v.tone(.36, { type: 'triangle', f: nf(84), dur: .2, vol: .05 });
  },
  defeat: v => {
    [[67, 0], [66, .3], [65, .6], [64, .95]].forEach(([n, at], i) => v.tone(at, { type: 'triangle', f: nf(n), to: i === 3 ? nf(n - 2) : 0, dur: i === 3 ? 1.2 : .32, vol: .1, verb: .4, vib: i === 3 ? 25 : 0 }));
    v.tone(0, { type: 'sawtooth', f: nf(43), dur: 2, a: .2, vol: .04, lp: 500 });
  },
};
// Volume de chaque bruitage (1 = normal) : pour équilibrer les petits sons d'interface avec la musique
const GAIN = { click: 2.2, back: 2, hover: 1.6, coin: 2.2, cash: 1.7, toast: 1.6, tick: 1.8, toggle: 1.8, error: 1.8, charge: 1.9,
  flip: 1.6, deal: 1.6, land: 1.6, buy: 1.5, stamp: 1.4, boom: 1.6, hit: 1.4, ko: 1.5, aoe: 1.4, sparkle: 1.5, appear: 1.5,
  perfect: 1.6, good: 1.6, miss: 1.6, combo: 1.6, rub: 1.5, heart: 1.6, plop: 1.6, door: 1.5, jingle: 1.5, gift: 1.4, printer: 1.6 };
// Délai minimum entre 2 fois le même bruitage (évite le « mitraillage »)
const SPAM = { hover: .05, coin: .028, tick: .06, sparkle: .08, land: .04, toast: .1, error: .12, rub: .07, heart: .06, kiTap: .03, plop: .08 };

const SFX = {
  last: {},
  /** Joue un bruitage. Renvoie { stop() } pour pouvoir le couper (ex : on saute l'animation) */
  play(name, p) {
    const S = Sound;
    if (!S.ctx || S.mode === 2 || S.ctx.state !== 'running' || !SOUNDS[name]) return null;
    const now = S.ctx.currentTime;
    if (now - (this.last[name] || -9) < (SPAM[name] || .02)) return null;
    this.last[name] = now;
    const bus = S.ctx.createGain();
    bus.gain.value = (GAIN[name] || 1) * (name === 'reveal' && p < 2 ? 2.4 : 1);
    bus.connect(S.sfx);
    try { SOUNDS[name](new Voice(bus, now + .005), p); } catch (e) { /* un son raté ne doit jamais casser le jeu */ }
    return {
      stop() {
        const n = S.ctx.currentTime;
        bus.gain.setTargetAtTime(0, n, .03);
        setTimeout(() => bus.disconnect(), 400);
      },
    };
  },
};

// ---------- La musique ----------
// Un petit séquenceur : chaque morceau découpe une mesure en 16 pas, et step() programme les notes d'un pas.
const SONGS = {
  // Menus : ambiance lo-fi posée, en la mineur (Am7 - Fmaj7 - Cmaj7 - G6)
  calm: {
    bpm: 84,
    chords: [
      { bass: 45, notes: [57, 60, 64, 67] },
      { bass: 41, notes: [53, 57, 60, 64] },
      { bass: 48, notes: [55, 59, 60, 64] },
      { bass: 43, notes: [55, 59, 62, 64] },
    ],
    arp: [0, -1, 2, -1, 1, -1, 3, -1, 2, -1, 0, 3, -1, 1, -1, 2],
    step(v, i) {
      const bar = Math.floor(i / 16) % 4, s = i % 16, ch = this.chords[bar], beat = 60 / this.bpm;
      if (s === 0) {
        for (const n of ch.notes) {
          v.tone(0, { type: 'triangle', f: nf(n), dur: beat * 4.1, a: .5, hold: beat * 2, vol: .018, lp: 1200, verb: .5, det: -7 });
          v.tone(0, { type: 'triangle', f: nf(n), dur: beat * 4.1, a: .5, hold: beat * 2, vol: .018, lp: 1200, verb: .5, det: 7 });
        }
      }
      if (s === 0 || s === 10) v.tone(0, { type: 'triangle', f: nf(ch.bass), dur: beat * 1.4, vol: .12, lp: 500 });
      if (s === 14) v.tone(0, { type: 'triangle', f: nf(ch.bass + 7), dur: beat * .5, vol: .07, lp: 500 });
      if (s === 0 || s === 7 || s === 10) v.kick(0, s === 0 ? .2 : .14, 120);
      if (s === 4 || s === 12) v.noise(0, { f: 1800, q: .8, dur: .14, vol: .045, verb: .2 });
      if (s % 2 === 0) v.noise(0, { type: 'highpass', f: 7500, dur: s % 4 === 2 ? .06 : .025, vol: .016 });
      const a = this.arp[s];
      if (a >= 0) v.tone(0, { type: 'triangle', f: nf(ch.notes[a] + 12), dur: .4, vol: .03, lp: 2800, verb: .55 });
      if (s === 0 && bar === 3) v.shimmer(beat * 3, beat, 2, .012, 84);
    },
  },
  // Combat de boss : ça cogne, en ré mineur (Dm - Bb - C - A)
  boss: {
    bpm: 132,
    chords: [
      { bass: 38, notes: [62, 65, 69] },
      { bass: 34, notes: [58, 62, 65] },
      { bass: 36, notes: [60, 64, 67] },
      { bass: 33, notes: [61, 64, 69] },
    ],
    step(v, i) {
      const bar = Math.floor(i / 16) % 4, s = i % 16, ch = this.chords[bar];
      if (s % 4 === 0) v.kick(0, .32);
      if (s === 4 || s === 12) { v.noise(0, { f: 1600, q: .7, dur: .16, vol: .1, verb: .2 }); v.tone(0, { type: 'triangle', f: 210, to: 120, dur: .08, vol: .05 }); }
      v.noise(0, { type: 'highpass', f: 8500, dur: .025, vol: s % 2 ? .01 : .018 });
      if (s % 2 === 0) v.tone(0, { type: 'sawtooth', f: nf(ch.bass + (s % 8 === 6 ? 12 : 0)), dur: .14, vol: .07, lp: 700, q: 3 });
      if (s === 0 || s === 3 || s === 6) for (const n of ch.notes) v.tone(0, { type: 'sawtooth', f: nf(n), dur: .18, vol: .022, lp: 1900, verb: .3 });
      v.tone(0, { type: 'square', f: nf(ch.notes[s % 3] + 12), dur: .07, vol: .012, lp: 2600, verb: .2 });
    },
  },
};

// Musique de Noël (calendrier de l'avent) : « Jingle Bells » (1857, libre de droits), version grelots
const JINGLE = (() => {
  // [note, durée en pas de 1/16] ; 4 pas = une noire
  const E = 76, G = 79, C = 72, D = 74, F = 77, q = 4, h = 8, w = 16;
  const a = [[E, q], [E, q], [E, h], [E, q], [E, q], [E, h], [E, q], [G, q], [C, 6], [D, 2], [E, w]];
  const b1 = [[F, q], [F, q], [F, 6], [F, 2], [F, q], [E, q], [E, q], [E, 2], [E, 2], [E, q], [D, q], [D, q], [E, q], [D, h], [G, h]];
  const b2 = [[F, q], [F, q], [F, q], [F, q], [F, q], [E, q], [E, q], [E, 2], [E, 2], [G, q], [G, q], [F, q], [D, q], [C, w]];
  const notes = {};
  let i = 0;
  for (const [n, d] of [...a, ...b1, ...a, ...b2]) { notes[i] = [n, d]; i += d; }
  return notes;
})();
SONGS.xmas = {
  bpm: 150,
  chords: [48, 48, 48, 48, 53, 48, 50, 43, 48, 48, 48, 48, 53, 48, 43, 48], // basse de chaque mesure
  step(v, i) {
    const s = i % 256, bar = Math.floor(s / 16), b = s % 16, root = this.chords[bar], st = 60 / this.bpm / 4;
    const m = JINGLE[s];
    if (m) {
      v.tone(0, { type: 'square', f: nf(m[0]), dur: m[1] * st * .9, vol: .03, lp: 2800, verb: .35 });
      v.tone(0, { f: nf(m[0] + 12), dur: m[1] * st, vol: .02, verb: .4 });
    }
    if (b % 4 === 0) v.tone(0, { type: 'triangle', f: nf(b % 8 === 0 ? root : root + 7), dur: st * 3, vol: .1, lp: 600 }); // « oom-pah »
    if (b % 8 === 4) for (const n of [4, 7, 12]) v.tone(0, { type: 'triangle', f: nf(root + 12 + n), dur: st * 2, vol: .016, verb: .3 });
    if (b % 2 === 0) v.noise(0, { type: 'highpass', f: 7000, dur: .05, vol: b % 4 === 2 ? .03 : .018 }); // grelots
    if (b === 0 || b === 8) v.kick(0, .16, 110);
  },
};
// Silence (pendant les animations des cartes à code : les bruitages prennent toute la place)
SONGS.hush = { bpm: 240, step() {} };

const Music = {
  cur: 'calm', want: 'calm', step: 0, time: 0, timer: null,
  start() {
    if (this.timer || !Sound.ctx) return;
    this.time = Sound.ctx.currentTime + .15;
    this.timer = setInterval(() => this.tick(), 25);
  },
  /** Change de musique (au début de la mesure suivante) */
  mood(m) { if (SONGS[m]) this.want = m; },
  tick() {
    const c = Sound.ctx;
    if (!c || c.state !== 'running') return;
    if (this.time < c.currentTime - .2) this.time = c.currentTime + .05; // on a pris du retard (onglet en pause) : on repart
    while (this.time < c.currentTime + .15) {
      const song = SONGS[this.cur];
      if (Sound.mode === 0) { try { song.step(new Voice(Sound.music, this.time), this.step); } catch (e) { /* rien */ } }
      this.time += 60 / song.bpm / 4;
      this.step++;
      if (this.step % 16 === 0 && this.want !== this.cur) { this.cur = this.want; this.step = 0; }
    }
  },
};
