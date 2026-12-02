'use strict';
// Les raretés, les cartes et les réglages du jeu.
// C'est ICI que tu ajoutes un mème ou que tu changes les prix.

// rate = chance dans un booster (%), shop = prix au market, shopRate = chance d'apparaître au market
const RAR = {
  COMMUN:     { label: 'Commun',     c: [184, 192, 204], rate: 58,  min: 10,  max: 30,  stars: 1, sell: 5,    shop: 50,   shopRate: 45 },
  RARE:       { label: 'Rare',       c: [61, 165, 255],  rate: 26,  min: 31,  max: 50,  stars: 2, sell: 15,   shop: 150,  shopRate: 30 },
  EPIQUE:     { label: 'Épique',     c: [180, 92, 255],  rate: 11,  min: 51,  max: 70,  stars: 3, sell: 40,   shop: 400,  shopRate: 16 },
  LEGENDAIRE: { label: 'Légendaire', c: [255, 199, 44],  rate: 4,   min: 71,  max: 90,  stars: 4, sell: 120,  shop: 1200, shopRate: 7 },
  MYTHIQUE:   { label: 'Mythique',   c: [255, 59, 107],  rate: 0.8, min: 91,  max: 100, stars: 5, sell: 400,  shop: 4000, shopRate: 2 },
  DIVIN:      { label: 'Divin',      c: [255, 236, 160], rate: 0,   min: 101, max: 150, stars: 6, sell: 2000, shop: 0,    shopRate: 0, hideRate: true },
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
  { id: 'regard_noir', name: 'Le Regard Qui Tue', r: 'LEGENDAIRE', atk: 88, def: 79, whole: false, fx: .8, fy: .5,
    desc: "Gros plan sur un homme blond en costume, sourcils froncés et regard noir qui transperce l'objectif. Fond gris, ambiance glaciale." },
  { id: 'breddie_mercury', name: 'Breddie Mercury', r: 'MYTHIQUE', atk: 97, def: 94, whole: true, fx: .5, fy: .5,
    desc: "Une tranche de pain de mie avec un visage moustachu, et en dessous des jeux de mots de boulanger comme « is this the real loaf? »." },
  { id: 'tk_78', name: 'TK 78', r: 'RARE', atk: 41, def: 38, whole: false, fx: .5, fy: .4,
    desc: "Un mec trempé qui sort la tête de l'eau, lunettes de piscine noires et vertes et pince-nez sur le nez. Fond tout noir, regard impossible à lire." },
  { id: 'asterion', name: 'Asterion', r: 'EPIQUE', atk: 58, def: 64, whole: false, fx: .5, fy: .4,
    desc: "Un barbu en sweat rouge, petit sourire en coin, devant des étagères remplies de jeux vidéo, de consoles et de peluches Sonic." },
  { id: 'raphael_glucksmann', name: 'Raphaël Glucksmann', r: 'LEGENDAIRE', atk: 79, def: 83, whole: true, fx: .5, fy: .5,
    desc: "Un homme en costume qui marche tout seul au milieu d'un immense champ moissonné, avec une éolienne au loin et un ciel bien gris." },
  { id: 'francis_lalanne', name: 'Francis Lalanne', r: 'MYTHIQUE', atk: 93, def: 96, whole: false, fx: .5, fy: .2,
    desc: "Cheveux longs noirs, barbe et veste militaire à galons argentés : il pose fièrement avec son recueil de poèmes « Le droit de résister »." },
  { id: 'unchained', name: 'Unchained', r: 'COMMUN', atk: 19, def: 24, whole: false, fx: .5, fy: .4,
    desc: "Un selfie dans une salle de bain : casquette vert fluo, t-shirt violet et un immense sourire plein de dents." },
  { id: 'neegy', name: 'Neegy', r: 'COMMUN', atk: 27, def: 11, whole: true, fx: .5, fy: .5,
    desc: "Une tête toute dorée au nez géant et aux dents de lapin flotte devant un parking sous la pluie, à côté d'un « Sybau » et d'un cœur brisé." },
  { id: 'jean_marie_le_pen', name: 'Jean-Marie Le Pen', r: 'RARE', atk: 39, def: 47, whole: false, fx: .5, fy: .35,
    desc: "Un vieux monsieur en costume-cravate et lunettes écaille, poing serré contre la poitrine, devant un jardin bien taillé." },
  { id: 'la_pulga', name: 'La Pulga', r: 'EPIQUE', atk: 69, def: 52, whole: false, fx: .5, fy: .3,
    desc: "Un hérisson bleu et blanc en images de synthèse qui fonce sur une piste en baskets, avec « LA PULGA » écrit en énorme en bas." },
  { id: 'renaud', name: 'Renaud', r: 'LEGENDAIRE', atk: 74, def: 86, whole: false, fx: .4, fy: .4,
    desc: "Mèche grise sur les yeux, lunettes d'aviateur baissées sur le nez et blouson à col en mouton avec un écusson Texas. Micro à la main." },
  { id: 'kaaris', name: 'Kaaris', r: 'MYTHIQUE', atk: 99, def: 92, whole: false, fx: .5, fy: .4,
    desc: "Torse nu dans le noir complet, lunettes de soleil, bras énormes et bracelets dorés à pointes. Il ne sourit pas. Du tout." },
  { id: 'misery', name: 'Misery', r: 'COMMUN', atk: 16, def: 27, whole: true, fx: .5, fy: .5,
    desc: "Quelqu'un au milieu d'une rue, en t-shirt et short imprimés de son propre visage. Et elle porte aussi un masque de ce visage. Trop de visages." },
  { id: 'la_fleche', name: 'La Fleche', r: 'COMMUN', atk: 28, def: 18, whole: false, fx: .5, fy: .3,
    desc: "En doudoune noire devant un énorme plateau de frites, le regard au loin. « La Fleche dégaine le shawa au snack »." },
  { id: 'pessi', name: 'Pessi', r: 'RARE', atk: 45, def: 33, whole: false, fx: .5, fy: .45,
    desc: "Un visage chauve tout déformé aux oreilles pointues et au sourire à trous, en maillot rayé. La version de Messi achetée sur un site louche." },
  { id: 'charlie_kirky', name: 'Charie Charlie Kirky', r: 'RARE', atk: 34, def: 48, whole: true, fx: .5, fy: .5,
    desc: "Une tête collée sur un corps en crop top blanc et short Nike Pro, mains dans le dos, au milieu d'un parking vide. Le montage est assumé." },
  { id: 'youtubeurs_minecraft', name: 'Les youtubeur minecraft après la popularité', r: 'EPIQUE', atk: 66, def: 55, whole: false, fx: .5, fy: .4,
    desc: "Photo d'identité judiciaire : un homme aux cheveux gris, mal rasé, le regard vide devant un mur beige. Ça a mal tourné." },
  { id: 'big_yahu', name: 'Big yahu', r: 'LEGENDAIRE', atk: 87, def: 72, whole: false, fx: .5, fy: .5,
    desc: "Un homme aux cheveux blancs en costume-cravate fixe l'objectif, sourcils froncés, avec en gros le texte « *TEL AVIV IMPRESSED* »." },
  { id: 'cisco_packet_tracer', name: 'Cisco Packet Tracer', r: 'COMMUN', atk: 12, def: 29, whole: true, fx: .5, fy: .5,
    desc: "Un routeur 2911, trois switchs 2960 et six PC, tous reliés par des petits triangles verts. Le réseau marche… pour l'instant." },
  { id: 'pih', name: 'PIH', r: 'COMMUN', atk: 25, def: 18, whole: true, fx: .5, fy: .5,
    desc: "Un cochon en 3D tout rose, posé sur un fond noir à côté de trois lettres jaunes qui brillent : « PIH ». Personne ne sait ce que ça veut dire." },
  { id: 'john_pork', name: 'John Pork', r: 'RARE', atk: 46, def: 33, whole: false, fx: .5, fy: .15,
    desc: "Une tête de cochon sur un corps humain : casquette noire, doudoune sans manches orange et pantalon cargo. Il t'appelle. Ne décroche pas." },
  { id: 'larp', name: 'Larping Legends', r: 'RARE', atk: 49, def: 42, whole: false, fx: .5, fy: .4,
    desc: "Un guerrier encapuchonné aux yeux qui brillent, deux épées électriques violette et bleue dans les mains. Il est sûrement en train de larper." },
  { id: 'mr_beast', name: 'MrBeast', r: 'EPIQUE', atk: 57, def: 66, whole: false, fx: .5, fy: .4,
    desc: "Bras croisés, t-shirt noir à la panthère bleue, devant une foule en survêtements bleus. Le dernier à quitter le cercle gagne 1 million." },
  { id: 'etchebest', name: 'Etchebest', r: 'EPIQUE', atk: 67, def: 55, whole: true, fx: .5, fy: .5,
    desc: "Crâne rasé, torse nu et simple serviette blanche dans un escalier d'hôtel : « J'ai pas trouvé de peignoir, j'ai pas trouvé de claquette… »." },
  { id: 'linus_torvalds', name: 'Linus Torvalds', r: 'LEGENDAIRE', atk: 85, def: 76, whole: true, fx: .5, fy: .5,
    desc: "Le créateur de Linux, lunettes et costume, fait un magnifique doigt d'honneur à la caméra. Message pour nVIDIA, avec tout son amour." },
  { id: 'manuel_ferrara', name: 'Manuel Ferrara', r: 'MYTHIQUE', atk: 95, def: 91, whole: false, fx: .5, fy: .35,
    desc: "Selfie torse nu sur une plage paradisiaque, cheveux mouillés, barbe de trois jours et petit sourire en coin. Il sait très bien ce qu'il fait." },
  { id: 'exoscale', name: 'Exoscale', r: 'COMMUN', atk: 16, def: 27, whole: true, fx: .5, fy: .5,
    desc: "Un triangle rouge tout simple, avec trois bandes blanches en diagonale sur le côté gauche. C'est un logo. C'est tout. Mais il héberge tes serveurs." },
  { id: 'sylvain_durif', name: 'Sylvain Pierre Durif', r: 'EPIQUE', atk: 66, def: 59, whole: false, fx: .5, fy: .45,
    desc: "Gros plan sur un crâne chauve devant un mur blanc, quelques cheveux rebelles sur le dessus et un immense sourire plein de dents. Il te regarde droit dans l'âme." },
  { id: 'prosper_fitness', name: 'Prosper Fitness', r: 'LEGENDAIRE', atk: 89, def: 81, whole: false, fx: .5, fy: .25,
    desc: "Torse nu, barbe taillée au millimètre et abdos sculptés dans le marbre, il marche vers toi en jogging. Photo tellement lumineuse qu'elle brille toute seule." },
  { id: 'fivem', name: 'On a déjà ça sur FiveM', r: 'RARE', atk: 37, def: 45, whole: false, fx: .5, fy: .4,
    desc: "Un streamer barbu à lunettes, capuche noire et micro-casque, fixe la caméra l'air pas impressionné. Peu importe ce que tu lui montres : on a déjà ça sur FiveM." },
  { id: 'tung_sahur', name: 'Tung Tung Tung Sahur', r: 'MYTHIQUE', atk: 98, def: 93, whole: false, fx: .45, fy: .25,
    desc: "Un morceau de bois avec de grands yeux et un sourire flippant, une batte de baseball à la main, planté dans un village désert la nuit. Si tu entends « tung tung tung »… cours." },
  { id: 'son_goku', name: 'Son Goku', r: 'DIVIN', atk: 150, def: 140, whole: false, fx: .5, fy: .3, noSell: true,
    desc: "Le guerrier le plus puissant de l'univers… au volant d'un vieux tracteur orange tout rouillé, l'air tranquille. Même les dieux font les moissons." },
  { id: 'andys', name: "Andy'S", r: 'DIVIN', atk: 147, def: 133, whole: false, fx: .5, fy: .45, noSell: true,
    desc: "Un selfie en contre-plongée, chemise à carreaux et sourire jusqu'aux oreilles, sous un plafond industriel. Cet homme est très, très beau. Les dieux eux-mêmes en sont jaloux." },
  { id: 'pierre_paillasse', name: 'Pierre Paillasse', r: 'DIVIN', atk: 144, def: 149, whole: false, fx: .5, fy: .4, noSell: true,
    desc: "Portrait en noir et blanc : longs cheveux blonds, barbe, regard calme et petit sourire en coin. Il marche sûrement sur l'eau le week-end." },
];
// Les cartes divines ne tombent pas des boosters : on les débloque avec un code
// (bouton « CODES » de l'accueil). Invisibles tant qu'on ne les a pas.
// code (en minuscules : les majuscules ne comptent pas, « Tractor » = « tractor ») -> id de la carte
const CODES = { 'tractor': 'son_goku', 'neegy': 'andys', 'jésus': 'pierre_paillasse' };
// Code « Mc Pao » : MemeCoins infinis pendant 5 min, utilisable autant de fois qu'on veut
// (les espaces et majuscules ne comptent pas : « Mc Pao », « mcpao »… marchent)
const INFINITE_CODE = 'mcpao';
const INFINITE_TIME = 5 * 60 * 1000;
const isSecret = c => c.r === 'DIVIN';
for (const c of CARDS) {
  const R = RAR[c.r];
  if (c.atk < R.min || c.atk > R.max || c.def < R.min || c.def > R.max) console.warn('Stats hors plage :', c.name);
}

