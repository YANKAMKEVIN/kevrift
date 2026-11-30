/**
 * Mode démo de l'écran titre : après un moment sans rien toucher, le bot (le même que celui des tests)
 * joue une plongée en fond, sans son. Rien n'est sauvegardé (ni record, ni carrière).
 * La moindre touche, un clic, un toucher ou un bouton de manette ramène au titre, sans rien déclencher d'autre.
 * ?demo=N : délai en secondes avant la démo (0 la coupe) ; coupée par défaut avec ?graine (parties de test reproductibles).
 */
import { $ } from './util.ts';
import { AU } from './audio.ts';
import { createPilot, clearInputs } from './sim/bot.ts';
import { newRun } from './sim/rooms.ts';
import { IN, fx, game, leaveRun, sfx } from './sim/state.ts';
import type { InputMode, UiPort } from './sim/state.ts';
import type { Pilot } from './sim/bot.ts';

/** Délai par défaut avant la démo (secondes sans rien toucher sur l'écran titre). */
export const DEMO_DELAY = 25;
/** Durée maximale d'une démo (secondes de jeu) avant le retour au titre. */
export const DEMO_MAX = 150;
/** Quand un geste coupe la démo, le clic qui suit est ignoré pendant ce temps (ms) : il ne doit pas lancer JOUER. */
const GUARD_MS = 450;

export const demo = {
  /** Une démo est en cours. */ on: false,
  /** Secondes passées sans rien toucher sur l'écran titre. */ idle: 0,
  /** Délai avant la démo (0 = jamais). */ delay: DEMO_DELAY,
  /** Nombre de démos lancées (tests). */ count: 0,
  pilot: null as Pilot | null,
  saved: null as { fx: UiPort; play: typeof sfx.play; mode: InputMode; audio: boolean } | null,
  stoppedAt: -1e9,
};

/** Lit ?demo=N (et ?graine, qui la coupe par défaut). */
export function configureDemo(q: URLSearchParams) {
  const d = q.get('demo');
  demo.delay = d !== null ? Math.max(0, +d || 0) : q.has('graine') ? 0 : DEMO_DELAY;
}

/** Lance la démo : le bot prend les commandes d'une plongée neuve. */
export function startDemo() {
  if (demo.on) return;
  demo.on = true; demo.count++;
  const audio = !!AU.ac && AU.ac.state === 'running';
  if (audio) AU.ac!.suspend(); // la démo est muette
  demo.saved = { fx: { ...fx }, play: sfx.play, mode: IN.mode, audio };
  sfx.play = () => {};
  clearInputs();
  newRun();
  const pilot = createPilot(Math.floor(Math.random() * 2 ** 31));
  demo.pilot = pilot;
  // fin de plongée : on ne quitte pas en pleine image de simulation, demoTick s'en charge à l'image suivante
  Object.assign(fx, { choice: () => pilot.choice(), shop: () => pilot.shop(), end: () => { game.state = 'over'; }, overlay() {} });
  $('touch').style.visibility = 'hidden';
  $('demoTag').classList.add('on');
}

/** Avant chaque image de simulation : le bot décide de ses commandes. */
export function demoFrame() {
  if (demo.on && demo.pilot) demo.pilot.step();
}

/** Arrête la démo et revient à l'écran titre. */
export function stopDemo() {
  if (!demo.on) return;
  demo.on = false; demo.pilot = null; demo.idle = 0;
  clearInputs();
  const s = demo.saved!;
  Object.assign(fx, s.fx);
  sfx.play = s.play; IN.mode = s.mode;
  if (s.audio && AU.ac) AU.ac.resume();
  demo.saved = null;
  $('demoTag').classList.remove('on');
  leaveRun();
  fx.overlay('oTitle');
}

/** Un geste du joueur : coupe la démo (renvoie true s'il l'a coupée) et remet le compte à rebours à zéro. */
export function demoInput() {
  demo.idle = 0;
  if (!demo.on) return false;
  stopDemo();
  return true;
}

/** Une fois par image affichée : démo finie (plongée terminée ou trop longue) -> titre ;
 * sur l'écran titre, compte le temps passé sans rien toucher et lance la démo au bout du délai. */
export function demoTick(dt: number) {
  if (demo.on) { if (game.state === 'over' || game.runT > DEMO_MAX) stopDemo(); return; }
  if (!demo.delay || game.state !== 'title' || !$('oTitle').classList.contains('on')) { demo.idle = 0; return; }
  demo.idle += dt;
  if (demo.idle >= demo.delay) startDemo();
}

// tout geste remet le compte à rebours à zéro ; s'il coupe la démo, il s'arrête là (pas de pause, pas de coup, pas de JOUER)
for (const type of ['keydown', 'pointerdown', 'pointermove', 'touchstart', 'wheel'] as const) {
  addEventListener(type, e => {
    if (!demoInput()) return;
    e.stopImmediatePropagation();
    if (e.cancelable && type !== 'touchstart') e.preventDefault();
    demo.stoppedAt = performance.now();
  }, { capture: true, passive: false });
}
// le clic qui suit le geste qui a coupé la démo ne doit rien actionner sur l'écran titre
document.addEventListener('click', e => {
  if (performance.now() - demo.stoppedAt < GUARD_MS) { e.preventDefault(); e.stopPropagation(); }
}, true);
