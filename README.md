# Sigma 67 RNG (version web)

Jeu de cartes-mèmes dans le navigateur : boosters de 3 cartes, 6 raretés, ATK / DEF, collection, MemeCoins et revente des doublons.
Fait en **HTML + CSS + JavaScript**, sans librairie.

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
    ├── state.js            Sauvegarde + tirage RNG + vente
    ├── draw.js             Outils de dessin (couleurs, textes, halos)
    ├── canvas.js           Taille de l'écran (portrait / paysage), chargement des images
    ├── cards.js            Dessin des cartes
    ├── pack.js             Dessin du paquet de booster
    ├── ui.js               Particules, fond animé, boutons, compteur de pièces
    ├── game.js             Gère l'écran actuel, les fondus, les pièces qui volent
    ├── screens/
    │   ├── home.js         Écran d'accueil
    │   ├── opening.js      Ouverture du booster
    │   ├── collection.js   Collection, zoom, vente et aperçu de toutes les cartes
    │   ├── market.js       Market : 3 cartes à acheter, nouvelles offres toutes les 12 h
    │   ├── gadgets.js      Gadgets : améliorations à acheter une fois (bouton UTILISER)
    │   └── autospin.js     Gadget Auto-Spin : boosters automatiques jusqu'à la carte choisie
    └── main.js             Souris / doigt / clavier + boucle d'animation
```

⚠️ **L'ordre des `<script>` dans `index.html` compte** : un fichier peut utiliser ce qui est défini dans les fichiers chargés **avant** lui.

## Tester sur ton PC

- **Le plus simple :** double-clic sur `index.html`.
- **Le mieux :** ouvre le dossier dans VS Code, installe l'extension **Live Server**, puis clic droit sur `index.html` → *Open with Live Server*. La page se recharge toute seule à chaque sauvegarde.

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
