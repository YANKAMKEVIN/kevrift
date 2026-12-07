// Taille des cristaux de l'interface (src/geode/taille.ts) : déterministe, convexe, dans sa boîte, table sous le texte.
import { describe, test, expect } from 'vitest';
import { FORMES, druse, enClip, enPoints, graineDe, hasard, tailler } from '../../src/geode/taille.ts';
import type { NomForme, Pt } from '../../src/geode/taille.ts';

const NOMS = Object.keys(FORMES) as NomForme[];
const GRAINES = Array.from({ length: 60 }, (_, i) => graineDe('eclat-' + i));
/** Produit vectoriel de deux arêtes consécutives : même signe partout = polygone convexe. */
const tournants = (p: readonly Pt[]) => p.map((a, i) => {
  const b = p[(i + 1) % p.length], c = p[(i + 2) % p.length];
  return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
});

describe('taille des éclats', () => {
  test('même graine, même cristal ; graines différentes, cristaux différents', () => {
    for (const n of NOMS) expect(tailler(42, FORMES[n])).toEqual(tailler(42, FORMES[n]));
    const coupes = new Set(GRAINES.map(g => enClip(tailler(g, FORMES.bouton).contour)));
    expect(coupes.size).toBeGreaterThan(55);
  });
  test('le hasard de l\'habillage est reproductible et reste entre 0 et 1', () => {
    const a = hasard(7), b = hasard(7);
    for (let i = 0; i < 200; i++) { const v = a(); expect(v).toBe(b()); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1); }
    expect(graineDe('bPlay')).toBe(graineDe('bPlay'));
    expect(graineDe('bPlay')).not.toBe(graineDe('bHelp'));
  });
  test.each(NOMS)('%s : contour convexe, irrégulier, dans sa boîte et qui touche les quatre bords', n => {
    for (const g of GRAINES) {
      const { contour } = tailler(g, FORMES[n]);
      expect(contour.length).toBeGreaterThanOrEqual(7); // au plus un coin vif : jamais un simple rectangle
      expect(contour.length).toBeLessThanOrEqual(12);
      for (const [x, y] of contour) { expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(100); expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(100); }
      expect(tournants(contour).every(t => t > 0), enClip(contour)).toBe(true);
      const xs = contour.map(p => p[0]), ys = contour.map(p => p[1]);
      expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]).toEqual([0, 100, 0, 100]);
    }
  });
  test.each(NOMS)('%s : la table (où se pose le texte) est en retrait de la couronne, une facette par arête', n => {
    const f = FORMES[n];
    for (const g of GRAINES) {
      const t = tailler(g, f);
      expect(t.table.length).toBe(t.contour.length);
      expect(t.facettes.length).toBe(t.contour.length);
      for (const [x, y] of t.table) {
        expect(x).toBeGreaterThanOrEqual(50 * f.kx - .01); expect(x).toBeLessThanOrEqual(100 - 50 * f.kx + .01);
        expect(y).toBeGreaterThanOrEqual(50 * f.ky - .01); expect(y).toBeLessThanOrEqual(100 - 50 * f.ky + .01);
      }
      expect(t.facettes.map(x => x.rang)).toEqual(t.facettes.map((_, i) => i));
      for (const x of t.facettes) { expect(x.pts.length).toBe(4); expect([0, 1, 2, 3, 4]).toContain(x.ton); }
    }
  });
  test('la lumière vient d\'en haut à gauche : le haut d\'un bouton est plus clair que le bas', () => {
    let haut = 0, bas = 0;
    for (const g of GRAINES) for (const f of tailler(g, FORMES.bouton).facettes) {
      const [a, b] = f.pts;
      if (a[1] === 0 && b[1] === 0) haut += f.ton;
      if (a[1] === 100 && b[1] === 100) bas += f.ton;
    }
    expect(haut / GRAINES.length).toBeGreaterThanOrEqual(3);
    expect(bas / GRAINES.length).toBeLessThanOrEqual(1);
  });
  test('écritures CSS et SVG d\'un polygone', () => {
    const p: Pt[] = [[0, 12.5], [40, 0], [100, 100]];
    expect(enClip(p)).toBe('polygon(0% 12.5%,40% 0%,100% 100%)');
    expect(enPoints(p)).toBe('0,12.5 40,0 100,100');
  });
  test('druse : des pointes à deux facettes qui couvrent toute la paroi, dans les trois gemmes', () => {
    const d = druse(graineDe('kevrift'), 15);
    expect(d).toEqual(druse(graineDe('kevrift'), 15));
    expect(d.length).toBe(15);
    expect(d[0].claire[0][1]).toBe(0);
    expect(d[14].sombre[2][1]).toBe(100);
    for (let i = 1; i < d.length; i++) expect(d[i].claire[0][1]).toBeLessThanOrEqual(d[i - 1].sombre[2][1]); // se recouvrent : pas de trou
    for (const p of d) for (const [x, y] of [...p.claire, ...p.sombre]) { expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(100); expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(100); }
    expect(new Set(d.map(p => p.gemme)).size).toBe(3);
  });
});
