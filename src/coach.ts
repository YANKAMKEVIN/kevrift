/** Main fantôme de la première plongée : elle montre où poser le pouce pour bouger, puis le bouton LAME.
 * Cible éclairée, reste de l'arène assombri (voile en dégradé, jamais d'opacité sur les éléments du jeu).
 * Tout est en `pointer-events: none` : un toucher « à travers » la main atteint le jeu.
 * Quoi montrer vient de guide.ts (pur) ; ici, seulement le DOM, écrit uniquement quand il change. */
import { H, W } from './config.ts';
import { $ } from './util.ts';
import { IN, etat, game } from './sim/state.ts';
import { markGuided, save } from './save.ts';
import { demo } from './demo.ts';
import { GUIDE_TEXT, guideDone, guideMode, guideSpot, guideStep } from './guide.ts';
import type { GuideMode, GuideStep } from './guide.ts';

const el = $('guide'), txt = $('guideTxt'), stage = $('stage'), lame = $('tAtk');
/** Suivi des gestes de la plongée en cours (remis à zéro à chaque nouvelle plongée). */
const track = { P: null as object | null, x: 0, y: 0, moved: 0, attacked: false };
const shown = { step: null as GuideStep | null, mode: null as GuideMode | null, x: -1, y: -1 };

/** Pour les tests : étape montrée (null si rien), distance parcourue, coup donné. */
export const coach = { get step() { return shown.step; }, get moved() { return track.moved; }, get attacked() { return track.attacked; } };

function hide() {
  if (!shown.step) return;
  shown.step = null; shown.mode = null; shown.x = shown.y = -1;
  el.classList.remove('on');
}

/** Une fois par image affichée. */
export function coachFrame() {
  if (save.guide || demo.on) { track.P = null; hide(); return; }
  const P = etat.P;
  if (game.state === 'play') {
    if (track.P !== P) { track.P = P; track.x = P.x; track.y = P.y; track.moved = 0; track.attacked = false; }
    track.moved += Math.hypot(P.x - track.x, P.y - track.y); track.x = P.x; track.y = P.y;
    if (P.atkCd > 0 || etat.slashes.length > 0) track.attacked = true;
    if (guideDone(track)) { markGuided(); hide(); return; }
  }
  const step = guideStep({ done: save.guide, state: game.state, demo: demo.on, moved: track.moved, attacked: track.attacked });
  if (!step || etat.P.dead) { hide(); return; }
  const mode = guideMode(IN.mode);
  if (step !== shown.step || mode !== shown.mode) {
    shown.step = step; shown.mode = mode;
    el.dataset.step = step; el.dataset.mode = mode;
    txt.textContent = GUIDE_TEXT[step][mode];
    el.classList.add('on');
  }
  // position de la cible, en pixels de la scène ; écrite seulement si elle a bougé
  const spot = guideSpot(step, mode, P, { w: W, h: H });
  let x: number, y: number;
  if (spot === 'lame') {
    const s = stage.getBoundingClientRect(), b = lame.getBoundingClientRect();
    x = b.left + b.width / 2 - s.left; y = b.top + b.height / 2 - s.top;
  } else { x = spot.x * stage.clientWidth; y = spot.y * stage.clientHeight; }
  if (Math.abs(x - shown.x) > 2 || Math.abs(y - shown.y) > 2) {
    shown.x = x; shown.y = y;
    el.style.setProperty('--gx', Math.round(x) + 'px'); el.style.setProperty('--gy', Math.round(y) + 'px');
  }
}
