// Premier geste guidé (src/guide.ts) : une règle à la fois, bouger puis frapper, et jamais de retour une fois fait.
import { describe, expect, test } from 'vitest';
import { GUIDE_TEXT, MOVE_MIN, guideDone, guideMode, guideSpot, guideStep } from '../../src/guide.ts';
import type { GuideInput } from '../../src/guide.ts';

const base: GuideInput = { done: false, state: 'play', demo: false, moved: 0, attacked: false };

describe('premier geste guidé', () => {
  test('d\'abord bouger, puis frapper, puis plus rien', () => {
    expect(guideStep(base)).toBe('bouger');
    expect(guideStep({ ...base, moved: MOVE_MIN - 1 })).toBe('bouger');
    expect(guideStep({ ...base, moved: MOVE_MIN })).toBe('frapper');
    expect(guideStep({ ...base, moved: MOVE_MIN, attacked: true })).toBeNull();
    expect(guideDone({ moved: MOVE_MIN, attacked: true })).toBe(true);
  });
  test('frapper avant de bouger ne saute pas la leçon du déplacement', () => {
    expect(guideStep({ ...base, attacked: true })).toBe('bouger');
    expect(guideDone({ moved: 0, attacked: true })).toBe(false);
  });
  test('jamais sur un menu, en pause, au choix d\'un pouvoir, en fin de plongée ni pendant la démo', () => {
    for (const state of ['title', 'pause', 'choice', 'over'] as const) expect(guideStep({ ...base, state }), state).toBeNull();
    expect(guideStep({ ...base, demo: true })).toBeNull();
  });
  test('ne revient jamais une fois le guidage fait (drapeau de la sauvegarde)', () => {
    expect(guideStep({ ...base, done: true })).toBeNull();
  });
  test('la consigne nomme les commandes du mode utilisé, en français', () => {
    expect(guideMode('touch')).toBe('touch'); expect(guideMode('mouse')).toBe('kb'); expect(guideMode('kb')).toBe('kb'); expect(guideMode('pad')).toBe('pad');
    expect(GUIDE_TEXT.bouger.touch).toContain('pouce');
    expect(GUIDE_TEXT.frapper.touch).toContain('LAME');
    expect(GUIDE_TEXT.bouger.kb).toContain('ZQSD');
    expect(GUIDE_TEXT.frapper.pad).toContain('RT');
  });
  test('au doigt : la zone du joystick, puis le bouton LAME ; sinon le héros', () => {
    const size = { w: 960, h: 540 }, hero = { x: 480, y: 460 };
    const joy = guideSpot('bouger', 'touch', hero, size);
    expect(joy).not.toBe('lame');
    if (joy !== 'lame') expect(joy.x).toBeLessThan(.45); // moitié gauche : là où le joystick s'ouvre
    expect(guideSpot('frapper', 'touch', hero, size)).toBe('lame');
    expect(guideSpot('bouger', 'kb', hero, size)).toEqual({ x: .5, y: 460 / 540 });
  });
});
