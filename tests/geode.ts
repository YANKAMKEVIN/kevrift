// Habillage « Géode » dans un vrai navigateur (Chromium), sur ordinateur et sur téléphone couché :
// 1) chaque bouton, interrupteur, carte et panneau est un éclat taillé (contour en polygone, facettes sans texte ni focus),
//    et son centre reçoit bien le doigt ;
// 2) aucun coin arrondi dans les écrans ; le titre est en Syne, embarquée ; rien ne déborde de la scène ni de la paroi ;
// 3) une taille est stable d'un chargement à l'autre (captures de référence) et différente d'un bouton à l'autre ;
// 4) le reflet : une facette s'allume au focus ; au repos il glisse (animation), sauf si l'on demande moins de mouvement ;
// 5) un texte changé par le jeu (REVANCHE, OUI / NON) ne détruit pas les facettes.
// Lancer : npm run geode   (SITE_DIR=dist pour la version construite)
import { chromium, devices } from 'playwright';
import type { Page } from 'playwright';
import { startServer } from './serveur.ts';
import { bilan, open, until } from './outils.ts';

const server = await startServer();
const BASE = `${server.base}index.html?graine=4&demo=0`;
const B = bilan(), { check, fails } = B;

/** Éclats visibles d'un écran qui ne sont pas bien taillés (liste vide = tout va bien). */
const malTailles = (page: Page, sel: string) => page.evaluate(sel => [...document.querySelectorAll<HTMLElement>(sel)].filter(e => e.offsetParent).filter(e => {
  const s = e.querySelector(':scope > svg.taille'), r = e.getBoundingClientRect();
  // le centre de l'éclat reçoit bien le doigt (ni la dalle ni les facettes ne passent devant)
  const dessus = getComputedStyle(e).visibility === 'hidden' || e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
  return !dessus || !e.classList.contains('eclat') || !/^polygon\(/.test(e.style.clipPath) || !s || s.getAttribute('aria-hidden') !== 'true'
    || s.querySelectorAll('polygon.f').length < 7 || s.querySelectorAll('polygon.table').length !== 1 || (s.textContent ?? '') !== '';
}).map(e => e.id || e.className), sel);
/** Éléments visibles d'un écran avec un coin arrondi. */
const arrondis = (page: Page, sel: string) => page.evaluate(sel => [...document.querySelectorAll<HTMLElement>(`${sel}, ${sel} *`)].filter(e => e.offsetParent)
  .filter(e => getComputedStyle(e).borderRadius.split(' ').some(v => parseFloat(v) > 0)).map(e => e.id || e.className || e.tagName), sel);
/** Éléments visibles d'un écran qui dépassent de la scène. */
const debords = (page: Page, sel: string) => page.evaluate(sel => {
  const st = document.getElementById('stage')!.getBoundingClientRect();
  return [...document.querySelectorAll<HTMLElement>(`${sel} *`)].filter(e => e.offsetParent && !e.closest('svg') && !e.classList.contains('druse')).filter(e => {
    const r = e.getBoundingClientRect();
    return r.width > 0 && (r.left < st.left - 1 || r.right > st.right + 1 || r.top < st.top - 1 || r.bottom > st.bottom + 1);
  }).map(e => e.id || e.className || e.tagName);
}, sel);
const ouvert = (page: Page, id: string) => until(page, id => document.getElementById(id)!.classList.contains('on'), id);
const clic = (page: Page, id: string) => page.evaluate(id => document.getElementById(id)!.click(), id);
const coupe = (page: Page, id: string) => page.evaluate(id => document.getElementById(id)!.style.clipPath, id);

const PROFILS = [
  { nom: 'ordinateur 1280 × 720', ctx: { viewport: { width: 1280, height: 720 } } },
  { nom: 'téléphone couché 915 × 412', ctx: { ...devices['Pixel 7'], viewport: { width: 915, height: 412 } } },
  { nom: 'petit téléphone 640 × 360', ctx: { ...devices['Pixel 7'], viewport: { width: 640, height: 360 } } },
];

const browser = await chromium.launch();
try {
  for (const pr of PROFILS) {
    console.log(`▶ ${pr.nom}`);
    const { ctx, page, errors } = await open(browser, BASE, { ...pr.ctx, reducedMotion: 'no-preference' });
    await page.evaluate(() => document.fonts.ready);

    /* ---------- accueil ---------- */
    let m = await malTailles(page, '#oTitle button');
    check(m.length === 0 && await page.locator('#oTitle button').count() === 3, `accueil : trois boutons taillés en éclats ${m.join(', ')}`);
    check(await page.locator('#bPlay').innerText() === 'FENDRE', 'le verbe du jeu : FENDRE');
    const titre = await page.evaluate(() => {
      const l = document.querySelector<HTMLElement>('.logo')!, p = document.querySelector<HTMLElement>('.paroi')!.getBoundingClientRect(), r = l.getBoundingClientRect();
      const dans = (e: Element) => { const b = e.getBoundingClientRect(); return b.left >= p.left && b.right <= p.right + 1; };
      return {
        police: getComputedStyle(l).fontFamily, chargee: document.fonts.check('800 40px Syne'), nom: l.getAttribute('aria-label'),
        logoDans: [...l.children].every(dans) && r.top >= p.top, boutonsDans: [...document.querySelectorAll('#oTitle button')].every(dans),
        druse: document.querySelectorAll('.paroi > svg.druse polygon').length, centre: (r.left + r.right) / 2 / document.getElementById('stage')!.getBoundingClientRect().width,
        // les blocs de la paroi s'empilent sans se chevaucher : lettrage, récit, bouton principal, boutons discrets
        pile: ['.logo', '.paroi .sub', '#bPlay', '#bHelp'].map(s => document.querySelector(s)!.getBoundingClientRect()).every((b, i, t) => i === 0 || b.top >= t[i - 1].bottom - 1),
      };
    });
    check(/Syne/.test(titre.police) && titre.chargee, `lettrage en Syne, police embarquée chargée (${titre.police})`);
    check(titre.nom === 'KEVRIFT', 'le titre sur deux lignes se lit toujours « KEVRIFT »');
    check(titre.logoDans && titre.boutonsDans && titre.pile, 'accueil : lettrage et boutons tiennent dans la paroi, sans se chevaucher');
    check(titre.centre < .4, `le titre n'est plus centré sur l'affiche (centre à ${(titre.centre * 100).toFixed(0)} % de la largeur)`);
    check(titre.druse === 30, `druse : 15 pointes à deux facettes au bord de la paroi (${titre.druse} facettes)`);
    let a = await arrondis(page, '#oTitle'), d = await debords(page, '#oTitle');
    check(a.length === 0, `accueil : aucun coin arrondi ${a.join(', ')}`);
    check(d.length === 0, `accueil : rien ne dépasse de la scène ${d.join(', ')}`);
    const coupes = [await coupe(page, 'bPlay'), await coupe(page, 'bHelp'), await coupe(page, 'bSetT')];
    check(new Set(coupes).size === 3, 'chaque bouton a sa propre taille');

    /* ---------- reflet : au focus, au repos ---------- */
    const facette = () => page.evaluate(() => { const f = document.querySelector('#bHelp .taille .t4') ?? document.querySelector('#bHelp .taille .t3')!; return getComputedStyle(f).fill; });
    const avant = await facette();
    await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
    await until(page, () => document.activeElement?.id === 'bHelp');
    await page.waitForTimeout(250);
    check(avant !== await facette(), `au focus, une facette s'allume (${avant} -> ${await facette()})`);
    const anim = () => page.evaluate(() => ({ bouton: getComputedStyle(document.querySelector('#bPlay .taille .f')!).animationName, druse: getComputedStyle(document.querySelector('.druse .cr.claire')!).animationName }));
    let an = await anim();
    check(an.bouton === 'reflet' && an.druse === 'reflet', `au repos, le reflet glisse sur la druse puis sur le bouton (${an.bouton}, ${an.druse})`);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    an = await anim();
    check(an.bouton === 'none' && an.druse === 'none', 'mouvement réduit demandé : plus de reflet animé');
    await page.emulateMedia({ reducedMotion: 'no-preference' });

    /* ---------- aide et réglages ---------- */
    await clic(page, 'bHelp'); await ouvert(page, 'oHelp');
    m = await malTailles(page, '#oHelp button, #oHelp .help > div'); a = await arrondis(page, '#oHelp'); d = await debords(page, '#oHelp');
    check(m.length === 0 && a.length === 0 && d.length === 0, `aide : panneaux et bouton taillés, sans arrondi ni débordement ${[...m, ...a, ...d].join(', ')}`);
    await clic(page, 'bHelpBack'); await ouvert(page, 'oTitle');
    await clic(page, 'bSetT'); await ouvert(page, 'oSet');
    m = await malTailles(page, '#oSet button'); a = await arrondis(page, '#oSet'); d = await debords(page, '#oSet');
    check(m.length === 0 && a.length === 0 && d.length === 0, `réglages : gemmes et bouton taillés, sans arrondi ni débordement ${[...m, ...a, ...d].join(', ')}`);
    const c0 = await coupe(page, 'tgShake');
    await clic(page, 'tgShake');
    const tg = await page.evaluate(() => { const e = document.getElementById('tgShake')!; return { txt: e.innerText.trim(), svg: e.querySelectorAll(':scope > svg.taille').length, presse: e.getAttribute('aria-pressed') }; });
    check(tg.txt === 'NON' && tg.svg === 1 && tg.presse === 'false' && c0 === await coupe(page, 'tgShake'), `interrupteur basculé : NON, facettes intactes, état annoncé (${JSON.stringify(tg)})`);
    await clic(page, 'tgShake');
    await clic(page, 'bSetBack'); await ouvert(page, 'oTitle');

    /* ---------- plongée : commandes tactiles, cartes, pause, fin ---------- */
    await clic(page, 'bPlay');
    await until(page, () => window.__kev.game.state === 'play');
    await page.evaluate(() => { const k = window.__kev; k.room.waveT = 1e9; k.enemies.length = 0; k.spawners.length = 0; k.bullets.length = 0; setInterval(() => { k.P.hp = k.S.maxHp; k.P.inv = 5; }, 20); });
    m = await malTailles(page, '#touch .tb');
    const tb = await page.evaluate(() => ({ pe: getComputedStyle(document.querySelector('#tAtk .taille')!).pointerEvents, pos: getComputedStyle(document.getElementById('tAtk')!).position }));
    check(m.length === 0 && tb.pe === 'none' && tb.pos === 'absolute', `commandes tactiles taillées en gemmes, à leur place, facettes transparentes au doigt ${m.join(', ')}`);
    await page.evaluate(() => { window.__kev.seed(3); window.__kev.room.cleared = true; });
    await ouvert(page, 'oChoice');
    await until(page, () => document.querySelectorAll('#cards .card').length > 0);
    m = await malTailles(page, '#cards .card'); a = await arrondis(page, '#oChoice'); d = await debords(page, '#oChoice');
    check(m.length === 0 && a.length === 0 && d.length === 0, `cartes de pouvoir : cristaux taillés, sans arrondi ni débordement ${[...m, ...a, ...d].join(', ')}`);
    const carte = await page.evaluate(() => { const c = document.querySelector<HTMLElement>('#cards .card')!; return { ic: c.querySelectorAll('svg.ic').length, nom: c.querySelector('b')!.textContent!.length }; });
    check(carte.ic === 1 && carte.nom > 0, 'une carte garde son icône et son nom sous les facettes');
    await page.evaluate(() => document.querySelector<HTMLElement>('#cards .card')!.click());
    await until(page, () => window.__kev.game.state === 'play');
    await page.keyboard.press('Escape');
    await ouvert(page, 'oPause');
    m = await malTailles(page, '#oPause button'); a = await arrondis(page, '#oPause'); d = await debords(page, '#oPause');
    check(m.length === 0 && a.length === 0 && d.length === 0, `pause : boutons taillés, sans arrondi ni débordement ${[...m, ...a, ...d].join(', ')}`);
    await clic(page, 'bQuit'); await ouvert(page, 'oEnd');
    m = await malTailles(page, '#oEnd button'); a = await arrondis(page, '#oEnd'); d = await debords(page, '#oEnd');
    check(m.length === 0 && a.length === 0 && d.length === 0, `fin : boutons taillés, sans arrondi ni débordement ${[...m, ...a, ...d].join(', ')}`);
    const fin = await page.evaluate(() => { const b = document.getElementById('bAgain')!; return { txt: b.textContent!.trim(), svg: b.querySelectorAll(':scope > svg.taille').length }; });
    check(fin.txt === 'REJOUER' && fin.svg === 1, `fin : le libellé change sans détruire les facettes (${JSON.stringify(fin)})`);

    /* ---------- stable d'un chargement à l'autre ---------- */
    await page.reload();
    await page.waitForFunction(() => window.__kev && window.__kev.game.state === 'title');
    check(coupes.join() === [await coupe(page, 'bPlay'), await coupe(page, 'bHelp'), await coupe(page, 'bSetT')].join(), 'après rechargement : les mêmes tailles (captures stables)');
    check(errors.length === 0, `aucune erreur dans la page ${errors.join(' | ')}`);
    await ctx.close();
  }
} finally {
  await browser.close();
  server.stop();
}
console.log(`\n${B.passed} vérifications réussies, ${fails.length} échec(s)`);
if (fails.length) process.exit(1);
