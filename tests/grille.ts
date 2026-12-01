// Grille top 10 des jeux mobiles, mesurée dans un vrai navigateur, au doigt, sur téléphone couché (915 × 412)
// et sur un petit téléphone (640 × 360) :
// 1) accueil : un seul bouton d'action, plein, au moins 240 × 52 px, centré entre 72 et 79 % de la hauteur de la scène ;
// 2) au plus 2 touchers avant de jouer, premier geste fait en moins de 10 s ;
// 3) main fantôme : visible, ne prend aucun toucher, bouger puis frapper, puis disparue pour de bon (même après rechargement) ;
// 4) contrastes des textes mesurés sur l'image réelle (fond le plus clair sous chaque texte), cibles d'au moins 44 px ;
// 5) fin de plongée : éléments en file toutes les 300 ms, prochain cap en dernier, cause de la chute, relance en un toucher.
// Lancer : npm run grille   (SITE_DIR=dist pour la version construite)
import { chromium, devices } from 'playwright';
import type { CDPSession, Page } from 'playwright';
import sharp from 'sharp';
import { startServer } from './serveur.ts';
import { bilan, open, sleep, until } from './outils.ts';

const server = await startServer();
const BASE = `${server.base}index.html?graine=4`;
const B = bilan(), { check, fails } = B;

type Rgb = [number, number, number];
const lum = (c: Rgb) => { const f = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4); return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const ratio = (a: Rgb, b: Rgb) => { const [h, l] = [lum(a), lum(b)].sort((x, y) => y - x); return (h + 0.05) / (l + 0.05); };

/** Contraste de chaque texte visible d'un écran : couleur du texte (alpha composé) contre le fond le plus clair
 * mesuré sous lui sur une capture où les textes sont rendus transparents. Le logo (dégradé dessiné) est exclu. */
async function contrastes(page: Page, ov: string) {
  const els = await page.evaluate(ov => {
    const out: { txt: string; col: string; op: number; x: number; y: number; w: number; h: number }[] = [];
    document.querySelectorAll(`#${ov} *`).forEach(e => {
      if (!(e instanceof HTMLElement) || e.closest('.logo') || !e.offsetParent) return;
      if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent!.trim())) return;
      const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      let op = 1; for (let p: HTMLElement | null = e; p; p = p.parentElement) op *= +getComputedStyle(p).opacity;
      e.dataset.grille = '1';
      out.push({ txt: e.textContent!.trim().slice(0, 40), col: cs.color, op, x: r.x, y: r.y, w: r.width, h: r.height });
    });
    return out;
  }, ov);
  const tag = await page.addStyleTag({ content: `[data-grille],[data-grille] *{color:transparent!important;text-shadow:none!important}` });
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  const shot = sharp(await page.screenshot({ scale: 'css' }));
  const { width = 0, height = 0 } = await shot.metadata();
  const raw = await shot.removeAlpha().raw().toBuffer();
  await tag.evaluate(t => (t as Element).remove());
  await page.evaluate(() => document.querySelectorAll('[data-grille]').forEach(e => e.removeAttribute('data-grille')));
  return els.map(e => {
    const px: Rgb[] = [];
    for (let y = Math.max(0, Math.floor(e.y)); y < Math.min(height, e.y + e.h); y += 2)
      for (let x = Math.max(0, Math.floor(e.x)); x < Math.min(width, e.x + e.w); x += 2) { const o = (y * width + x) * 3; px.push([raw[o], raw[o + 1], raw[o + 2]]); }
    px.sort((a, b) => lum(b) - lum(a));
    // fond le plus clair, sans le liseré du cadre (même couleur que le texte) : 10e centile
    const bg = px[Math.floor(px.length * 0.1)] ?? [0, 0, 0];
    const m = (e.col.match(/[\d.]+/g) ?? []).map(Number), a = (m[3] ?? 1) * e.op;
    const fg: Rgb = [0, 1, 2].map(k => m[k] * a + bg[k] * (1 - a)) as Rgb;
    return { txt: e.txt, r: ratio(fg, bg) };
  });
}
/** Cibles visibles d'un écran plus petites que 44 × 44 px. */
const petites = (page: Page, sel: string) => page.evaluate(sel => [...document.querySelectorAll<HTMLElement>(sel)].filter(e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden')
  .map(e => { const r = e.getBoundingClientRect(); return `${e.id || e.className} ${Math.round(r.width)}×${Math.round(r.height)}`; })
  .filter(s => { const [w, h] = s.split(' ').pop()!.split('×').map(Number); return w < 44 || h < 44; }), sel);
/** Toucher réel (CDP) au centre d'un élément. */
async function toucher(page: Page, cdp: CDPSession, sel: string) {
  const b = (await page.locator(sel).boundingBox())!;
  const p = { x: b.x + b.width / 2, y: b.y + b.height / 2, id: 1, radiusX: 4, radiusY: 4, force: 1 };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] });
  await sleep(60);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
