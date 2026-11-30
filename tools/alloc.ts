// Mémoire allouée par image de simulation (sans navigateur), pendant de vraies plongées jouées par le bot.
//   npm run alloc                 3 plongées gardées, 4 minutes de jeu chacune
//   npm run alloc -- --graines 5  5 plongées
// Seule l'image de simulation (update) est mesurée, pas le bot qui choisit les commandes.
// Les images pendant lesquelles le ramasse-miettes passe (mémoire en baisse) sont écartées.
// Garde-fou : tests/unit/alloc.test.ts.
import { pathToFileURL } from 'node:url';
import { BOT_DT, clearInputs, createPilot } from '../src/sim/bot.ts';
import type { Pilot } from '../src/sim/bot.ts';
import { seed } from '../src/sim/math.ts';
import { etat, fx, game } from '../src/sim/state.ts';
import { newRun } from '../src/sim/rooms.ts';
import { update } from '../src/sim/update.ts';

/** Résultat d'une mesure : octets alloués en moyenne par image de simulation. */
export interface AllocMesure { images: number; octetsParImage: number }

/** Joue `graines` plongées gardées (PV remis au maximum) de `images` images au plus,
 * et mesure la mémoire allouée par update() après `chauffe` images (le temps que le moteur optimise). */
export function mesurerAllocation(graines = 3, images = 60 * 60 * 4, chauffe = 60 * 20): AllocMesure {
  const used = () => process.memoryUsage().heapUsed;
  // coût de la mesure elle-même
  let cal = 0, nc = 0;
  for (let i = 0; i < 20000; i++) { const a = used(), b = used(); if (b >= a) { cal += b - a; nc++; } }
  const overhead = cal / nc;
  let pilot: Pilot | null = null, ended = false, total = 0, n = 0;
  const saved = { ...fx };
  Object.assign(fx, { overlay() {}, roomLoaded() {}, choice() { pilot!.choice(); }, shop() { pilot!.shop(); }, end() { ended = true; game.state = 'over'; } });
  try {
    for (let s = 1; s <= graines; s++) {
      seed(s); clearInputs(); newRun(); pilot = createPilot(s); ended = false;
      for (let f = 0; f < images && !ended; f++) {
        etat.P.hp = etat.S.maxHp;
        pilot.step();
        const a = used(); update(BOT_DT, null); const b = used();
        if (f >= chauffe && b >= a) { total += Math.max(0, b - a - overhead); n++; }
      }
    }
  } finally { Object.assign(fx, saved); clearInputs(); }
  return { images: n, octetsParImage: n ? total / n : 0 };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const i = process.argv.indexOf('--graines'), g = i < 0 ? 3 : Number(process.argv[i + 1]);
  const m = mesurerAllocation(g);
  console.log(`${m.images} images mesurées · ${(m.octetsParImage / 1024).toFixed(2)} Ko alloués par image de simulation`);
}
