// Garde-fou de performance mobile : une image de simulation alloue peu de mémoire
// (moins de ramasse-miettes, donc moins d'à-coups sur téléphone).
// Avant la passe 4 : ~21 Ko par image (grosse fonction update souvent non optimisée, particules jetables,
// formes d'objets changeantes, Math.hypot) ; après : ~4,5 Ko. Mesure détaillée : npm run alloc.
import { describe, test, expect } from 'vitest';
import { mesurerAllocation } from '../../tools/alloc.ts';

describe('allocation par image de simulation', () => {
  test('moins de 10 Ko par image pendant de vraies plongées (bot gardé)', () => {
    const m = mesurerAllocation(2, 60 * 60 * 3);
    expect(m.images).toBeGreaterThan(5000);
    expect(m.octetsParImage / 1024).toBeLessThan(10);
  });
});
