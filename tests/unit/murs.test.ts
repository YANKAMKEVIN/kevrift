// Glissement contre les murs (moveCircle) : contre un coin, le héros est repoussé depuis le coin,
// jamais téléporté de toute la hauteur du mur ni à travers un mur voisin (bug corrigé en passe 4 :
// graines 56 et 159, le héros sautait de 8 à 48 px dans un passage étroit entre deux murs).
import { describe, test, expect, beforeEach } from 'vitest';
import { etat, start } from './helpers.ts';
import { moveCircle } from '../../src/sim/combat.ts';
import { rectHit } from '../../src/sim/rooms.ts';
import { mulberry32 } from '../../src/sim/math.ts';
import { BORDER, H, W } from '../../src/config.ts';
import type { Wall } from '../../src/sim/state.ts';

const enceinte = (): Wall[] => [{ x: 0, y: 0, w: W, h: BORDER, b: 1 }, { x: 0, y: H - BORDER, w: W, h: BORDER, b: 1 }, { x: 0, y: 0, w: BORDER, h: H, b: 1 }, { x: W - BORDER, y: 0, w: BORDER, h: H, b: 1 }];
/** Fait glisser un cercle n images à la vitesse (vx, vy) ; renvoie le plus grand saut d'une image au-delà du pas voulu. */
function glisse(o: { x: number; y: number; r: number }, vx: number, vy: number, n: number) {
  const pas = Math.hypot(vx, vy) / 60;
  let pire = 0;
  for (let i = 0; i < n; i++) {
    const x0 = o.x, y0 = o.y;
    moveCircle(o, vx / 60, vy / 60);
    pire = Math.max(pire, Math.hypot(o.x - x0, o.y - y0) - pas);
  }
  return pire;
}

beforeEach(() => { start(1); });

describe('murs : coins et passages étroits', () => {
  test('deux murs l\'un au-dessus de l\'autre (passage de 12 px) : le héros ne saute plus à travers le mur du bas', () => {
    etat.room.walls = [...enceinte(), { x: 589, y: 228, w: 36, h: 36 }, { x: 589, y: 276, w: 36, h: 36 }];
    const o = { x: 578, y: 330, r: 11 };
    let minY = o.y;
    for (let i = 0; i < 180; i++) { const y0 = o.y; moveCircle(o, 78 / 60, -200 / 60); minY = Math.min(minY, o.y); expect(o.y, `image ${i}`).toBeLessThanOrEqual(y0 + .5); }
    expect(minY).toBeLessThan(276); // il a bien longé le mur du bas jusqu'au passage
  });
  test('renfoncement entre deux murs côte à côte (21 px, trop étroit pour passer) : pas de tremblement de 8 px', () => {
    etat.room.walls = [...enceinte(), { x: 259, y: 289, w: 38, h: 33 }, { x: 318, y: 300, w: 30, h: 27 }];
    const o = { x: 307, y: 345, r: 11 };
    expect(glisse(o, 133, -169, 240)).toBeLessThan(.5);
  });
  test('contre une face, rien ne change : le cercle est replacé juste contre la face', () => {
    etat.room.walls = [...enceinte(), { x: 400, y: 200, w: 100, h: 100 }];
    const o = { x: 380, y: 250, r: 11 };
    expect(moveCircle(o, 15, 0)).toBe(true);
    expect([o.x, o.y]).toEqual([400 - 11 - .01, 250]);
    const p = { x: 450, y: 320, r: 11 };
    moveCircle(p, 3, -15);
    expect([p.x, p.y]).toEqual([453, 300 + 11 + .01]);
  });
  test('poussé dans un coin, il s\'arrête contre le coin, sans saut ni chevauchement', () => {
    etat.room.walls = [...enceinte(), { x: 400, y: 200, w: 100, h: 100 }];
    const o = { x: 389, y: 312, r: 11 };
    expect(glisse(o, 200, -200, 60)).toBeLessThan(.5);
    expect(rectHit(o.x, o.y, o.r - .5, etat.room.walls[4])).toBe(false);
  });
  test('déjà enfoncé dans un mur (cas d\'origine conservé) : il est ressorti contre la face', () => {
    etat.room.walls = [...enceinte(), { x: 400, y: 200, w: 100, h: 100 }];
    const o = { x: 405, y: 250, r: 11 };
    moveCircle(o, -2, 0);
    expect(o.x).toBe(500 + 11 + .01); // comme avant : contre la face du côté où il allait
    expect(rectHit(o.x, o.y, o.r - .5, etat.room.walls[4])).toBe(false);
  });
  test('dans les vraies salles de 30 plongées : jamais de saut, jamais enfoncé dans un mur', () => {
    const f = mulberry32(31);
    let pire = 0;
    for (let s = 1; s <= 30; s++) {
      start(s);
      const o = { x: etat.P.x, y: etat.P.y, r: 11 };
      let vx = 0, vy = 0;
      for (let i = 0; i < 900; i++) {
        if (i % 25 === 0) { const a = f() * Math.PI * 2, v = 120 + f() * 700; vx = Math.cos(a) * v; vy = Math.sin(a) * v; }
        pire = Math.max(pire, glisse(o, vx, vy, 1));
        for (const w of etat.room.walls) expect(rectHit(o.x, o.y, o.r - .5, w), `graine ${s}, image ${i}`).toBe(false);
      }
    }
    expect(pire).toBeLessThan(.5);
  });
});
