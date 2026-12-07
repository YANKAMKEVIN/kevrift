/** Taille des cristaux (pur, sans DOM) : chaque éclat de l'interface est un polygone irrégulier taillé comme une gemme,
 * une table plate au centre (le texte s'y pose) entourée de facettes de couronne, chacune éclairée selon son orientation.
 * Tout est déterministe : une graine donne toujours la même taille (captures de référence stables). */

export type Pt = readonly [number, number];
/** Ton d'une facette, du plus sombre (0, dos à la lumière) au plus clair (4, face à la lumière). */
export type Ton = 0 | 1 | 2 | 3 | 4;
export interface Facette { pts: readonly Pt[]; ton: Ton; /** ordre de passage du reflet, dans le sens des aiguilles */ rang: number }
export interface Taille { contour: readonly Pt[]; table: readonly Pt[]; facettes: readonly Facette[] }
/** Gabarit d'un éclat : coupes des coins (en % de la boîte), largeur de la couronne, proportions à l'écran. */
export interface Forme {
  /** coupe d'un coin, en % de la largeur : [min, max] */ cx: readonly [number, number];
  /** coupe d'un coin, en % de la hauteur : [min, max] */ cy: readonly [number, number];
  /** largeur de la couronne, en fraction de la demi-largeur et de la demi-hauteur */ kx: number; ky: number;
  /** largeur / hauteur approximative à l'écran (pour orienter la lumière) */ aspect: number;
}
export const FORMES = {
  /** bouton large : pointes marquées aux deux bouts */
  bouton: { cx: [3, 8], cy: [22, 46], kx: .07, ky: .2, aspect: 4.5 },
  /** petit bouton carré (interrupteur, commande tactile) */
  jeton: { cx: [14, 30], cy: [14, 30], kx: .2, ky: .2, aspect: 1 },
  /** carte de pouvoir : cristal dressé */
  carte: { cx: [8, 20], cy: [5, 12], kx: .1, ky: .065, aspect: .8 },
  /** panneau de texte : grande dalle, couronne fine */
  dalle: { cx: [3, 8], cy: [5, 13], kx: .045, ky: .07, aspect: 1.5 },
} as const satisfies Record<string, Forme>;
export type NomForme = keyof typeof FORMES;

/** Hasard à graine propre à l'habillage (mulberry32) : ne touche jamais au hasard de la simulation. */
export function hasard(graine: number): () => number {
  let a = (graine | 0) + 0x6d2b79f5;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Graine tirée d'un nom (id d'un bouton, par exemple). */
export function graineDe(nom: string): number {
  let h = 2166136261;
  for (let i = 0; i < nom.length; i++) h = Math.imul(h ^ nom.charCodeAt(i), 16777619);
  return h >>> 0;
}
const arr = (v: number) => Math.round(v * 100) / 100;
/** Lumière : elle vient d'en haut à gauche. */
const LUM: Pt = [-.5, -.86];

/** Sommets d'un coin taillé, dans le sens des aiguilles. (sx, sy) : le coin de la boîte ; (dx, dy) : vers l'intérieur. */
function coin(r: () => number, f: Forme, sx: number, sy: number, vif: boolean, premierEnY: boolean): Pt[] {
  if (vif) return [[sx, sy]];
  const cx = f.cx[0] + r() * (f.cx[1] - f.cx[0]), cy = f.cy[0] + r() * (f.cy[1] - f.cy[0]);
  const dx = sx === 0 ? 1 : -1, dy = sy === 0 ? 1 : -1;
  const a: Pt = [sx, sy + dy * cy], b: Pt = [sx + dx * cx, sy];
  const pts: Pt[] = premierEnY ? [a, b] : [b, a];
  // une fois sur trois, la coupe est double : une petite facette de plus, du côté du coin (le contour reste convexe)
  if (r() < .34) { const u = .22 + r() * .16; pts.splice(1, 0, [sx + dx * cx * u, sy + dy * cy * u]); }
  return pts;
}

/** Taille un éclat : contour convexe irrégulier, table et facettes de couronne (coordonnées en % de la boîte). */
export function tailler(graine: number, forme: Forme): Taille {
  const r = hasard(graine);
  // au plus un coin laissé vif
  const vif = r() < .3 ? Math.floor(r() * 4) : -1;
  const brut = [
    ...coin(r, forme, 0, 0, vif === 0, true),
    ...coin(r, forme, 100, 0, vif === 1, false),
    ...coin(r, forme, 100, 100, vif === 2, true),
    ...coin(r, forme, 0, 100, vif === 3, false),
  ];
  const contour: Pt[] = brut.map(([x, y]) => [arr(x), arr(y)]);
  const table: Pt[] = contour.map(([x, y]) => [arr(50 + (x - 50) * (1 - forme.kx)), arr(50 + (y - 50) * (1 - forme.ky))]);
  const n = contour.length;
  const facettes: Facette[] = contour.map((p, i) => {
    const q = contour[(i + 1) % n];
    // normale sortante de l'arête, dans les proportions de l'écran (contour dans le sens des aiguilles, y vers le bas)
    const ex = (q[0] - p[0]) * forme.aspect, ey = q[1] - p[1], l = Math.hypot(ex, ey) || 1;
    const eclat = (ey / l) * LUM[0] + (-ex / l) * LUM[1];
    const ton = Math.max(0, Math.min(4, Math.round((eclat + 1) * 2 + (r() - .5) * .9))) as Ton;
    return { pts: [p, q, table[(i + 1) % n], table[i]], ton, rang: i };
  });
  return { contour, table, facettes };
}

/** Un polygone en CSS (`clip-path`). */
export const enClip = (pts: readonly Pt[]) => `polygon(${pts.map(([x, y]) => `${x}% ${y}%`).join(',')})`;
/** Un polygone en SVG (attribut `points`). */
export const enPoints = (pts: readonly Pt[]) => pts.map(([x, y]) => `${x},${y}`).join(' ');

/** Un cristal de la druse : une pointe à deux facettes qui pousse de la paroi vers l'ouverture. */
export interface Pointe { claire: readonly Pt[]; sombre: readonly Pt[]; /** 0 turquoise, 1 améthyste, 2 gangue */ gemme: 0 | 1 | 2; rang: number }
/** Druse : `n` pointes le long du bord de la paroi. x : de la paroi (0) vers l'ouverture (100) ; y : de haut (0) en bas (100). */
export function druse(graine: number, n: number): Pointe[] {
  const r = hasard(graine), pas = 100 / n, out: Pointe[] = [];
  for (let i = 0; i < n; i++) {
    const y0 = arr(Math.max(0, i * pas - pas * (.25 + r() * .5))), y1 = arr(Math.min(100, (i + 1) * pas + pas * (.25 + r() * .5)));
    const long = r(), tip: Pt = [arr(22 + long * long * 78), arr(Math.max(0, Math.min(100, y0 + (y1 - y0) * (.2 + r() * .6))))];
    const mi: Pt = [0, arr(y0 + (y1 - y0) * (.35 + r() * .3))];
    const t = r(), gemme = t < .22 ? 2 : t < .44 ? 1 : 0;
    out.push({ claire: [[0, y0], tip, mi], sombre: [mi, tip, [0, y1]], gemme, rang: i });
  }
  return out;
}
