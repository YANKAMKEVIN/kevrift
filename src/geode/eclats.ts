/** Habillage « Géode » des écrans en DOM : boutons, cartes et panneaux deviennent des éclats taillés (taille.ts).
 * Chaque éclat reçoit un contour (`clip-path`) et un dessin de facettes (SVG étiré, sans texte, ignoré des lecteurs d'écran).
 * Les couleurs, le reflet au survol / focus et le reflet qui glisse au repos sont dans geode.css. */
import { FORMES, druse, enClip, enPoints, graineDe, tailler } from './taille.ts';
import type { NomForme } from './taille.ts';

const SVG = 'http://www.w3.org/2000/svg';
function svg(classe: string): SVGSVGElement {
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('class', classe); s.setAttribute('viewBox', '0 0 100 100'); s.setAttribute('preserveAspectRatio', 'none');
  s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
  return s;
}
function polygone(parent: SVGElement, classe: string, points: string, rang?: number) {
  const p = document.createElementNS(SVG, 'polygon');
  p.setAttribute('class', classe); p.setAttribute('points', points);
  if (rang !== undefined) p.style.setProperty('--k', String(rang));
  parent.appendChild(p);
}

/** Taille un élément en éclat. La graine fixe la coupe : même nom, même cristal. À rappeler après un `innerHTML`. */
export function habiller(el: HTMLElement, forme: NomForme, nom: string) {
  const t = tailler(graineDe(nom), FORMES[forme]);
  el.querySelector(':scope > svg.taille')?.remove();
  const s = svg('taille');
  for (const f of t.facettes) polygone(s, `f t${f.ton}`, enPoints(f.pts), f.rang);
  polygone(s, 'table', enPoints(t.table));
  el.classList.add('eclat');
  el.style.clipPath = enClip(t.contour);
  el.prepend(s);
}

/** Change le texte d'un éclat sans effacer ses facettes. */
export function libelle(el: HTMLElement, texte: string) {
  let l = el.querySelector<HTMLElement>(':scope > .lib');
  if (!l) { l = document.createElement('span'); l.className = 'lib'; el.appendChild(l); }
  if (l.textContent !== texte) l.textContent = texte;
}

/** Druse de l'écran titre : les cristaux qui tapissent le bord de la paroi, là où la roche s'ouvre sur la Faille. */
function poserDruse(el: HTMLElement) {
  const s = svg('druse'), noms = ['cr', 'am', 'ga'] as const;
  for (const p of druse(graineDe('kevrift'), 15)) {
    polygone(s, `p ${noms[p.gemme]} sombre`, enPoints(p.sombre), p.rang);
    polygone(s, `p ${noms[p.gemme]} claire`, enPoints(p.claire), p.rang);
  }
  el.appendChild(s);
}

/** Habille toute la page : les éléments marqués `data-eclat="forme"` et la druse du titre. Une fois, au démarrage. */
export function habillerPage(racine: ParentNode = document) {
  racine.querySelectorAll<HTMLElement>('[data-eclat]').forEach((el, i) => {
    const forme = el.dataset.eclat as NomForme;
    if (forme in FORMES) habiller(el, forme, el.id || `${forme}-${i}`);
  });
  racine.querySelectorAll<HTMLElement>('[data-druse]').forEach(poserDruse);
}
