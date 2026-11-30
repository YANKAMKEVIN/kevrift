// Captures de référence (npm run captures) : les écrans du jeu comparés image par image avec @playwright/test.
// Sert la version construite (dist/, npm run build avant) sur un port libre tiré entre 5200 et 5999
// (machine partagée : jamais de serveur existant réutilisé).
import { defineConfig, devices } from '@playwright/test';

// le port est tiré une fois par le processus principal ; les processus de test en héritent par l'environnement
process.env.PW_PORT ||= String(5200 + Math.floor(Math.random() * 800));
const PORT = Number(process.env.PW_PORT);

export default defineConfig({
  testDir: 'tests/captures',
  snapshotPathTemplate: '{testDir}/images/{arg}-{projectName}{ext}',
  timeout: 60_000,
  workers: 2,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never', outputFolder: 'test-results/captures-rapport' }]] : 'list',
  outputDir: 'test-results/captures',
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.002, animations: 'disabled', caret: 'hide' } },
  use: {
    baseURL: `http://127.0.0.1:${PORT}/`,
    trace: 'off',
    // rendu des polices identique d'une machine à l'autre
    launchOptions: { args: ['--font-render-hinting=none', '--disable-lcd-text'] },
  },
  projects: [
    { name: 'bureau', use: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 } },
    { name: 'mobile', use: { ...devices['Pixel 7'], viewport: { width: 915, height: 412 }, deviceScaleFactor: 1 } },
  ],
  webServer: {
    command: `python3 -m http.server ${PORT} --bind 127.0.0.1 --directory dist`,
    url: `http://127.0.0.1:${PORT}/index.html`,
    reuseExistingServer: false,
    stdout: 'ignore', stderr: 'ignore',
    timeout: 30_000,
  },
});
