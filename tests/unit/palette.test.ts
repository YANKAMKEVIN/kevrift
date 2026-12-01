// Couleurs (grille top 10) : textes à 4,5:1 au moins, couleurs qui portent une règle distinctes en daltonisme (ΔE ≥ 10).
import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { PORTAL, RAR } from '../../src/config.ts';
import { contrast, deltaE, hex, simulate } from './support/vision.ts';
import type { Deficiency, Rgb } from './support/vision.ts';

const css = readFileSync(new URL('../../style.css', import.meta.url), 'utf8');
const token = (name: string) => {
  const m = css.match(new RegExp(`--${name}:(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`jeton introuvable : ${name}`);
  return hex(m[1]);
};
/** Couleur à alpha (#rrggbbaa) posée sur un fond opaque. */
const over = (c: string, bg: Rgb): Rgb => { const a = parseInt(c.slice(7, 9), 16) / 255, f = hex(c.slice(0, 7)); return f.map((v, i) => Math.round(v * a + bg[i] * (1 - a))) as Rgb; };
const NUIT = hex('#020609');
const VISIONS: Deficiency[] = ['protanopie', 'deutéranopie', 'tritanopie'];

describe('palette : lisibilité', () => {
  test('textes sur la nuit des menus et sur les boutons : 4,5:1 au moins', () => {
    const btn = over('#0b2a31d9', NUIT);
    for (const fg of ['ink', 'mute', 'acc', 'gold']) {
      expect(contrast(token(fg), NUIT), `${fg} sur la nuit`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(token(fg), btn), `${fg} sur un bouton`).toBeGreaterThanOrEqual(4.5);
    }
    for (const c of ['#ff5a7a', '#9fd8e0', '#cfe7ee', '#e2f4f8']) expect(contrast(hex(c), NUIT), c).toBeGreaterThanOrEqual(4.5);
  });
  test('le bouton d\'action (plein, cyan) et son focus restent lisibles', () => {
    expect(contrast(hex('#03161a'), token('acc'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(hex('#03161a'), hex('#d2fffa'))).toBeGreaterThanOrEqual(4.5);
    expect(css).toMatch(/\.btn\.big\{[^}]*background:var\(--acc\)/);
  });
  test('raretés et portails : leur nom est écrit, la couleur n\'est jamais seule', () => {
    expect(new Set(RAR.map(r => r.n)).size).toBe(RAR.length);
    expect(new Set(Object.values(PORTAL).map(p => p.n)).size).toBe(Object.keys(PORTAL).length);
    expect(css).toContain(".card.poor .price::before{content:'Trop cher · '}");
    expect(css).toMatch(/#tNova\.rdy::after\{[^}]*dashed/);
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
