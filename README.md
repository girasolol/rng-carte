# Sigma 67 RNG (version web)

Jeu de cartes-mèmes dans le navigateur : boosters de 3 cartes, 6 raretés, ATK / DEF, collection, MemeCoins et revente des doublons.
Fait en **HTML + CSS + JavaScript**, sans librairie. Même le son est fabriqué en direct par le navigateur (aucun fichier mp3).

## Organisation des fichiers

```
rng-meme-web/
├── index.html              La page : charge le CSS puis les scripts dans l'ordre
├── favicon.svg             L'icône de l'onglet
├── css/
│   └── style.css           Le canvas en plein écran
├── images/                 Une image par carte (nom = id de la carte)
└── js/
    ├── data.js             ⭐ Les cartes, les raretés, les prix  ← tu modifies surtout ici
    ├── state.js            Sauvegarde + tirage RNG + vente + combat de boss
    ├── progress.js         Sigma Pass, missions du jour, calendrier de l'avent, gadgets « qui marchent avec le temps »
    ├── draw.js             Outils de dessin (couleurs, textes, halos)
    ├── audio.js            🔊 Bruitages + musique, fabriqués avec la Web Audio API
    ├── canvas.js           Taille de l'écran (portrait / paysage), chargement des images
    ├── fx.js               Effets « de film » (secousses, ondes de choc, ralentis, flashs) + fond animé
    ├── cards.js            Dessin des cartes (reflets holo, lumière qui court sur le bord, auréole divine)
    ├── pack.js             Dessin du paquet de booster (et ses fissures de lumière)
    ├── ui.js               Particules, boutons 3D + icônes, compteur de pièces
    ├── game.js             Gère l'écran actuel, les transitions, les pièces qui volent, le bouton du son
    ├── screens/
    │   ├── home.js         Écran d'accueil
    │   ├── opening.js      Ouverture du booster
    │   ├── collection.js   Collection, zoom, vente et aperçu de toutes les cartes
    │   ├── market.js       Market : 3 cartes à acheter, nouvelles offres toutes les 12 h
    │   ├── gadgets.js      Gadgets : améliorations à acheter une fois (liste qui défile)
    │   ├── autospin.js     Gadget Auto-Spin : boosters automatiques jusqu'à la carte choisie
    │   ├── boss.js         Combat de boss (coups parfaits, parades, combo, ULTIME)
    │   ├── codereveal.js   Animation interactive unique pour chaque carte à code secret
    │   ├── advent.js       Calendrier de l'avent (24 cases)
    │   └── pass.js         Sigma Pass : 30 paliers gratuits / premium + missions
    └── main.js             Souris / doigt / clavier + boucle d'animation
```

⚠️ **L'ordre des `<script>` dans `index.html` compte** : un fichier peut utiliser ce qui est défini dans les fichiers chargés **avant** lui.

## Tester sur ton PC

- **Le plus simple :** double-clic sur `index.html`.
- **Le mieux :** ouvre le dossier dans VS Code, installe l'extension **Live Server**, puis clic droit sur `index.html` → *Open with Live Server*. La page se recharge toute seule à chaque sauvegarde.

## Son et effets

- Le son démarre au **premier clic** (les navigateurs bloquent le son avant). Bouton rond 🔊 à côté des MemeCoins, ou touche **S** :
  son + musique → musique coupée → tout coupé. Le choix est gardé dans le navigateur.
- **Bruitages** : la liste est dans `SOUNDS` (`js/audio.js`). On les joue avec `SFX.play('nom')`, par exemple `SFX.play('reveal', 3)`.
  Le volume de chacun se règle dans `GAIN`, les volumes généraux dans `SFX_VOL` et `MUSIC_VOL`.
- **Musique** : 3 morceaux dans `SONGS` : `calm` (menus), `boss` (combat) et `xmas` (Jingle Bells, dans le calendrier). Chaque mesure est découpée en 16 pas, et `step()` joue les notes d'un pas.
- **Effets** (`js/fx.js`) : `FX.shake(.5)` secoue l'écran, `FX.ring(x, y, couleur)` fait une onde de choc, `FX.flash(couleur)`,
  `FX.slowmo(.3, .6)` met le jeu au ralenti, `FX.hurt(.8)` rougit les bords, `BG.pulse(couleur)` et `BG.mood(couleur)` changent la lumière du fond.
- Plus une carte est rare, plus sa révélation est folle : Légendaire et plus = colonne de lumière + bannière, Mythique et Divin = ralenti en plus.

## Les nouveautés de Noël 🎄

- **Calendrier de l'avent** (bouton AVENT, touche **A**) : une case par jour du 1er au 24 décembre (MemeCoins, boosters, XP,
  cartouches, boosters spéciaux… et le **Booster de Noël** le 24). Une case ratée se rattrape pour `ADVENT_CATCHUP` MemeCoins.
  Ouvrir plusieurs jours d'affilée donne des bonus (`ADVENT_STREAK`). Les récompenses sont dans `ADVENT` (`data.js`).