const PER_BOOSTER = 3;
const COOLDOWN = 10 * 60 * 1000;   // 1 booster gratuit de plus toutes les 10 min
const MAX_FREE = 5;                // ... jusqu'à 5 en stock (= 50 min)
const BOOSTER_PRICE = 100;
const SAVE_KEY = 'rngmeme.save.v1';

// Market : 3 cartes à acheter, nouvelles offres toutes les 12 heures
const MARKET_SIZE = 3;
const MARKET_PERIOD = 12 * 60 * 60 * 1000;
const MARKET_SELLERS = ['xX_Sigma_Xx', 'LeVendeurDuDimanche', 'Mamie_Cartes', 'Kevin_Pro_Trader', 'DarkSasuke67',
  'Jean-Mi_Brocante', 'GigaChad_Shop', 'TontonFlip', 'MemeLord2009', 'Le_Comptoir_Louche'];

// Gadgets : des améliorations qu'on achète UNE fois avec des MemeCoins (page GADGETS).
// Pour en ajouter un : une ligne ici + ce qu'il fait quand on clique sur UTILISER (js/screens/gadgets.js).
const GADGETS = [
  { id: 'autospin', name: 'Auto-Spin', price: 3000,
    desc: "Choisis une carte : les boosters s'ouvrent tout seuls tant que tu as des MemeCoins, jusqu'à ce qu'elle tombe." },
  { id: 'reroll', name: 'Fusil à Re-tirage', price: 7500, passive: true,
    desc: "3 cartouches à utiliser dans UN booster : tire sur une carte retournée, elle est re-tirée au hasard. Dès le 1er tir, recharge en 5 boosters." },
  { id: 'roulette', name: 'Roulette Russe', price: 5000, passive: true,
    desc: "À utiliser pendant un combat de boss, 1 fois par combat. 1 chance sur 2 : le boss perd un gros tiers de ses PV… ou toute ton équipe se prend une balle." },
].sort((a, b) => a.price - b.price); // affichés du moins cher au plus cher
const GADGET_SLOTS = 3;         // emplacements affichés sur la page (les vides = « bientôt »)
const AUTOSPIN_DELAY = 0.3;     // secondes entre 2 boosters en auto-spin
const AMMO_MAX = 3;             // Fusil à re-tirage : cartouches max...
const RELOAD_EVERY = 5;         // ... rechargées tous les 5 boosters ouverts
const ROULETTE_BOSS_DMG = .35;  // Roulette russe : BANG sur le boss = 35 % de ses PV max...
const ROULETTE_TEAM_DMG = .5;   // ... BANG sur l'équipe = chaque carte perd 50 % de ses PV max

