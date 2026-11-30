/**
 * Parcours complet de l'appli Android de KEVRIFT sur un vrai Android (émulateur de la CI ou
 * téléphone branché en USB) : installation, démarrage, polices embarquées, pont natif, paysage
 * imposé, aide et réglages, plongée (joystick et lame au doigt), bouton retour (aide, réglages,
 * plongée, pause, fin de plongée, titre), arrière-plan (pause au retour), cadence, sortie.
 *
 * Lancer : npm run mobile:test -- [chemin/vers/app.apk]
 * (APK de debug par défaut : il autorise l'inspection de la WebView par adb)
 */
import { spawn } from 'node:child_process';
import { createWriteStream, mkdirSync, readFileSync } from 'node:fs';
import { back, check, diag, finish, homeAndBack, inForeground, launch, measureFps, MIN_FPS, rotate, screenPoint, sh, shot, sleep, tapOn, until, VERSION } from './android-kit.mjs';

const APK = process.argv[2] || 'android/app/build/outputs/apk/debug/app-debug.apk';
const heros = (page) => page.evaluate(() => ({ x: window.__kev.P.x, y: window.__kev.P.y }));

// Prédicats exécutés dans la page : ils ne dépendent que de leur argument.
/** Fenêtre `id` affichée (oTitle, oHelp, oSet, oPause, oEnd), ou aucune si null. */
const fenetre = (id) => { const on = document.querySelector('.ov.on'); return id === null ? !on : on?.id === id; };
/** Plongée en cours, sans fenêtre. */
const enJeu = () => window.__kev.game.state === 'play' && !document.querySelector('.ov.on');

/** Toucher, puis attente du résultat ; sur l'émulateur lent un toucher se perd parfois : on réessaie. */
async function toucherVers(page, sel, libelle, fn, arg = null) {
  for (let essai = 1; essai <= 3; essai++) {
    if (sel.startsWith('text=') || (await page.evaluate((s) => !!document.querySelector(s), sel))) await tapOn(page, sel);
    if (await page.waitForFunction(fn, arg, { timeout: 8000 }).then(() => true, () => false)) return check(true, libelle);
    console.log(`      essai ${essai} : ${libelle} pas encore là`);
  }
  await diag(libelle);
  return check(false, libelle);
}

/** Bouton retour, puis attente de l'état attendu. */
async function retourVers(page, libelle, fn, arg = null) {
  await back();
  if (await until(page, libelle, fn, 8000, arg)) check(true, libelle);
  else await diag(libelle);
}

// Journal d'Android en continu dans un fichier : il reste lisible même si l'émulateur s'arrête net.
mkdirSync('e2e/out', { recursive: true });
const journal = createWriteStream('e2e/out/logcat-continu.txt');
const logcat = spawn('adb', ['logcat', '-v', 'time'], { stdio: ['ignore', 'pipe', 'ignore'] });
logcat.stdout.pipe(journal);
const finJournal = () => {
  logcat.kill();
  const lignes = readFileSync('e2e/out/logcat-continu.txt', 'utf8').split('\n');
  const utiles = lignes.filter((l) => /chromium|WebView|renderer|lowmem|lmkd|kill|crash|SIGSEGV|OOM|ActivityManager|Capacitor|AndroidRuntime|DEBUG|libc|GL/i.test(l));
  console.log(`      journal continu (${lignes.length} lignes), dernières lignes utiles :\n${utiles.slice(-60).map((l) => '      | ' + l.trim()).join('\n')}`);
};

