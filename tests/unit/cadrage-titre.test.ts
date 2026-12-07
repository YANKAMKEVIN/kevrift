import { describe, expect, it } from 'vitest';
import { cadrageTitre } from '../../src/render/view.ts';

const W = 960;

describe('cadrage du tableau de l’écran titre', () => {
  it('pose le début du tableau (le héros à l’épée) au bord de l’ouverture, sur ordinateur', () => {
    const iw = W * 1.04, c = cadrageTitre(W, iw, 1.4);
    expect(c.ouverture).toBeGreaterThan(W * .46);
    expect(c.x).toBeCloseTo(c.ouverture - .03 * iw);
    // le tableau couvre toute l'ouverture jusqu'au bord droit
    expect(c.x + iw).toBeGreaterThanOrEqual(W);
    expect(c.centre).toBeCloseTo((c.ouverture + W) / 2);
  });

  it('suit la largeur minimale de la paroi sur un téléphone couché', () => {
    const scale = Math.min(915 / W, 412 / 540), c = cadrageTitre(W, W, scale);
    expect(c.ouverture).toBeGreaterThan(352 / scale);
    expect(c.ouverture).toBeLessThan(W * .75);
  });

  it('reste centré quand la paroi prend presque toute la place', () => {
    const c = cadrageTitre(W, W, .4);
    expect(c.ouverture).toBe(0);
    expect(c.x).toBe(0);
    expect(c.centre).toBe(W / 2);
  });
});