// ----- Combat de boss (onglet BOSS) -----
// Un nouveau boss toutes les 2 h, le même pour tout le monde. Le battre = gagner sa carte (comme un raid).
const BOSS_PERIOD = 2 * 60 * 60 * 1000;
const BOSS_TRIES = 3;            // essais par boss
const BOSS_TEAM = 3;             // cartes max dans l'équipe
const BOSS_MAX_DIVINE = 1;       // cartes divines max dans l'équipe (boss Mythique)
const BOSS_MYTH_CHANCE = .25;    // chance que le boss soit Mythique (sinon Légendaire)
// Cartes autorisées : boss Légendaire = Légendaire et en dessous, boss Mythique = toutes
const BOSS_MAX_RARITY = { LEGENDAIRE: 'LEGENDAIRE', MYTHIQUE: 'DIVIN' };
// Puissance en combat selon la rareté (multiplie l'ATK et la DEF de la carte) :
// c'est ce qui fait qu'une carte rare vaut BEAUCOUP plus qu'une commune
const POWER = { COMMUN: 1, RARE: 1.5, EPIQUE: 2.2, LEGENDAIRE: 3.2, MYTHIQUE: 4.6, DIVIN: 3.5 }; // divine : stats déjà énormes, donc multiplicateur plus bas
const HP_MUL = 3;                // PV d'une carte = DEF x puissance x HP_MUL
// PV et dégâts des boss (± 15 % selon les stats de la carte du boss). Réglés en simulant des milliers de combats :
//   boss Légendaire : 3 légendaires ≈ 92 % de victoire, 2 légendaires + 1 épique ≈ 43 % (le minimum), 1 légendaire + 2 épiques ≈ 9 %
//   boss Mythique   : 3 mythiques ≈ 86 %, 2 mythiques + 1 légendaire ≈ 50 % (le minimum), 1 mythique + 2 légendaires ≈ 7 %
//                     1 divine + 1 mythique + 1 légendaire ≈ 77 %, 1 divine + 2 légendaires ≈ 28 %
const BOSS_STATS = {
  LEGENDAIRE: { hp: 1700, atk: 1090 },
  MYTHIQUE: { hp: 3500, atk: 1300 },
};
