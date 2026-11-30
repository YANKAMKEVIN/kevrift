// Captures de référence des écrans (menus en surimpression), sur ordinateur et sur téléphone couché.
// Le canevas animé (titre, arène) est caché : seuls les écrans en DOM sont comparés, sur fond noir.
// Tout ce qui varie est figé : graine du hasard, temps et scores de fin, pouvoirs, souris hors de l'image,
// polices embarquées attendues, animations coupées. Régénérer après un changement visuel VOULU :
//   npm run build && npx playwright test --update-snapshots   (puis relire tests/captures/images/)
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

const HIDE = '#cv{visibility:hidden!important} *,*::before,*::after{transition:none!important;animation:none!important}';

/** Ouvre le jeu à graine fixe, attend les polices, cache le canevas ; au doigt, passe en mode tactile. */
async function ouvrir(page: Page, touch: boolean) {
  await page.goto('index.html?graine=7');
  await page.waitForFunction(() => window.__kev && window.__kev.game.state === 'title');
  await page.addStyleTag({ content: HIDE });
  if (touch) await page.locator('#ver').tap(); // premier toucher : le jeu passe en mode tactile
  await page.mouse.move(0, 0);
}
/** Attend que l'écran soit stable : focus posé par le jeu, polices chargées, deux images affichées. */
async function stable(page: Page, focus?: string) {
  if (focus) await page.waitForFunction(id => document.activeElement?.id === id || document.activeElement?.matches(id), focus);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
}
/** Plongée figée : plus de vagues ni d'ennemis, héros invulnérable, pouvoirs et éclats connus. */
async function plongee(page: Page) {
  await page.evaluate(() => (document.getElementById('bPlay') as HTMLElement).click());
  await page.waitForFunction(() => window.__kev.game.state === 'play');
  await page.evaluate(() => {
    const k = window.__kev; k.room.waveT = 1e9; k.enemies.length = 0; k.spawners.length = 0; k.bullets.length = 0;
    setInterval(() => { k.P.hp = k.S.maxHp; k.P.inv = 5; }, 20);
    k.game.taken = { lame: 2, orbite: 1, vampire: 1 }; k.game.shards = 135;
  });
}

test.describe('écrans', () => {
  test('titre', async ({ page, hasTouch }) => {
    await ouvrir(page, hasTouch); await stable(page);
    await expect(page).toHaveScreenshot('titre.png');
  });
  test('comment jouer', async ({ page, hasTouch }) => {
    await ouvrir(page, hasTouch);
    await page.evaluate(() => (document.getElementById('bHelp') as HTMLElement).click());
    await stable(page, 'bHelpBack');
    await expect(page).toHaveScreenshot('aide.png');
  });
  test('réglages', async ({ page, hasTouch }) => {
    await ouvrir(page, hasTouch);
    await page.evaluate(() => (document.getElementById('bSetT') as HTMLElement).click());
    await stable(page, 'bSetBack');
    await expect(page).toHaveScreenshot('reglages.png');
  });
  test('pause', async ({ page, hasTouch }) => {
    await ouvrir(page, hasTouch); await plongee(page);
    await page.keyboard.press('Escape');
    await stable(page, 'bResume');
    await expect(page).toHaveScreenshot('pause.png');
  });
  test('cartes de pouvoir', async ({ page, hasTouch }) => {
    await ouvrir(page, hasTouch); await plongee(page);
    await page.evaluate(() => { window.__kev.seed(3); window.__kev.room.cleared = true; });
    await page.waitForFunction(() => document.getElementById('oChoice')!.classList.contains('on'));
    await stable(page, '#cards .card');
    await expect(page).toHaveScreenshot('cartes.png');
  });
  test('marchand', async ({ page, hasTouch }) => {
    await ouvrir(page, hasTouch); await plongee(page);
    await page.evaluate(() => { const k = window.__kev; k.seed(5); k.advance('shop'); const o = k.room.obj!; k.P.x = o.x; k.P.y = o.y + 30; });
    await page.waitForFunction(() => !!document.getElementById('bLeave'));
    await stable(page, '#cards .card');
    await expect(page).toHaveScreenshot('marchand.png');
  });
  test('fin de plongée', async ({ page, hasTouch }) => {
    await ouvrir(page, hasTouch); await plongee(page);
    await page.evaluate(() => { const g = window.__kev.game; g.runT = 254.4; g.kills = 37; g.dealt = 4821.6; g.roomsDone = 3; });
    await page.evaluate(() => { window.__kev.roomNum = 3; });
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__kev.game.state === 'pause');
    await page.evaluate(() => (document.getElementById('bQuit') as HTMLElement).click());
    await stable(page, 'bAgain');
    await expect(page).toHaveScreenshot('fin.png');
  });
});
