// Couleurs (grille top 10) : textes à 4,5:1 au moins, couleurs qui portent une règle distinctes en daltonisme (ΔE ≥ 10).
import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { PORTAL, RAR } from '../../src/config.ts';
import { contrast, deltaE, hex, simulate } from './support/vision.ts';
import type { Deficiency } from './support/vision.ts';

const css = readFileSync(new URL('../../style.css', import.meta.url), 'utf8');
const geode = readFileSync(new URL('../../geode.css', import.meta.url), 'utf8');
const token = (name: string) => {
  const m = css.match(new RegExp(`--${name}:(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`jeton introuvable : ${name}`);
  return hex(m[1]);
};
/** Tons d'un éclat (--t0 à --t4, --table) lus dans la règle CSS qui les pose. */
const tons = (regle: string) => {
  const bloc = geode.slice(geode.indexOf(regle));
  return ['t0', 't1', 't2', 't3', 't4', 'table'].map(t => { const m = bloc.match(new RegExp(`--${t}:(#[0-9a-fA-F]{6})`)); if (!m) throw new Error(`ton introuvable : ${t} dans ${regle}`); return hex(m[1]); });
};
const VISIONS: Deficiency[] = ['protanopie', 'deutéranopie', 'tritanopie'];

describe('palette : lisibilité', () => {
  test('la palette de la géode : roche, cristal, améthyste, gangue', () => {
    expect([token('roche'), token('cristal'), token('amethyste'), token('gangue')]).toEqual([hex('#0B0E14'), hex('#35E0D0'), hex('#C34BD6'), hex('#2A3140')]);
  });
  test('textes sur la roche, sur la gangue et sur la table des éclats : 4,5:1 au moins', () => {
    const ardoise = tons('.eclat{');
    for (const fg of ['ink', 'mute', 'cristal', 'lilas']) {
      expect(contrast(token(fg), token('roche')), `${fg} sur la roche`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(token(fg), ardoise[5]), `${fg} sur la table d'un éclat`).toBeGreaterThanOrEqual(4.5);
    }
    // le texte d'un bouton de gangue reste lisible même sur sa facette la plus claire
    for (const t of ardoise) expect(contrast(token('ink'), t)).toBeGreaterThanOrEqual(4.5);
    for (const c of ['#c6d2e2', '#d5e0ec', '#86f2e7']) expect(contrast(hex(c), token('roche')), c).toBeGreaterThanOrEqual(4.5);
  });
  test('le bouton d\'action (cristal plein) reste lisible sur toutes ses facettes, reflet compris', () => {
    for (const t of [...tons('.eclat.big,'), hex('#ffffff')]) expect(contrast(token('roche'), t)).toBeGreaterThanOrEqual(4.5);
    expect(geode).toMatch(/\.btn\.big\{[^}]*background-color:var\(--cristal\)/);
  });
  test('raretés et portails : leur nom est écrit, la couleur n\'est jamais seule', () => {
    expect(new Set(RAR.map(r => r.n)).size).toBe(RAR.length);
    expect(new Set(Object.values(PORTAL).map(p => p.n)).size).toBe(Object.keys(PORTAL).length);
    expect(geode).toContain(".card.poor .price::before{content:'Trop cher · '}");
    // Nova prête : un éclat blanc se pose sur la gemme, en plus de la couleur
    expect(geode).toMatch(/#tNova\.rdy::after\{[^}]*background:#fff;clip-path/);
  });
  test('aucun coin arrondi, aucune lueur portée dans l\'habillage', () => {
    for (const c of [css, geode]) { expect(c).not.toMatch(/border-radius:(?!0)/); expect(c).not.toMatch(/drop-shadow|text-shadow/); }
  });
});

describe('palette : daltonisme', () => {
  test('les trois raretés restent distinctes dans chaque simulation (ΔE ≥ 10)', () => {
    for (const d of VISIONS) for (let i = 0; i < RAR.length; i++) for (let j = i + 1; j < RAR.length; j++)
      expect(deltaE(simulate(hex(RAR[i].c), d), simulate(hex(RAR[j].c), d)), `${RAR[i].n} / ${RAR[j].n} en ${d}`).toBeGreaterThanOrEqual(10);
  });
  test('les portails restent distincts (ΔE ≥ 10), sauf combat / fontaine en tritanopie, départagés par leur nom', () => {
    const p = Object.entries(PORTAL);
    for (const d of VISIONS) for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) {
      const e = deltaE(simulate(hex(p[i][1].c), d), simulate(hex(p[j][1].c), d));
      if (d === 'tritanopie' && p[i][0] === 'combat' && p[j][0] === 'fountain') { expect(p[i][1].n).not.toBe(p[j][1].n); continue; }
      expect(e, `${p[i][0]} / ${p[j][0]} en ${d}`).toBeGreaterThanOrEqual(10);
    }
  });
});
