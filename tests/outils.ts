// Outils communs des tests de navigateur récents (menus.ts) : bilan des vérifications, ouverture du jeu,
// attente d'une condition, manette simulée.
import type { Browser, BrowserContextOptions, Page } from 'playwright';
import type { FakePad } from './globals.d.ts';

export const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
/** Attend n images affichées par la page (le jeu lit la manette une fois par image) : un appui tenu
 * pendant 2 images est vu au moins une fois, même sur une machine chargée, sans se répéter. */
export const images = (page: Page, n = 2) => page.evaluate(n => new Promise<void>(r => { const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);

/** Bilan : chaque vérification s'affiche, les échecs sont gardés pour le code de sortie. */
export function bilan() {
  const fails: string[] = [];
  let passed = 0;
  const check = (ok: boolean, msg: string) => { console.log(`${ok ? 'OK   ' : 'ÉCHEC'} ${msg}`); if (ok) passed++; else fails.push(msg); };
  return { check, fails, get passed() { return passed; } };
}

/** Ouvre le jeu et attend l'écran titre ; renvoie la page et la liste des erreurs console. */
export async function open(browser: Browser, url: string, ctxOpts: BrowserContextOptions = {}, init?: () => void) {
  const ctx = await browser.newContext(ctxOpts);
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  await page.waitForFunction(() => window.__kev && window.__kev.game.state === 'title');
  // la page servie est bien ce jeu (machine partagée : un autre serveur pourrait répondre sur ce port)
  if (await page.title() !== 'KEVRIFT') throw new Error(`page inattendue : ${await page.title()}`);
  return { ctx, page, errors };
}

/** Attend qu'une condition devienne vraie dans la page ; renvoie false au bout de ms. */
export function until(page: Page, fn: () => unknown, ms?: number): Promise<boolean>;
export function until<A>(page: Page, fn: (arg: A) => unknown, arg: A, ms?: number): Promise<boolean>;
export function until<A>(page: Page, fn: (arg: A) => unknown, arg?: A | number, ms = 3000) {
  if (typeof arg === 'number' && fn.length === 0) { ms = arg; arg = undefined; }
  return page.waitForFunction(fn as (a: unknown) => unknown, arg as unknown, { timeout: ms, polling: 20 }).then(() => true, () => false);
}

/** Script d'initialisation : une manette standard pilotée par le test (window.__pad). */
export function fakePadInit() {
  const pad: FakePad = {
    id: 'Manette de test (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 0,
    axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
    btn: (i, on) => { pad.buttons[i] = { pressed: on, touched: on, value: on ? 1 : 0 }; },
  };
  window.__pad = pad;
  navigator.getGamepads = () => [pad.connected ? pad as unknown as Gamepad : null, null, null, null];
}

/** Id de l'élément qui a le focus. */
export const focused = (page: Page) => page.evaluate(() => document.activeElement ? document.activeElement.id : '');
/** L'écran (calque) affiché, s'il y en a un. */
export const overlay = (page: Page) => page.evaluate(() => [...document.querySelectorAll('.ov.on')].map(e => e.id).join(','));
