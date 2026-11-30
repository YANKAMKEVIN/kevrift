// Chemin du bot autour des murs (src/sim/botpath.ts).
import { describe, test, expect, beforeEach } from 'vitest';
import { etat, start } from './helpers.ts';
import { clearLine, pathDir, way } from '../../src/sim/botpath.ts';
import { BORDER, H, W } from '../../src/config.ts';
import type { Wall } from '../../src/sim/state.ts';

const enceinte = (): Wall[] => [{ x: 0, y: 0, w: W, h: BORDER, b: 1 }, { x: 0, y: H - BORDER, w: W, h: BORDER, b: 1 }, { x: 0, y: 0, w: BORDER, h: H, b: 1 }, { x: W - BORDER, y: 0, w: BORDER, h: H, b: 1 }];
// chaque test a sa propre salle (le bot garde la grille d'une salle tant qu'elle ne change pas)
const salle = (walls: Wall[]) => { etat.room = { ...etat.room, walls: [...enceinte(), ...walls] }; };

beforeEach(() => { start(1); });

describe('chemin du bot', () => {
  test('ligne droite libre ou bouchée', () => {
    salle([{ x: 400, y: 100, w: 40, h: 340 }]);
    expect(clearLine(100, 270, 300, 270, 11)).toBe(true);
    expect(clearLine(100, 270, 700, 270, 11)).toBe(false);
  });
  test('un long mur entre lui et le but : il part vers le bout du mur le plus proche', () => {
    salle([{ x: 400, y: 150, w: 40, h: 356 }]); // ouvert seulement en haut
    expect(pathDir(300, 400, 600, 400, 11)).toBe(true);
    expect(way.y).toBeLessThan(-.3); // il monte pour contourner
    expect(way.x).toBeLessThan(.95);
  });
  test('en suivant le chemin pas à pas, il arrive au but sans traverser le mur', () => {
    salle([{ x: 400, y: 150, w: 40, h: 356 }, { x: 200, y: 34, w: 40, h: 300 }]);
    let x = 300, y = 450;
    for (let i = 0; i < 400 && Math.hypot(600 - x, 400 - y) > 20; i++) {
      if (clearLine(x, y, 600, 400, 11)) { const d = Math.hypot(600 - x, 400 - y); x += (600 - x) / d * 4; y += (400 - y) / d * 4; continue; }
      expect(pathDir(x, y, 600, 400, 11)).toBe(true);
      x += way.x * 4; y += way.y * 4;
      expect(x > 400 - 11 && x < 440 + 11 && y > 150 - 11).toBe(false);
    }
    expect(Math.hypot(600 - x, 400 - y)).toBeLessThanOrEqual(20);
  });
  test('but enfermé : aucun chemin, il garde la ligne droite', () => {
    salle([{ x: 500, y: 200, w: 200, h: 20 }, { x: 500, y: 320, w: 200, h: 20 }, { x: 500, y: 200, w: 20, h: 140 }, { x: 680, y: 200, w: 20, h: 140 }]);
    expect(pathDir(200, 270, 600, 270, 11)).toBe(false);
  });
});
