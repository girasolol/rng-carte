'use strict';
// Souris, doigt, clavier, et la boucle qui dessine ~60 images par seconde.
// Touche S : couper / remettre le son.

function toLocal(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / SC, y: (e.clientY - r.top) / SC }; }
cv.addEventListener('pointerdown', e => {
  Sound.unlock(); // le son ne peut démarrer qu'après un premier clic
  const p = toLocal(e);
  FX.ripple(p.x, p.y);
  Object.assign(ptr, { down: true, sx: p.x, sy: p.y, lastY: p.y, drag: false, mouse: e.pointerType === 'mouse', x: p.x, y: p.y });
  try { cv.setPointerCapture(e.pointerId); } catch (err) { /* rien */ }
});
cv.addEventListener('pointermove', e => {
  const p = toLocal(e);
  ptr.mouse = e.pointerType === 'mouse';
  if (ptr.mouse || ptr.down) { ptr.x = p.x; ptr.y = p.y; }
  if (ptr.down) {
    if (!ptr.drag && Math.hypot(p.x - ptr.sx, p.y - ptr.sy) > 12) ptr.drag = true;
    if (ptr.drag) game.drag(p.y - ptr.lastY);
    ptr.lastY = p.y;
  }
});
cv.addEventListener('pointerup', e => {
  const p = toLocal(e);
  if (ptr.down && !ptr.drag) game.click(p.x, p.y);
  ptr.down = false;
  if (e.pointerType !== 'mouse') { ptr.x = -999; ptr.y = -999; }
});
cv.addEventListener('pointercancel', () => { ptr.down = false; ptr.x = -999; ptr.y = -999; });
cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { ptr.x = -999; ptr.y = -999; } });
cv.addEventListener('wheel', e => { e.preventDefault(); game.drag(-e.deltaY * .7); }, { passive: false });
window.addEventListener('keydown', e => {
  Sound.unlock();
  if (CodeBox.open) return; // on tape un code : le jeu ne réagit pas au clavier
  if (e.key === ' ') e.preventDefault();
  game.key(e.key);
});

game.screen = new Home();
let last = performance.now();
function frame(now) {
  const dt = (now - last) / 1000;
  last = now;
  requestAnimationFrame(frame); // demandé en premier : un bug dans une image ne fige plus tout le jeu
  try {
    game.update(dt);
    ctx.setTransform(SC * DPR, 0, 0, SC * DPR, 0, 0);
    game.draw(ctx);
  } catch (e) {
    if (!frame.err) console.error(e); // affiché une seule fois dans la console (F12)
    frame.err = true;
  }
}
requestAnimationFrame(frame);

// Pour tester depuis la console du navigateur (F12)
window.__rng = { game, state, Home, Collection, Opening, Market, Gadgets, AutoSpin, Boss, CodeReveal, Advent, Pass, openBooster, FX, BG, SFX, Sound, CARDS };