let error = null;
try {
  const t0 = Date.now();
  const page = await launch(APK);
  await until(page, 'le jeu démarre', () => !!window.__kev && window.__kev.game.state === 'title' && document.querySelector('#oTitle.on') !== null, 120000);
  check(true, `appli ouverte et écran titre affiché en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  // Pas de démo de l'écran titre pendant le parcours (elle se lance après un moment sans toucher l'écran).
  await page.evaluate(() => { window.__kev.demo.delay = 0; });
  await page.evaluate(() => Promise.all(["700 20px 'Chakra Petch'", '900 20px Unbounded'].map((f) => document.fonts.load(f))).then(() => document.fonts.ready)).catch(() => {});
  check(
    await page.evaluate(() => ['Chakra Petch', 'Unbounded'].every((n) => [...document.fonts].some((f) => f.family.replace(/["']/g, '') === n && f.status === 'loaded'))),
    'polices embarquées chargées (hors ligne)',
  );
  check(await page.evaluate(() => window.Capacitor?.isNativePlatform() && document.documentElement.classList.contains('natif')), 'pont natif Capacitor actif');
  check((await sh('logcat -d -s Capacitor/Console:*')).includes(`KEVRIFT natif prêt v${VERSION}`), `plugin App branché (journal : « natif prêt v${VERSION} »)`);
  const ecran = await page.evaluate(() => ({ w: innerWidth, h: innerHeight, overflow: document.documentElement.scrollWidth > innerWidth + 1 }));
  check(ecran.w > ecran.h && !ecran.overflow, `paysage imposé, sans débordement (${JSON.stringify(ecran)})`);
  await shot('1-titre');

  // Aide et réglages au doigt ; le retour revient au titre.
  await toucherVers(page, '#bHelp', 'aide au toucher', fenetre, 'oHelp');
  await retourVers(page, "retour depuis l'aide : titre", fenetre, 'oTitle');
  await toucherVers(page, '#bSetT', 'réglages au toucher', fenetre, 'oSet');
  await retourVers(page, 'retour depuis les réglages : titre', fenetre, 'oTitle');

  // Plongée : commandes tactiles, joystick, lame.
  await toucherVers(page, '#bPlay', 'plongée lancée au toucher', enJeu);
  await sleep(1500);
  check(await page.evaluate(() => document.getElementById('touch').classList.contains('on')), 'commandes tactiles affichées (joystick et boutons)');
  await shot('2-plongee');
  const p0 = await heros(page);
  let d = 0;
  for (let essai = 1; essai <= 3 && d < 20; essai++) {
    const z = await page.evaluate((k) => ({ x: innerWidth * 0.2, y: innerHeight * 0.6, dx: k % 2 ? 80 : -80 }), essai);
    const a = await screenPoint(page, z.x, z.y);
    const b = await screenPoint(page, z.x + z.dx, z.y);
    await sh(`input swipe ${a.x} ${a.y} ${b.x} ${b.y} 2000`);
    await sleep(300);
    const p1 = await heros(page);
    d = Math.hypot(p1.x - p0.x, p1.y - p0.y);
  }
  if (!check(d >= 20, `joystick tactile : le héros se déplace de ${d.toFixed(0)} unités`)) await diag('joystick');
  let lame = false;
  for (let essai = 1; essai <= 3 && !lame; essai++) {
    await tapOn(page, '#tAtk', { holdMs: 400, background: true });
    lame = await until(page, 'coup de lame', () => window.__kev.slashes.length > 0, 3000);
  }
  if (!check(lame, 'bouton LAME : coup de lame au doigt')) await diag('lame');

  const fps = await measureFps(page);
  const dpr = await page.evaluate(() => window.__kev.view.dpr);
  check(fps >= MIN_FPS, `cadence en plongée : ${fps.toFixed(0)} images/s, résolution ×${dpr} (minimum ${MIN_FPS} sur l'émulateur)`);

  // Bouton retour en plongée : pause ; une deuxième fois : la plongée reprend.
  await retourVers(page, "retour en plongée : pause (l'appli ne se ferme pas)", fenetre, 'oPause');
  await shot('3-pause');
  await retourVers(page, 'retour sur la pause : la plongée reprend', enJeu);

  // Arrière-plan (bouton accueil) : la plongée attend en pause au retour.
  await homeAndBack();
  await sleep(1500);
  const etat = await page.evaluate(() => window.__kev.game.state);
  if (!check(etat === 'pause', `après un passage en arrière-plan : plongée en pause (${etat})`)) await diag('après accueil');
  if (etat !== 'pause') await back();

  // Téléphone tenu à la verticale : l'appli reste en paysage, menu de pause entier, sans invite à tourner.
  await rotate(page, 0);
  const tenue = await page.evaluate(() => {
    const inside = (el) => { const r = el?.getBoundingClientRect(); return !!r && r.width > 0 && r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1; };
    const btns = [...document.querySelectorAll('#oPause button')];
    return { w: innerWidth, h: innerHeight, landscape: innerWidth > innerHeight, invite: getComputedStyle(document.getElementById('rot')).display !== 'none', menu: btns.length >= 4 && btns.every(inside) };
  });
  check(tenue.landscape && !tenue.invite && tenue.menu, `téléphone à la verticale : toujours en paysage, menu de pause entier (${JSON.stringify(tenue)})`);
  await shot('4-pause-tenue');

  // « Abandonner » au doigt : fin de plongée ; retour : le titre ; retour : l'appli se ferme.
  await toucherVers(page, '#bQuit', '« Abandonner » au doigt : fin de plongée', fenetre, 'oEnd');
  await shot('5-fin');
  await retourVers(page, 'retour sur la fin de plongée : titre', fenetre, 'oTitle');
  check(await page.evaluate(() => (localStorage.getItem('kevrift.sauvegarde') || '').match(/"runs":[1-9]/) !== null), 'plongée enregistrée dans la sauvegarde');
  await sleep(800);
  await back();
  await sleep(2500);
  if (!check(!(await inForeground()), "retour depuis le titre : l'appli se ferme")) await diag('retour au titre');
  logcat.kill();
} catch (err) {
  error = err;
  finJournal();
}
await finish(error);
