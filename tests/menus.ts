// Menus et mode démo dans un vrai navigateur (Chromium) :
// 1) menus au clavier (flèches, Entrée, Échap), curseurs de volume au clavier et à la manette,
//    cartes de pouvoir et marchand sans souris, retour depuis les sous-menus de la pause ;
// 2) touches relâchées quand la fenêtre perd le focus ; aide adaptée au tactile ;
// 3) mode démo de l'écran titre : il démarre seul, le bot joue, rien n'est sauvegardé,
//    et une touche, un clic, un toucher ou un bouton de manette ramène au titre sans rien déclencher d'autre.
// Lancer : npm run menus   (SITE_DIR=dist pour tester la version construite)
import { chromium, devices } from 'playwright';
import type { Page } from 'playwright';
import { startServer } from './serveur.ts';
import { bilan, fakePadInit, focused, images, open, overlay, sleep, until } from './outils.ts';

const server = await startServer();
const BASE = `${server.base}index.html`;
const B = bilan(), { check, fails } = B;
const state = (page: Page) => page.evaluate(() => window.__kev.game.state);
const press = async (page: Page, key: string) => { await page.keyboard.press(key); await sleep(40); };
/** Plongée en bac à sable : plus de vagues ni d'ennemis, héros invulnérable. */
const sandbox = (page: Page) => page.evaluate(() => {
  const k = window.__kev; k.room.waveT = 1e9; k.enemies.length = 0; k.spawners.length = 0; k.bullets.length = 0;
  window.__guard = setInterval(() => { k.P.hp = k.S.maxHp; k.P.inv = 5; }, 20);
});

