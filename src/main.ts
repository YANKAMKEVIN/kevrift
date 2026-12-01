/** Point d'entrée : boucle de jeu (simulation à pas fixe découplée de l'affichage). */
import { resize } from './render/canvas.ts';
import { drawFloor } from './render/floor.ts';
import { render } from './render/world.ts';
import { updTitle } from './render/title.ts';
import { view } from './render/view.ts';
import { quality, trackFrame } from './render/quality.ts';
import { clamp, seed } from './sim/math.ts';
import { hitEnemy, hurtPlayer } from './sim/combat.ts';
import { pollPad } from './input.ts';
import { IN, T, etat, game } from './sim/state.ts';
import { UPS } from './sim/ups.ts';
import { advance, newRun, takeUp } from './sim/rooms.ts';
import { update } from './sim/update.ts';
import { deathWatch, togglePause } from './ui.ts';
import { coach, coachFrame } from './coach.ts';
import { loadArt } from './art.ts';
import { AU } from './audio.ts';
import { configureDemo, demo, demoFrame, demoTick, stopDemo } from './demo.ts';
import { initNatif, isNative } from './native/natif.ts';
import { $ } from './util.ts';

// ?graine=N : partie reproductible ; ?turbo=N : N images de jeu par image affichée (tests)
const Q = new URLSearchParams(location.search);
if (Q.has('graine')) seed(+(Q.get('graine') || 0));
const TURBO = clamp(Math.floor(+(Q.get('turbo') || 1)) || 1, 1, 20);
configureDemo(Q);
// visuels peints : le sol de la salle en cours est redessiné dès qu'ils arrivent
loadArt().then(n => { if (etat.room) drawFloor(); hook.art = n; });
// polices embarquées : le canevas (HUD, portails) ne les demande pas lui-même, on les charge tout de suite
for (const f of ["500 12px 'Chakra Petch'", "700 12px 'Chakra Petch'", '900 15px Unbounded']) document.fonts?.load(f).catch(() => {});
addEventListener('resize', resize);
resize();

let running = false, pauseLater = false;
function frame(now: number) {
  if (document.hidden) { running = false; return; } // onglet caché : plus aucune image (batterie)
  const dt = Math.min(.033, (now - view.lastT) / 1000);
  const cap = trackFrame(now - view.lastT, view.cap); view.lastT = now;
  if (cap !== null) { view.cap = cap; resize(); }
  const st = pollPad(dt);
  game.t += dt;
  // onglet caché pendant un passage de salle (pause alors impossible) : la pause tombe dès la salle suivante
  if (pauseLater && game.state === 'play' && !game.trans) { pauseLater = false; if (!etat.P.dead) togglePause(); }
  if (game.state === 'play') for (let i = 0; i < TURBO && game.state === 'play'; i++) { demoFrame(); update(dt, st); }
  else if (game.state === 'title') updTitle(dt);
  demoTick(dt);
  deathWatch(); coachFrame();
  render();
  requestAnimationFrame(frame);
}
function start() {
  if (running) return;
  running = true; view.lastT = performance.now();
  requestAnimationFrame(frame);
}
/** Arrière-plan : onglet caché, ou appli Android derrière (sa WebView ne prévient pas toujours par visibilitychange). */
function veille(cachee: boolean) {
  if (cachee) {
    if (demo.on) stopDemo(); // la démo s'arrête (et ne passe jamais par la pause)
    else if (game.state === 'play') { togglePause(); pauseLater = game.state === 'play' && !etat.P.dead; }
    // plus de musique ni de séquenceur en arrière-plan (sans condition : la démo qui s'arrête vient peut-être de relancer le son)
    if (AU.ac) AU.ac.suspend();
  } else {
    if (AU.ac && AU.ac.state === 'suspended') AU.ac.resume();
    start();
  }
}
document.addEventListener('visibilitychange', () => veille(document.hidden));
// Appli Android : bouton retour comme Échap (src/native/retour.ts), mise en arrière-plan.
// Appli Android : résolution adaptée au téléphone si les images arrivent trop lentement.
quality.auto = isNative();
initNatif({
  etatRetour: () => ({ etat: game.state, sousMenu: ['oHelp', 'oSet'].some(o => $(o).classList.contains('on')), demo: demo.on }),
  retour: a => { if (a === 'echap') togglePause(); else if (a === 'menu') $('bMenu').click(); },
  veille,
});
/** Accès pour les tests de navigateur (tests/*.ts lisent window.__kev). */
const hook = {
  game, seed, hitEnemy, hurtPlayer, newRun, advance, takeUp, UPS,
  /** Nombre de visuels peints chargés (undefined tant que le chargement n'est pas fini). */ art: undefined as number | undefined,
  get P() { return etat.P; }, get S() { return etat.S; }, get enemies() { return etat.enemies; }, get room() { return etat.room; },
  get boss() { return etat.boss; }, get portals() { return etat.portals; },
  get projs() { return etat.projs; }, get bullets() { return etat.bullets; }, get spawners() { return etat.spawners; }, get slashes() { return etat.slashes; }, IN, T,
  set roomNum(v: number) { etat.roomNum = v; }, set stageIdx(v: number) { etat.stageIdx = v; }, set roomInStage(v: number) { etat.roomInStage = v; },
  get running() { return running; }, get pauseLater() { return pauseLater; },
  /** Mode démo de l'écran titre. */ demo,
  /** Affichage (densité de pixels, échelle). */ view,
  /** Premier geste guidé : étape montrée (null si rien), distance parcourue, coup donné. */ coach,
};
declare global { interface Window { __kev: typeof hook } }
window.__kev = hook;
start();
