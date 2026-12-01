// Écran de fin (src/praise.ts) : titres de victoire qui varient, phrase qui nomme la performance ou la cause, prochain cap.
import { describe, expect, test } from 'vitest';
import { KILLERS, LOSS_TITLE, QUIT_TITLE, WIN_TITLES, againLabel, causeOf, duree, endTitle, nextReward, performanceLine } from '../../src/praise.ts';
import type { Bilan } from '../../src/praise.ts';

const b: Bilan = { time: 254.4, kills: 37, rooms: 3, ups: 4, stratum: 0, roomNum: 3 };
const WIN = { k: 'victoire' } as const;

describe('titres', () => {
  test('7 titres de victoire distincts, un nouveau à chaque victoire, puis le cycle reprend', () => {
    expect(WIN_TITLES.length).toBeGreaterThanOrEqual(6); expect(WIN_TITLES.length).toBeLessThanOrEqual(8);
    expect(new Set(WIN_TITLES).size).toBe(WIN_TITLES.length);
    const vus = Array.from({ length: WIN_TITLES.length }, (_, i) => endTitle(WIN, i + 1));
    expect(new Set(vus).size).toBe(WIN_TITLES.length);
    expect(endTitle(WIN, WIN_TITLES.length + 1)).toBe(vus[0]);
    expect(endTitle(WIN, 1)).toBe('La Faille est scellée'); // l'ancien titre ouvre la série
  });
  test('défaite et abandon ont leur propre titre', () => {
    expect(endTitle({ k: 'ennemi', type: 'brute' }, 3)).toBe(LOSS_TITLE);
    expect(endTitle({ k: 'abandon' }, 3)).toBe(QUIT_TITLE);
  });
  test('« REVANCHE » seulement après être tombé au combat', () => {
    expect(againLabel({ k: 'ennemi', type: 'mite' })).toBe('REVANCHE');
    expect(againLabel({ k: 'boss', reste: .3 })).toBe('REVANCHE');
    expect(againLabel({ k: 'inconnu' })).toBe('REVANCHE');
    expect(againLabel(WIN)).toBe('REJOUER');
    expect(againLabel({ k: 'abandon' })).toBe('REJOUER');
  });
});

describe('la phrase nomme la performance, ou dit pourquoi', () => {
  test('victoire : temps, ennemis et pouvoirs', () => {
    expect(performanceLine(WIN, b)).toBe('L\'Archonte vaincu en 4 min 14, avec 37 ennemis abattus et 4 pouvoirs.');
  });
  test('défaite : qui a fait tomber le héros, et où', () => {
    expect(performanceLine({ k: 'ennemi', type: 'brute' }, b)).toBe('Un golem t\'a terrassé (strate I, salle 4), après 37 ennemis vaincus.');
    expect(performanceLine({ k: 'tir' }, { ...b, stratum: 1 })).toContain('Un tir ennemi t\'a terrassé (strate II');
    expect(performanceLine({ k: 'boss', reste: .062 }, b)).toBe('L\'Archonte t\'a terrassé alors qu\'il ne lui restait que 6 % de vie.');
    expect(performanceLine({ k: 'boss', reste: .001 }, b)).toContain('que 1 %');
    expect(performanceLine({ k: 'inconnu' }, { ...b, kills: 1 })).toContain('après 1 ennemi vaincu.');
  });
  test('abandon : court et juste, même dès la première salle', () => {
    expect(performanceLine({ k: 'abandon' }, b)).toContain('après 3 salles traversées');
    expect(performanceLine({ k: 'abandon' }, { ...b, rooms: 0 })).toBe('Tu as quitté la Faille dès la première salle.');
  });
  test('tous les ennemis ont un nom', () => {
    for (const n of Object.values(KILLERS)) expect(n).toMatch(/^(Un|Une) /);
  });
  test('durées lisibles', () => { expect(duree(52.9)).toBe('52 s'); expect(duree(600)).toBe('10 min 00'); });
});

describe('le prochain cap, en dernier', () => {
  test('record battu : il est nommé, puis la strate suivante', () => {
    expect(nextReward({ k: 'ennemi', type: 'mite' }, b, null, true)).toBe('Nouveau record : 3 salles. Prochain cap : atteindre la strate II.');
    expect(nextReward({ k: 'ennemi', type: 'mite' }, { ...b, stratum: 2 }, null, true)).toContain('briser l\'Archonte');
  });
  test('record à battre : le nombre de salles qui manquent', () => {
    expect(nextReward({ k: 'tir' }, b, { won: false, rooms: 5, time: 300 }, false)).toBe('Encore 3 salles pour battre ton record. Prochain cap : atteindre la strate II.');
  });
  test('zéro salle : pas de faux record', () => {
    expect(nextReward({ k: 'abandon' }, { ...b, rooms: 0 }, null, true)).toBe('Prochain cap : atteindre la strate II.');
  });
  test('victoire : record de temps, ou record à battre', () => {
    expect(nextReward(WIN, b, null, true)).toContain('Nouveau record : 4 min 14');
    expect(nextReward(WIN, b, { won: true, rooms: 11, time: 200 }, false)).toBe('Ton record reste 3 min 20. Prochain défi : le battre.');
  });
});

describe('cause de la chute', () => {
  const P = { x: 100, y: 100 };
  test('l\'Archonte s\'il est là, avec ce qu\'il lui reste', () => {
    expect(causeOf(P, [], [], { hp: 2500, maxHp: 10000 })).toEqual({ k: 'boss', reste: .25 });
  });
  test('sinon l\'ennemi vivant le plus proche, puis un tir tout près', () => {
    const foes = [{ x: 160, y: 100, r: 9, type: 'mite' as const, dead: false }, { x: 125, y: 100, r: 20, type: 'brute' as const, dead: false }, { x: 101, y: 100, r: 9, type: 'bomber' as const, dead: true }];
    expect(causeOf(P, foes, [], null)).toEqual({ k: 'ennemi', type: 'brute' });
    expect(causeOf(P, [], [{ x: 120, y: 100, dead: false }], null)).toEqual({ k: 'tir' });
    expect(causeOf(P, [{ x: 500, y: 500, r: 9, type: 'mite', dead: false }], [], null)).toEqual({ k: 'inconnu' });
  });
});
