// Particules recyclées (src/sim/effects.ts) : même forme pour toutes, aucune perdue ni partagée,
// plafond de 900 respecté, et le hasard de la simulation tiré dans le même ordre qu'avant.
import { describe, test, expect, beforeEach } from 'vitest';
import { burst, dot, flare, ghost, ring, spareParts, updParts } from '../../src/sim/effects.ts';
import { seed, rnd } from '../../src/sim/math.ts';
import { etat } from '../../src/sim/state.ts';
import { TAU } from '../../src/config.ts';

beforeEach(() => { etat.parts = []; seed(5); });

describe('particules', () => {
  test('toutes les sortes ont exactement les mêmes champs, dans le même ordre', () => {
    burst(10, 10, '#fff', 2); burst(10, 10, '#fff', 1, 100, .5, 'shard'); ring(1, 2, '#fff', 3, 40); flare(1, 2, '#fff', 9); ghost(1, 2, .5, .22); dot(1, 2, -40, .4, '#f00', 4);
    const keys = etat.parts.map(p => Object.keys(p).join(','));
    expect(new Set(keys).size).toBe(1);
    expect(etat.parts.map(p => p.k)).toEqual(['spark', 'spark', 'shard', 'ring', 'glow', 'ghost', 'dot']);
  });
  test('chaque sorte garde ses valeurs (onde, halo, fantôme, point lumineux)', () => {
    ring(1, 2, '#abc', 3, 40, .35, 6); flare(5, 6, '#def', 9, .25); ghost(7, 8, 1.5, .22); dot(9, 10, -40, .4, '#f00', 4);
    const [r, g, h, d] = etat.parts;
    expect([r.r0, r.r1, r.w, r.life, r.max, r.col]).toEqual([3, 40, 6, .35, .35, '#abc']);
    expect([g.x, g.y, g.r, g.life]).toEqual([5, 6, 9, .25]);
    expect([h.a, h.life, h.max]).toEqual([1.5, .22, .22]);
    expect([d.vx, d.vy, d.sz, d.col]).toEqual([0, -40, 4, '#f00']);
  });
  test('burst tire le hasard dans l\'ordre d\'origine (angle, vitesse, durée, rotation, vitesse de rotation, taille)', () => {
    seed(9); burst(100, 50, '#fff', 3, 260, .5);
    seed(9);
    for (const p of etat.parts) {
      const a = rnd(TAU), s = rnd(.3, 1) * 260, life = rnd(.5, 1) * .5, rot = rnd(TAU), vr = rnd(-12, 12), sz = rnd(2, 5);
      expect([p.vx, p.vy, p.life, p.rot, p.vr, p.sz]).toEqual([Math.cos(a) * s, Math.sin(a) * s, life, rot, vr, sz]);
    }
  });
  test('une particule morte retourne dans la réserve et sert à la suivante, remise à zéro', () => {
    ring(0, 0, '#fff', 1, 2, .1, 3);
    const first = etat.parts[0];
    updParts(.2);
    expect(etat.parts.length).toBe(0);
    const before = spareParts();
    flare(4, 4, '#0f0', 7, .3);
    expect(spareParts()).toBe(before - 1);
    expect(etat.parts[0]).toBe(first); // même objet, recyclé
    expect([first.k, first.r0, first.r1, first.w, first.r]).toEqual(['glow', 0, 0, 0, 7]);
  });
  test('les particules bougent, ralentissent et s\'éteignent ; le point lumineux monte sans dériver', () => {
    burst(100, 100, '#fff', 1, 300, 1);
    dot(50, 50, -40, .4, '#f00', 4);
    const [s, d] = etat.parts, vx0 = s.vx, x0 = s.x;
    updParts(.1);
    expect(s.x).toBeCloseTo(x0 + vx0 * .1, 9);
    expect(Math.abs(s.vx)).toBeLessThan(Math.abs(vx0));
    expect([d.x, d.y]).toEqual([50, 50 - 4]);
    for (let i = 0; i < 20; i++) updParts(.1);
    expect(etat.parts.length).toBe(0);
  });
  test('jamais plus de 900 particules : les plus anciennes partent dans la réserve, aucune n\'est partagée', () => {
    for (let i = 0; i < 100; i++) burst(i, i, '#fff', 12);
    expect(etat.parts.length).toBe(900);
    expect(new Set(etat.parts).size).toBe(900);
    expect(etat.parts[899].x).toBe(99); // les plus récentes restent
    for (let i = 0; i < 30; i++) burst(0, 0, '#fff', 12);
    expect(new Set(etat.parts).size).toBe(900);
  });
  test('la réserve ne grossit pas sans fin pendant une longue tempête de particules', () => {
    for (let f = 0; f < 3000; f++) { burst(0, 0, '#fff', 8, 260, .3); updParts(1 / 60); }
    expect(spareParts() + etat.parts.length).toBeLessThan(1200);
  });
});