/** Attend la fin des animations d'entrée d'un écran (la CI est plus lente que la machine de dev). */
const animsFinies = (page: Page, sel: string) => until(page, sel => document.getAnimations().every(a => {
  const t = (a.effect as KeyframeEffect | null)?.target;
  return !(t instanceof Element && t.closest(sel)) || a.playState === 'finished';
}), sel, 8000);

const PROFILS = [
  { nom: 'téléphone couché 915 × 412', ctx: { ...devices['Pixel 7'], viewport: { width: 915, height: 412 } } },
  { nom: 'petit téléphone 640 × 360', ctx: { ...devices['Pixel 7'], viewport: { width: 640, height: 360 }, deviceScaleFactor: 2 } },
];

const browser = await chromium.launch();
try {
  for (const pr of PROFILS) {
    console.log(`▶ ${pr.nom}`);
    const t0 = Date.now();
    const { ctx, page, errors } = await open(browser, BASE, { ...pr.ctx, reducedMotion: 'no-preference' });
    const cdp = await ctx.newCDPSession(page);

    /* ---------- accueil ---------- */
    const m = await page.evaluate(() => {
      const st = document.getElementById('stage')!.getBoundingClientRect(), b = document.getElementById('bPlay')!.getBoundingClientRect();
      const btns = [...document.querySelectorAll<HTMLElement>('#oTitle button')].filter(e => e.offsetParent);
      const plein = (e: HTMLElement) => getComputedStyle(e).backgroundColor.replace(/\s/g, '') !== 'rgba(0,0,0,0)';
      return { w: b.width, h: b.height, centre: (b.y + b.height / 2 - st.y) / st.height, big: btns.filter(e => e.classList.contains('big')).length, pleins: btns.filter(plein).map(e => e.id), tactile: getComputedStyle(document.getElementById('touch')!).visibility };
    });
    check(m.w >= 240 && m.h >= 52, `JOUER : ${Math.round(m.w)} × ${Math.round(m.h)} px (au moins 240 × 52)`);
    check(m.centre >= .72 && m.centre <= .79, `JOUER centré à ${(m.centre * 100).toFixed(1)} % de la hauteur (entre 72 et 79 %)`);
    check(m.big === 1 && m.pleins.length === 1 && m.pleins[0] === 'bPlay', `un seul bouton d'action, plein (${m.pleins.join(', ')}) ; le reste est discret`);
    const pt = await petites(page, '#oTitle button');
    check(pt.length === 0, `accueil : cibles d'au moins 44 px ${pt.join(', ')}`);
    const ct = (await contrastes(page, 'oTitle')).filter(c => c.r < 4.5);
    check(ct.length === 0, `accueil : textes à 4,5:1 au moins sur le tableau peint ${ct.map(c => `« ${c.txt} » ${c.r.toFixed(2)}`).join(', ')}`);

    /* ---------- réglages : cibles ---------- */
    await toucher(page, cdp, '#bSetT');
    await until(page, () => document.getElementById('oSet')!.classList.contains('on'));
    const ps = await petites(page, '#oSet button, #oSet input');
    check(ps.length === 0, `réglages : curseurs et interrupteurs d'au moins 44 px ${ps.join(', ')}`);
    await toucher(page, cdp, '#bSetBack');
    await until(page, () => document.getElementById('oTitle')!.classList.contains('on'));
    check(m.tactile === 'hidden', 'accueil : pas de commandes de jeu sans effet sous le doigt');

    /* ---------- avant de jouer : un toucher ---------- */
    const t1 = Date.now();
    await toucher(page, cdp, '#bPlay');
    check(await until(page, () => window.__kev.game.state === 'play'), 'un seul toucher entre l\'accueil et la plongée (2 au plus)');

    /* ---------- main fantôme : bouger ---------- */
    check(await until(page, () => window.__kev.coach.step === 'bouger' && document.getElementById('guide')!.classList.contains('on')), 'la main fantôme montre où bouger');
    const g = await page.evaluate(() => {
      const el = document.getElementById('guide')!, h = el.querySelector('svg')!.getBoundingClientRect();
      const x = h.x + h.width / 2, y = h.y + h.height * .2, sous = document.elementFromPoint(x, y);
      return { pe: getComputedStyle(el).pointerEvents, pm: getComputedStyle(el.querySelector('svg')!).pointerEvents, travers: !!sous && !el.contains(sous), x, y, w: h.width, txt: document.getElementById('guideTxt')!.textContent };
    });
    check(g.pe === 'none' && g.pm === 'none' && g.travers, 'la main ne prend aucun toucher (le doigt passe à travers)');
    check(g.w >= 40 && /pouce/.test(g.txt ?? ''), `main visible (${Math.round(g.w)} px) et consigne « ${g.txt} »`);
    // le pouce se pose là où la main le montre et glisse : le joystick s'ouvre, le héros bouge
    const pt0 = { id: 7, x: g.x, y: g.y, radiusX: 4, radiusY: 4, force: 1 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt0] });
    for (let i = 1; i <= 6; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...pt0, x: g.x + i * 10, y: g.y - i * 3 }] }); await sleep(30); }
    const bouge = await until(page, () => window.__kev.coach.step === 'frapper', 6000);
    const dt = Date.now() - t0;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    check(bouge, `premier geste (bouger) au doigt, à travers la main`);
    check(dt < 10_000, `premier geste fait ${(dt / 1000).toFixed(1)} s après l'ouverture (moins de 10 s ; ${((Date.now() - t1) / 1000).toFixed(1)} s après JOUER)`);

    /* ---------- main fantôme : frapper, puis plus rien ---------- */
    const lame = await page.evaluate(() => { const el = document.getElementById('guide')!, b = document.getElementById('tAtk')!.getBoundingClientRect(), s = document.getElementById('stage')!.getBoundingClientRect(); return { gx: parseFloat(el.style.getPropertyValue('--gx')), cx: b.x + b.width / 2 - s.x, txt: document.getElementById('guideTxt')!.textContent }; });
    check(Math.abs(lame.gx - lame.cx) < 4 && /LAME/.test(lame.txt ?? ''), `puis la main désigne LAME (« ${lame.txt} »)`);
    await toucher(page, cdp, '#tAtk');
    check(await until(page, () => window.__kev.coach.step === null && !document.getElementById('guide')!.classList.contains('on')), 'après le premier coup, la main disparaît');
    check(await page.evaluate(() => JSON.parse(localStorage.getItem('kevrift.sauvegarde') || '{}').guide === true), 'le premier geste est retenu dans la sauvegarde (v3)');
    const pj = await petites(page, '#touch .tb');
    check(pj.length === 0, `en jeu : boutons tactiles d'au moins 44 px ${pj.join(', ')}`);

    /* ---------- fin de plongée : chute, file, relance ---------- */
    await page.evaluate(() => { const k = window.__kev; k.room.waveT = 1e9; k.spawners.length = 0; k.bullets.length = 0; k.P.inv = 0; k.P.dashT = 0; k.hurtPlayer(9999, k.P.x + 10, k.P.y); });
    check(await until(page, () => document.getElementById('oEnd')!.classList.contains('on'), 8000), 'chute : écran de fin');
    const fin = await page.evaluate(() => {
      const els = [...document.querySelectorAll<HTMLElement>('#oEnd .file')];
      return { ordre: els.map(e => e.id), delais: els.map(e => getComputedStyle(e).animationDelay), t: document.getElementById('endT')!.textContent, s: document.getElementById('endS')!.textContent, n: document.getElementById('endN')!.textContent, again: document.getElementById('bAgain')!.textContent };
    });
    check(fin.ordre.at(-1) === 'endN' && fin.delais.join(' ') === '0s 0.3s 0.6s 0.9s 1.2s', `éléments en file toutes les 300 ms, prochain cap en dernier (${fin.delais.join(' ')})`);
    check(/terrassé|tombé/.test(fin.s ?? '') && fin.again === 'REVANCHE', `échec court qui dit pourquoi : « ${fin.t} » / « ${fin.s} » / ${fin.again}`);
    check(/cap|record/.test(fin.n ?? ''), `prochain cap : « ${fin.n} »`);
    await animsFinies(page, '#oEnd');
    const cf = (await contrastes(page, 'oEnd')).filter(c => c.r < 4.5 && !c.txt.startsWith('Aucun pouvoir'));
    check(cf.length === 0, `fin : textes à 4,5:1 au moins ${cf.map(c => `« ${c.txt} » ${c.r.toFixed(2)}`).join(', ')}`);
    const pf = await petites(page, '#oEnd button');
    check(pf.length === 0, `fin : boutons d'au moins 44 px ${pf.join(', ')}`);
    await toucher(page, cdp, '#bAgain');
    check(await until(page, () => window.__kev.game.state === 'play'), 'relance en un toucher');
    check(await page.evaluate(() => window.__kev.coach.step === null && !document.getElementById('guide')!.classList.contains('on')), 'la main ne revient pas à la plongée suivante');

    /* ---------- rechargement : toujours pas de main ---------- */
    await page.reload();
    await page.waitForFunction(() => window.__kev && window.__kev.game.state === 'title');
    await toucher(page, cdp, '#bPlay');
    await until(page, () => window.__kev.game.state === 'play');
    await sleep(300);
    check(await page.evaluate(() => window.__kev.coach.step === null), 'après rechargement, la main ne revient pas');
    check(errors.length === 0, `aucune erreur dans la page ${errors.join(' | ')}`);
    await ctx.close();
  }
} finally {
  await browser.close();
  server.stop();
}
console.log(`\n${B.passed} vérifications réussies, ${fails.length} échec(s)`);
if (fails.length) process.exit(1);
