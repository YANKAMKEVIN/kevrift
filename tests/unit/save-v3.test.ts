// Sauvegarde v3 : drapeau du premier geste guidé (la main fantôme ne revient jamais une fois le geste fait).
import { describe, expect, test } from 'vitest';
import { KEY, SAVE_VERSION, defaults, load, migrate, parse, syncFrom, v2ToV3, write } from '../../src/save.ts';
import { memStore } from './helpers.ts';

const v2 = (runs: number) => ({ version: 2, cfg: { mus: 40, sfx: 50, shake: false, glow: true }, best: null, top: [], stats: { runs, wins: 0, kills: 0, rooms: 0, time: 0, deepest: 0 } });

describe('sauvegarde v3', () => {
  test('version 3', () => { expect(SAVE_VERSION).toBe(3); expect(defaults().guide).toBe(false); });
  test('v2 d\'un joueur qui a déjà plongé : pas de main fantôme', () => {
    const d = load(memStore({ [KEY]: JSON.stringify(v2(4)) }));
    expect(d.version).toBe(3); expect(d.guide).toBe(true); expect(d.cfg.mus).toBe(40);
  });
  test('v2 sans aucune plongée : la main fantôme sera montrée', () => {
    expect(parse(JSON.stringify(v2(0)))?.guide).toBe(false);
    expect(v2ToV3(v2(0)).version).toBe(3);
  });
  test('v1 migrée jusqu\'à v3 d\'un coup', () => {
    const d = parse(JSON.stringify({ version: 1, cfg: { mus: 1, sfx: 2, shake: true, glow: true }, best: { score: 30, won: false, rooms: 3, time: 90 } }));
    expect(d?.version).toBe(3); expect(d?.guide).toBe(true);
  });
  test('la migration ne touche pas l\'objet d\'origine', () => {
    const o = v2(1); migrate(o); expect(o.version).toBe(2); expect('guide' in o).toBe(false);
  });
  test('drapeau abîmé : sauvegarde mise de côté, jamais écrasée', () => {
    const text = JSON.stringify({ ...defaults(), guide: 'oui' });
    const st = memStore({ [KEY]: text });
    expect(load(st)).toEqual(defaults());
    expect(st.getItem(KEY + '.abimee')).toBe(text);
  });
  test('aller-retour, et un autre onglet qui a fait le geste le transmet', () => {
    const st = memStore(); const a = defaults(); a.guide = true;
    expect(write(st, a)).toBe(true); expect(load(st).guide).toBe(true);
    const b = defaults(); expect(syncFrom(b, st)).toBe(true); expect(b.guide).toBe(true);
  });
});
