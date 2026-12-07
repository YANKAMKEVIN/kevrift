/** Primitives « Géode » du HUD peint sur la toile : prismes de cristal (jauges), gemmes (compteurs), plaques de gangue.
 * Rien n'est alloué par image : uniquement des tracés immédiats. */
import { ctx } from './canvas.ts';

/** Trois tons d'un même cristal : facette éclairée, corps, facette à l'ombre. */
export interface Cristal { clair: string; corps: string; ombre: string }
export const TURQUOISE: Cristal = { clair: '#86f2e7', corps: '#35e0d0', ombre: '#12998f' };
export const AMETHYSTE: Cristal = { clair: '#e08fee', corps: '#c34bd6', ombre: '#7c2a8b' };
export const VIF: Cristal = { clair: '#ffffff', corps: '#dcfffb', ombre: '#86f2e7' };
export const ROCHE = '#0b0e14', GANGUE = '#2a3140', GANGUE_CLAIRE = '#3a465c', CREUX = '#161b27';

/** Tracé d'un prisme couché : bout gauche en pointe, bout droit en biseau. `w` peut être une partie de la jauge. */
function tracePrisme(x: number, y: number, w: number, h: number) {
  const p = Math.min(h * .45, w * .5);
  ctx.beginPath();
  ctx.moveTo(x, y + h * .55); ctx.lineTo(x + p, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w - p, y + h); ctx.lineTo(x + p * .6, y + h);
  ctx.closePath();
}
/** Jauge en prisme de cristal : le creux dans la gangue, puis la part pleine (0 à 1) en trois facettes. */
export function prisme(x: number, y: number, w: number, h: number, part: number, c: Cristal) {
  tracePrisme(x - 2, y - 2, w + 4, h + 4); ctx.fillStyle = GANGUE; ctx.fill();
  tracePrisme(x, y, w, h); ctx.fillStyle = CREUX; ctx.fill();
  const fw = w * part;
  if (fw < 1) return;
  const p = Math.min(h * .45, fw * .5), a = h * .32, b = h * .7;
  tracePrisme(x, y, fw, h); ctx.fillStyle = c.corps; ctx.fill();
  // facette du haut, éclairée
  ctx.beginPath(); ctx.moveTo(x + p * (1 - a / (h * .55)) , y + a); ctx.lineTo(x + p, y); ctx.lineTo(x + fw, y); ctx.lineTo(x + fw - p * a / h, y + a); ctx.closePath();
  ctx.fillStyle = c.clair; ctx.fill();
  // facette du bas, à l'ombre
  ctx.beginPath(); ctx.moveTo(x + p * .6 * (1 - (h - b) / (h * .45)), y + b); ctx.lineTo(x + fw - p * b / h, y + b); ctx.lineTo(x + fw - p, y + h); ctx.lineTo(x + p * .6, y + h); ctx.closePath();
  ctx.fillStyle = c.ombre; ctx.fill();
}
/** Entailles d'une jauge : un trait de taille en biseau tous les `pas` (fraction de la largeur). */
export function entailles(x: number, y: number, w: number, h: number, pas: number) {
  ctx.strokeStyle = ROCHE; ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let f = pas; f < .999; f += pas) { const px = x + w * f; ctx.moveTo(px + h * .2, y); ctx.lineTo(px - h * .2, y + h); }
  ctx.stroke();
}
/** Petite gemme à quatre pans (losange irrégulier), mi-éclairée mi-ombrée. */
export function gemme(x: number, y: number, r: number, c: Cristal) {
  ctx.fillStyle = c.corps;
  ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * .72, y - r * .1); ctx.lineTo(x + r * .1, y + r); ctx.lineTo(x - r * .72, y + r * .1); ctx.closePath(); ctx.fill();
  ctx.fillStyle = c.clair;
  ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x, y); ctx.lineTo(x - r * .72, y + r * .1); ctx.closePath(); ctx.fill();
  ctx.fillStyle = c.ombre;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + r * .72, y - r * .1); ctx.lineTo(x + r * .1, y + r); ctx.closePath(); ctx.fill();
}
/** Gemme d'une seule couleur (salles de la plongée, teintées par leur strate). */
export function eclat(x: number, y: number, r: number, couleur: string) {
  ctx.fillStyle = couleur;
  ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * .72, y - r * .1); ctx.lineTo(x + r * .1, y + r); ctx.lineTo(x - r * .72, y + r * .1); ctx.closePath(); ctx.fill();
}
/** Gemme à six pans (le boss, au bout de la plongée). */
export function hexa(x: number, y: number, r: number, couleur: string) {
  ctx.fillStyle = couleur;
  ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x - r * .45, y - r); ctx.lineTo(x + r * .55, y - r * .9); ctx.lineTo(x + r, y + r * .1); ctx.lineTo(x + r * .4, y + r); ctx.lineTo(x - r * .5, y + r * .9); ctx.closePath(); ctx.fill();
}
/** Plaque de gangue : un quadrilatère de roche (coins donnés dans le sens des aiguilles), avec une facette plus claire
 * du côté de la lumière. `f` : largeur de la facette, en fraction de la plaque. */
export function plaque(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, f = .16) {
  ctx.fillStyle = '#0b0e14e0';
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2a314099';
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f); ctx.lineTo(x3 + (x2 - x3) * f * .45, y3 + (y2 - y3) * f * .45); ctx.lineTo(x3, y3); ctx.closePath(); ctx.fill();
}