- **Sigma Pass** (bouton PASS, touche **P**) : on gagne de l'XP en ouvrant des boosters (plus si la carte est rare), en combattant,
  au Market, en vendant… 30 paliers avec une récompense gratuite et une premium (Pass Premium : `PASS_PREMIUM` MemeCoins).
  Onglet **MISSIONS** : 3 missions par jour (`QUESTS`), elles changent à minuit.
- **Nouveaux gadgets (chers mais OP)** : Imprimante à MemeCoins (gagne des pièces même quand tu ne joues pas),
  Armure Sigma (−25 % de dégâts + 1 essai de boss), Trèfle à 67 Feuilles (cartes rares ×1,6), Presse Dorée
  (un Booster Doré gratuit toutes les 2 h) et la Couronne du Sigma (ventes ×2 et XP ×2).
- **Cartes à code secret** : chacune a sa propre animation où il faut participer (charger le ki en tapant, frotter le miroir,
  écarter les nuages…). On peut la revoir depuis la collection (bouton REVOIR L'ANIMATION).
- **Combats plus dynamiques** : un cercle se referme sur la cible, touche l'écran (ou ESPACE) au bon moment pour un
  **coup parfait** (dégâts en plus) ou une **parade** (tes cartes récupèrent des PV). Ça remplit la jauge **ULTIME** :
  toute l'équipe frappe en même temps. Le boss passe en **phase 2** sous 50 % de PV. Bouton x1 / x3 pour accélérer.
  Les réglages sont `QTE_*`, `ULT_*` dans `data.js`.

## Ajouter un mème

1. Mets l'image dans `images/`, par exemple `images/chat_triste.jpg`.
2. Dans `js/data.js`, ajoute une ligne dans `CARDS` avec `id: 'chat_triste'` (même nom que l'image, sans `.jpg`).
3. ATK et DEF doivent être dans la plage de la rareté (voir `RAR` en haut du fichier).

Réglages dans `js/data.js` : `PER_BOOSTER` (cartes par booster), `COOLDOWN` (délai entre 2 boosters gratuits), `MAX_FREE` (boosters gratuits max en stock), `BOOSTER_PRICE` (prix en MemeCoins), et `sell` dans `RAR` (prix de revente).

Codes : `CODES` (code -> carte divine, une seule fois par joueur) et `INFINITE_CODE` (MemeCoins infinis pendant `INFINITE_TIME`) dans `js/data.js`. On les tape avec le bouton **CODES** de l'accueil (les majuscules ne comptent pas).

Boss : `BOSS_PERIOD` (un nouveau boss toutes les 2 h), `BOSS_TRIES` (essais), `BOSS_MYTH_CHANCE`, `POWER` (puissance de chaque rareté en combat) et `BOSS_STATS` (PV / dégâts des boss) en bas de `js/data.js`. L'écran est dans `js/screens/boss.js`.

Gadgets : liste `GADGETS` (nom, prix, description), `GADGET_SLOTS` (emplacements affichés), `AUTOSPIN_DELAY` et `ROULETTE_BOSS_DMG` / `ROULETTE_TEAM_DMG` (dégâts de la Roulette russe) en bas de `js/data.js`.

Market : `shop` (prix) et `shopRate` (chance d'apparaître) dans `RAR`, et `MARKET_SIZE` / `MARKET_PERIOD` / `MARKET_SELLERS` en bas de `js/data.js`.

---

## Mettre en ligne avec GitHub + Vercel

### 1. Une seule fois : envoyer le projet sur GitHub

1. Installe **Git** : https://git-scm.com (garde les options par défaut).
2. Sur **github.com**, crée un repo **vide** (`New`), par exemple `rng-meme`. Ne coche pas « Add a README ».
3. Ouvre un terminal **dans le dossier du projet** et tape :

```bash
git init
git add .
git commit -m "Premier commit : Sigma 67 RNG"
git branch -M main
git remote add origin https://github.com/TON_PSEUDO/rng-meme.git
git push -u origin main
```

Au premier `push`, une fenêtre s'ouvre pour te connecter à GitHub.

### 2. Une seule fois : brancher Vercel

1. Sur **vercel.com**, connecte-toi avec GitHub.
2. **Add New… → Project** → choisis `rng-meme` → **Import**.
3. *Framework Preset* : **Other**. Ne touche à rien d'autre → **Deploy**.
4. Tu reçois ton lien, par exemple `rng-meme.vercel.app`.

### 3. À chaque modification

```bash
git add .
git commit -m "Ajout de la carte Chat Triste"
git push
```

Environ 30 secondes après le `push`, ton site est à jour. ✅

> **Commit ≠ push.**
> `commit` = tu enregistres une version **sur ton PC** (comme une photo de ton projet).
> `push` = tu **envoies** ces photos sur GitHub.
> Vercel surveille GitHub : il ne voit rien tant que tu n'as pas fait `push`.

## Sauvegarde des joueurs

La partie est gardée dans le navigateur (`localStorage`) : chaque joueur a sa propre collection, sur chaque appareil.
