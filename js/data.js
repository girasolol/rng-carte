'use strict';
// Les raretés, les cartes et les réglages du jeu.
// C'est ICI que tu ajoutes un mème ou que tu changes les prix.

const RAR = {
  COMMUN:     { label: 'Commun',     c: [184, 192, 204], rate: 50, min: 10, max: 30,  stars: 1, sell: 5 },
  RARE:       { label: 'Rare',       c: [61, 165, 255],  rate: 28, min: 31, max: 50,  stars: 2, sell: 15 },
  EPIQUE:     { label: 'Épique',     c: [180, 92, 255],  rate: 14, min: 51, max: 70,  stars: 3, sell: 40 },
  LEGENDAIRE: { label: 'Légendaire', c: [255, 199, 44],  rate: 6,  min: 71, max: 90,  stars: 4, sell: 120 },
  MYTHIQUE:   { label: 'Mythique',   c: [255, 59, 107],  rate: 2,  min: 91, max: 100, stars: 5, sell: 400 },
};
const ORDER = Object.keys(RAR);
const rank = r => ORDER.indexOf(r);

// whole = on montre toute l'image ; fx/fy = où on recadre (0 = gauche/haut, 1 = droite/bas)
const CARDS = [
  { id: 'pizza_avoine', name: 'Le Chef Prise de Masse', r: 'COMMUN', atk: 22, def: 14, whole: true, fx: .5, fy: .5,
    desc: "Un gars en t-shirt blanc filme sa cuisine, l'air super sérieux, pour sa recette de prise de masse : la pizza aux flocons d'avoine." },
  { id: 'mec_arc_en_ciel', name: 'Le Choqué Arc-en-ciel', r: 'RARE', atk: 44, def: 36, whole: false, fx: .5, fy: .45,
    desc: "Un mec à lunettes rondes, bouche grande ouverte et yeux écarquillés, devant un fond arc-en-ciel qui pète. Choqué par absolument tout." },
  { id: 'conference_presse', name: 'Le Mur des Micros', r: 'EPIQUE', atk: 62, def: 70, whole: false, fx: .5, fy: .5,
    desc: "Un homme imposant en costume sombre, encerclé par une forêt de micros de journalistes. Il fixe la caméra, calme, pas impressionné du tout." },
  { id: 'lucas_blaser', name: 'Lucas Blaser', r: 'LEGENDAIRE', atk: 84, def: 77, whole: false, fx: .5, fy: .45,
    desc: "Un portrait tout pixelisé façon caméra thermique : cheveux roses et orange, petit sourire en coin et gros pull bleu vif sur fond blanc." },
  { id: 'regard_noir', name: 'Le Regard Qui Tue', r: 'LEGENDAIRE', atk: 88, def: 79, whole: false, fx: .8, fy: .5,
    desc: "Gros plan sur un homme blond en costume, sourcils froncés et regard noir qui transperce l'objectif. Fond gris, ambiance glaciale." },
  { id: 'breddie_mercury', name: 'Breddie Mercury', r: 'MYTHIQUE', atk: 97, def: 94, whole: true, fx: .5, fy: .5,
    desc: "Une tranche de pain de mie avec un visage moustachu, et en dessous des jeux de mots de boulanger comme « is this the real loaf? »." },
];
for (const c of CARDS) {
  const R = RAR[c.r];
  if (c.atk < R.min || c.atk > R.max || c.def < R.min || c.def > R.max) console.warn('Stats hors plage :', c.name);
}

const PER_BOOSTER = 3;
const COOLDOWN = 10 * 60 * 1000;
const BOOSTER_PRICE = 100;
const SAVE_KEY = 'rngmeme.save.v1';
