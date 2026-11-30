/** Effets de jeu : particules, textes, secousses, ralentis, bandeaux (données seulement, dessinées par src/render). */
import { TAU } from '../config.ts';
import { rnd } from './math.ts';
import { etat, game } from './state.ts';
import type { Particle } from './state.ts';

/* =========================================================
   EFFETS
   ========================================================= */
/* Particules recyclées : une particule morte retourne dans la réserve et sert à la suivante,
   toutes ont la même forme (types.ts). Aucune allocation en régime établi. */
const spare: Particle[] = [];
/** Une particule neuve (ou recyclée), tous ses champs remis à zéro, ajoutée à la salle. */
function part(k: Particle['k'], x: number, y: number, life: number, max: number, col: string): Particle {
  const p = spare.pop() ?? { k, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 0, col: '', rot: 0, vr: 0, sz: 0, r0: 0, r1: 0, w: 0, r: 0, a: 0 };
  p.k = k; p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.life = life; p.max = max; p.col = col;
  p.rot = 0; p.vr = 0; p.sz = 0; p.r0 = 0; p.r1 = 0; p.w = 0; p.r = 0; p.a = 0;
  etat.parts.push(p);
  return p;
}
/** Nombre de particules en réserve (tests). */
export const spareParts = () => spare.length;
export function burst(x: number, y: number, col: string, n = 12, spd = 260, life = .5, kind: 'spark' | 'shard' = 'spark') {
  for (let i = 0; i < n; i++) {
    // même ordre de tirage qu'avant le recyclage : angle, vitesse, durée, rotation, vitesse de rotation, taille
    const a = rnd(TAU), s = rnd(.3, 1) * spd, p = part(kind, x, y, rnd(.5, 1) * life, life, col);
    p.vx = Math.cos(a) * s; p.vy = Math.sin(a) * s; p.rot = rnd(TAU); p.vr = rnd(-12, 12); p.sz = rnd(2, 5);
  }
  const over = etat.parts.length - 900;
  if (over > 0) { // trop de particules : les plus anciennes disparaissent
    const ps = etat.parts;
    for (let i = 0; i < over; i++) spare.push(ps[i]);
    ps.copyWithin(0, over); ps.length -= over;
  }
}
export function ring(x: number, y: number, col: string, r0: number, r1: number, life = .35, w = 4) { const p = part('ring', x, y, life, life, col); p.r0 = r0; p.r1 = r1; p.w = w; }
export function flare(x: number, y: number, col: string, r: number, life = .25) { part('glow', x, y, life, life, col).r = r; }
/** Fantôme d'esquive (a : orientation du héros). */
export function ghost(x: number, y: number, a: number, life: number) { part('ghost', x, y, life, life, '').a = a; }
/** Point lumineux (traînée de rune, flammèche) qui monte à la vitesse vy. */
export function dot(x: number, y: number, vy: number, life: number, col: string, sz: number) { const p = part('dot', x, y, life, life, col); p.vy = vy; p.sz = sz; }
/** Une image des particules : elles bougent, s'éteignent et les mortes retournent dans la réserve. */
export function updParts(dt: number) {
  const ps = etat.parts;
  let j = 0;
  for (let i = 0; i < ps.length; i++) {
    const p = ps[i];
    p.life -= dt;
    if (p.k === 'spark' || p.k === 'shard' || p.k === 'dot') { p.x += p.vx * dt; p.y += p.vy * dt; if (p.vx) { p.vx *= Math.pow(.03, dt); p.vy *= Math.pow(.03, dt); } p.rot += p.vr * dt; }
    if (p.life > 0) ps[j++] = p; else spare.push(p);
  }
  ps.length = j;
}
export function txt(x: number, y: number, s: string, col = '#fff', big = false) { etat.texts.push({ x: x + rnd(-6, 6), y, s, col, t: 0, big }); }
export function shake(a: number) { game.shake = Math.min(24, Math.max(game.shake, a)); }
/** Gel bref de l'image (impact). */
export function stop(t: number) { game.hitstop = Math.max(game.hitstop, t); }
export function flash(c: string, a = .5) { game.flash = a; game.flashCol = c; }
export function banner(t: string, s: string, big?: boolean) { game.banner = { t, s, life: 2.6, big }; }
