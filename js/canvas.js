'use strict';
// Le canvas plein écran, l'adaptation portrait/paysage, le chargement des images.

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
let W = 1100, H = 720, SC = 1, DPR = 1;
const CACHE = new Map();
const cacheClear = () => CACHE.clear();

function resize() {
  const iw = window.innerWidth, ih = window.innerHeight;
  DPR = Math.min(2, window.devicePixelRatio || 1);
  // Portrait : 600 unités de large. Paysage : 720 unités de haut.
  if (ih > iw * 1.05) { SC = iw / 600; if (ih / SC < 900) SC = ih / 900; }
  else { SC = ih / 720; if (iw / SC < 960) SC = iw / 960; }
  W = iw / SC; H = ih / SC;
  cv.width = Math.round(iw * DPR); cv.height = Math.round(ih * DPR);
  cv.style.width = iw + 'px'; cv.style.height = ih + 'px';
  cacheClear();
}
window.addEventListener('resize', resize);
resize();

/** Dessine une seule fois dans un petit canvas puis le réutilise (beaucoup plus rapide). */
function cached(key, w, h, draw) {
  const res = SC * DPR * 1.3;
  const k = key + '|' + Math.round(w) + '|' + res.toFixed(2);
  let c = CACHE.get(k);
  if (c) { CACHE.delete(k); CACHE.set(k, c); } // on la remet à la fin : la plus récente
  else {
    // trop d'images en mémoire : on jette seulement les plus anciennes (avant on vidait tout d'un coup → saccades)
    while (CACHE.size >= 160) CACHE.delete(CACHE.keys().next().value);
    c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w * res));
    c.height = Math.max(1, Math.ceil(h * res));
    const g = c.getContext('2d');
    g.scale(res, res);
    draw(g);
    CACHE.set(k, c);
  }
  return c;
}

// Images des cartes : images/<id>.jpg
const IMGS = {}, BLURS = {};
for (const { id: k } of CARDS) {
  const src = 'images/' + k + '.jpg';
  const im = new Image();
  im.onload = () => {
    const bw = 18, bh = Math.max(1, Math.round(18 * im.height / im.width));
    const b = document.createElement('canvas'); b.width = bw; b.height = bh;
    b.getContext('2d').drawImage(im, 0, 0, bw, bh);
    BLURS[k] = b;
    cacheClear();
  };
  im.src = src;
  IMGS[k] = im;
}
if (document.fonts && document.fonts.load) {
  Promise.all([500, 700, 800].map(w => document.fonts.load(`${w} 20px "Baloo 2"`))).then(cacheClear, () => {});
}