const browser = await chromium.launch();
try {
  /* ============================ MENUS AU CLAVIER ============================ */
  console.log('▶ menus au clavier');
  {
    const { ctx, page, errors } = await open(browser, `${BASE}?graine=4`, { viewport: { width: 1280, height: 720 } });
    await press(page, 'ArrowDown');
    check(await focused(page) === 'bPlay', 'titre : la flèche bas donne le focus à JOUER');
    await press(page, 'ArrowDown');
    check(await focused(page) === 'bHelp', 'flèche bas : COMMENT JOUER');
    await press(page, 'ArrowRight');
    check(await focused(page) === 'bSetT', 'flèche droite : RÉGLAGES');
    await press(page, 'ArrowUp');
    check(await focused(page) === 'bHelp', 'flèche haut : retour à COMMENT JOUER');
    await press(page, 'Enter');
    check(await overlay(page) === 'oHelp', 'Entrée : l\'aide s\'ouvre');
    await press(page, 'Escape');
    check(await overlay(page) === 'oTitle', 'Échap dans l\'aide : retour au titre');
    // réglages : un curseur se règle au clavier, les flèches haut/bas passent au suivant
    await page.click('#bSetT');
    await until(page, () => document.activeElement?.id === 'bSetBack');
    await page.focus('#vMus');
    const v0 = +(await page.inputValue('#vMus'));
    await press(page, 'ArrowRight'); await press(page, 'ArrowRight');
    const v1 = +(await page.inputValue('#vMus'));
    check(v1 === Math.min(100, v0 + 2), `curseur Musique : flèche droite monte le volume (${v0} -> ${v1})`);
    check(await page.evaluate(() => JSON.parse(localStorage.getItem('kevrift.sauvegarde') || '{}').cfg?.mus) === v1, 'le volume réglé au clavier est sauvegardé');
    await press(page, 'ArrowDown');
    check(await focused(page) === 'vSfx', 'flèche bas sur un curseur : élément suivant (Effets sonores)');
    await press(page, 'ArrowDown');
    check(await focused(page) === 'tgShake', 'flèche bas : bouton Secousses');
    await press(page, 'Enter');
    check(await page.locator('#tgShake').innerText() === 'NON', 'Entrée sur Secousses : NON');
    await press(page, 'Enter');
    await press(page, 'Escape');
    check(await overlay(page) === 'oTitle', 'Échap dans les réglages : retour au titre');
    // focus visible : le bouton qui a le focus change d'allure
    await press(page, 'ArrowDown');
    const look = await page.evaluate(() => { const a = document.getElementById('bPlay')!, c = document.getElementById('bHelp')!; return [getComputedStyle(a).backgroundColor, getComputedStyle(c).backgroundColor]; });
    check(look[0] !== look[1], `le bouton qui a le focus se voit (${look[0]} contre ${look[1]})`);
    // plongée : pause, sous-menus et Échap
    await focusAndEnter(page, 'bPlay');
    check(await until(page, () => window.__kev.game.state === 'play'), 'Entrée sur JOUER : la plongée commence');
    await sandbox(page);
    await press(page, 'Escape');
    check(await until(page, () => window.__kev.game.state === 'pause'), 'Échap : pause');
    await until(page, () => document.activeElement?.id === 'bResume');
    await press(page, 'ArrowDown');
    check(await focused(page) === 'bSetP', 'pause : flèche bas vers RÉGLAGES');
    await press(page, 'Enter');
    check(await overlay(page) === 'oSet', 'réglages ouverts depuis la pause');
    await press(page, 'Escape');
    check(await overlay(page) === 'oPause' && await state(page) === 'pause', 'Échap dans les réglages de la pause : retour à la pause, la plongée ne repart pas toute seule');
    await page.click('#bHelpP');
    await press(page, 'Escape');
    check(await overlay(page) === 'oPause' && await state(page) === 'pause', 'Échap dans les commandes de la pause : retour à la pause');
    await press(page, 'Escape');
    check(await until(page, () => window.__kev.game.state === 'play'), 'Échap dans la pause : la plongée reprend');
    // fenêtre quittée en tenant une touche : le héros ne part pas tout seul
    await page.evaluate(() => { const p = window.__kev.P; p.x = 300; p.y = 470; p.vx = p.vy = 0; });
    await page.keyboard.down('KeyD');
    await until(page, () => window.__kev.P.x > 330);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await sleep(300);
    const xa = await page.evaluate(() => window.__kev.P.x); await sleep(250);
    const xb = await page.evaluate(() => window.__kev.P.x);
    await page.keyboard.up('KeyD');
    check(Math.abs(xb - xa) < 2, `fenêtre quittée en tenant D : le héros s'arrête (${(xb - xa).toFixed(1)} px)`);
    // onglet caché pendant le passage d'une salle à l'autre : la pause tombe à l'arrivée dans la salle suivante
    const hide = (h: boolean) => page.evaluate(h => { Object.defineProperty(document, 'hidden', { value: h, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, h);
    await page.evaluate(() => { const k = window.__kev; k.room.cleared = true; k.game.trans = { t: 0, type: 'combat', done: false }; });
    await hide(true);
    check(await page.evaluate(() => window.__kev.game.state === 'play' && window.__kev.pauseLater), 'onglet caché en plein passage de salle : pause notée pour plus tard');
    await hide(false);
    check(await until(page, () => window.__kev.game.state === 'pause' && !window.__kev.game.trans, 5000), 'à l\'arrivée dans la salle suivante : pause, le joueur ne reprend pas en pleine vague');
    await page.click('#bResume');
    await page.evaluate(() => { const k = window.__kev; k.room.waveT = 1e9; k.enemies.length = 0; k.spawners.length = 0; k.bullets.length = 0; });
    // cartes de pouvoir au clavier
    await page.evaluate(() => { window.__kev.room.cleared = true; });
    check(await until(page, () => document.getElementById('oChoice')!.classList.contains('on'), 4000), 'salle purifiée : les cartes de pouvoir s\'affichent');
    await until(page, () => document.activeElement?.classList.contains('card'));
    await press(page, 'ArrowRight');
    const card = await page.evaluate(() => [...document.querySelectorAll('#cards .card')].indexOf(document.activeElement!));
    check(card === 1, `flèche droite : deuxième carte (${card})`);
    const before = await page.evaluate(() => Object.keys(window.__kev.game.taken).length);
    await press(page, 'Enter');
    check(await until(page, (n: number) => Object.keys(window.__kev.game.taken).length > n && window.__kev.game.state === 'play', before), 'Entrée : le pouvoir est pris, la plongée reprend');
    // marchand au clavier
    await page.evaluate(() => { const k = window.__kev; k.game.shards = 500; k.advance('shop'); });
    await page.evaluate(() => { const k = window.__kev, o = k.room.obj!; k.P.x = o.x; k.P.y = o.y + 30; });
    check(await until(page, () => document.getElementById('oChoice')!.classList.contains('on') && !!document.getElementById('bLeave'), 4000), 'marchand ouvert');
    await until(page, () => document.activeElement?.classList.contains('card'));
    await press(page, 'Enter');
    check(await page.evaluate(() => window.__kev.game.shards) < 500, 'Entrée sur un article : acheté');
    for (let i = 0; i < 6 && await focused(page) !== 'bLeave'; i++) await press(page, 'ArrowDown');
    check(await focused(page) === 'bLeave', 'les flèches mènent jusqu\'à CONTINUER');
    await press(page, 'Enter');
    check(await until(page, () => window.__kev.game.state === 'play'), 'Entrée sur CONTINUER : retour à la salle');
    check(errors.length === 0, `menus au clavier : aucune erreur console${errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''}`);
    await ctx.close();
  }

  /* ============================ MANETTE ET TACTILE ============================ */
  console.log('▶ réglages à la manette, aide au doigt');
  {
    const { ctx, page, errors } = await open(browser, `${BASE}?graine=4`, { viewport: { width: 1280, height: 720 } }, fakePadInit);
    const btn = async (i: number) => { await page.evaluate(i => window.__pad.btn(i, true), i); await images(page); await page.evaluate(i => window.__pad.btn(i, false), i); await images(page); };
    await page.click('#bSetT');
    await until(page, () => document.activeElement?.id === 'bSetBack'); // focus automatique de l'écran, puis le curseur
    await page.focus('#vSfx');
    const v0 = +(await page.inputValue('#vSfx'));
    await btn(14); // croix gauche
    const v1 = +(await page.inputValue('#vSfx'));
    check(v1 === v0 - 5, `manette : croix gauche baisse les effets sonores (${v0} -> ${v1})`);
    check(await focused(page) === 'vSfx', 'le focus reste sur le curseur');
    await btn(15); await btn(15);
    check(+(await page.inputValue('#vSfx')) === v0 + 5, 'croix droite : le volume remonte');
    check(await page.evaluate(() => JSON.parse(localStorage.getItem('kevrift.sauvegarde') || '{}').cfg?.sfx) === v0 + 5, 'le volume réglé à la manette est sauvegardé');
    await btn(13);
    check(await focused(page) === 'tgShake', 'croix bas : élément suivant');
    await btn(1); // B
    check(await overlay(page) === 'oTitle', 'B dans les réglages : retour au titre');
    check(errors.length === 0, `manette : aucune erreur console${errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''}`);
    await ctx.close();
  }
  {
    const { ctx, page, errors } = await open(browser, `${BASE}?graine=4`, { ...devices['Pixel 7'], viewport: { width: 915, height: 412 } });
    await page.locator('#bHelp').tap();
    const vis = (sel: string) => page.locator(sel).evaluate(e => getComputedStyle(e).display !== 'none');
    check(await vis('.help .tact') && !(await vis('.help .kb')), 'au doigt : l\'aide montre les commandes tactiles à la place du clavier');
    check((await page.locator('.help .tact').innerText()).includes('LAME'), 'l\'aide tactile nomme les boutons de l\'écran');
    check(errors.length === 0, `aide tactile : aucune erreur console${errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''}`);
    await ctx.close();
  }

  /* ============================ MODE DÉMO ============================ */
  console.log('▶ mode démo de l\'écran titre');
  {
    // avec ?graine (parties de test), jamais de démo
    const { ctx, page } = await open(browser, `${BASE}?graine=4`, { viewport: { width: 1280, height: 720 } });
    check(await page.evaluate(() => window.__kev.demo.delay) === 0, '?graine : mode démo coupé (parties reproductibles)');
    await ctx.close();
  }
  {
    const { ctx, page, errors } = await open(browser, `${BASE}?demo=1.5`, { viewport: { width: 1280, height: 720 } }, fakePadInit);
    await page.mouse.move(5, 5);
    check(!(await page.evaluate(() => window.__kev.demo.on)), 'pas de démo tant que le joueur vient de bouger');
    check(await until(page, () => window.__kev.demo.on && window.__kev.game.state === 'play', 5000), 'sans rien toucher : la démo démarre seule');
    check(await page.locator('#demoTag.on').count() === 1 && await overlay(page) === '', 'bandeau DÉMO affiché, menus cachés');
    check(await until(page, () => window.__kev.game.dealt > 0, 15000), 'le bot joue : il frappe de vrais ennemis');
    check(await page.evaluate(() => localStorage.getItem('kevrift.sauvegarde')) === null, 'rien n\'est sauvegardé pendant la démo');
    // une touche : retour au titre, sans pause ni coup
    await page.keyboard.press('Escape');
    check(await until(page, () => window.__kev.game.state === 'title' && !window.__kev.demo.on), 'Échap : retour au titre');
    check(await overlay(page) === 'oTitle' && await page.locator('#demoTag.on').count() === 0, 'écran titre affiché, bandeau caché (pas de pause)');
    const box = (await page.locator('#bPlay').boundingBox())!; // place de JOUER, pour le clic plus bas
    // pendant la démo, une plongée qui finit ramène au titre sans écran de fin ni sauvegarde
    check(await until(page, () => window.__kev.demo.on, 5000), 'la démo revient après le délai');
    await page.evaluate(() => { const k = window.__kev; k.P.inv = 0; k.hurtPlayer(500, k.P.x, k.P.y); });
    check(await until(page, () => window.__kev.game.state === 'title' && !window.__kev.demo.on, 8000), 'héros tombé pendant la démo : retour au titre');
    check(await overlay(page) === 'oTitle', 'pas d\'écran de fin pour une démo');
    check(await page.evaluate(() => localStorage.getItem('kevrift.sauvegarde')) === null, 'toujours rien de sauvegardé (ni record, ni carrière)');
    // un clic : retour au titre, le clic ne lance pas JOUER
    check(await until(page, () => window.__kev.demo.on, 5000), 'nouvelle démo');
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await sleep(300);
    check(await state(page) === 'title' && await overlay(page) === 'oTitle', 'clic à l\'endroit de JOUER : retour au titre, sans lancer de plongée');
    // un bouton de manette : retour au titre, sans valider JOUER
    check(await until(page, () => window.__kev.demo.on, 5000), 'nouvelle démo (manette)');
    await page.evaluate(() => window.__pad.btn(0, true)); await sleep(200);
    await page.evaluate(() => window.__pad.btn(0, false)); await sleep(200);
    check(await state(page) === 'title' && await overlay(page) === 'oTitle', 'bouton A : retour au titre, sans lancer de plongée');
    // onglet caché pendant la démo : elle s'arrête, sans passer par la pause
    check(await until(page, () => window.__kev.demo.on, 5000), 'nouvelle démo (onglet)');
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    check(await state(page) === 'title' && await overlay(page) === 'oTitle', 'onglet caché : démo arrêtée, écran titre (pas de pause)');
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    // après une démo, une vraie plongée part normalement, avec les vraies commandes
    await page.mouse.move(10, 10);
    await page.click('#bPlay');
    check(await until(page, () => window.__kev.game.state === 'play' && !window.__kev.demo.on), 'JOUER après une démo : une vraie plongée');
    await sandbox(page);
    const x0 = await page.evaluate(() => window.__kev.P.x);
    await page.keyboard.down('KeyD'); await until(page, (x: number) => window.__kev.P.x > x + 20, x0); await page.keyboard.up('KeyD');
    check(await page.evaluate((x: number) => window.__kev.P.x > x + 20, x0), 'le clavier pilote bien le héros (le bot a rendu la main)');
    await sleep(2500);
    check(!(await page.evaluate(() => window.__kev.demo.on)), 'aucune démo pendant une vraie plongée');
    check(errors.length === 0, `démo : aucune erreur console${errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''}`);
    await ctx.close();
  }
  {
    // au doigt : un toucher coupe la démo sans lancer JOUER
    const { ctx, page, errors } = await open(browser, `${BASE}?demo=1`, { ...devices['Pixel 7'], viewport: { width: 915, height: 412 } });
    check(await until(page, () => window.__kev.demo.on, 5000), 'téléphone : la démo démarre');
    check(await page.locator('#touch').evaluate(e => getComputedStyle(e).visibility) !== 'visible' || await page.locator('#touch.on').count() === 0, 'les boutons tactiles restent cachés pendant la démo');
    const st = (await page.locator('#stage').boundingBox())!;
    await page.touchscreen.tap(st.x + st.width / 2, st.y + st.height * .55);
    await sleep(400);
    check(await state(page) === 'title' && await overlay(page) === 'oTitle', 'toucher l\'écran : retour au titre, sans lancer de plongée');
    check(errors.length === 0, `démo au doigt : aucune erreur console${errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''}`);
    await ctx.close();
  }
} catch (e) {
  fails.push(`erreur du test : ${(e as Error).stack || e}`);
  console.log(e);
} finally { await browser.close(); server.stop(); }
if (fails.length) { console.log(`\n${fails.length} échec(s) :\n  ${fails.join('\n  ')}`); process.exit(1); }
console.log(`\nMenus et démo : ${B.passed} vérifications réussies.`);

async function focusAndEnter(page: Page, id: string) {
  for (let i = 0; i < 6 && await focused(page) !== id; i++) await press(page, 'ArrowDown');
  await press(page, 'Enter');
}
