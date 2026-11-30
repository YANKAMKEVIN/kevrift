// Outils communs aux tests unitaires : on joue avec les vraies règles (src/), sans navigateur.
import { etat, game, fx, keys, pressed } from '../../src/sim/state.ts';
import { newRun, openPortals, rollUps, takeUp } from '../../src/sim/rooms.ts';
import { hitEnemy } from '../../src/sim/combat.ts';
import { update } from '../../src/sim/update.ts';
import { seed } from '../../src/sim/math.ts';

export { etat, game, fx, keys, pressed };
export const DT = 1 / 60;

/** localStorage en mémoire. */
export function memStore(init: Record<string, string> = {}) {
  const m = new Map<string, string>(Object.entries(init));
  const store = {
    getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, String(v)); }, removeItem: (k: string) => { m.delete(k); },
    clear: () => m.clear(), key: (i: number) => [...m.keys()][i] ?? null, get length() { return m.size; }, m,
  };
  return store satisfies Storage;
}
/** Faux stockage qui échoue (Safari privé, quota plein…) : chaque méthode non fournie lève une erreur. */
export function brokenStore(over: Partial<Storage> = {}): Storage {
  const no = () => { throw new Error('stockage refusé'); };
  return { getItem: no, setItem: no, removeItem: no, clear: no, key: no, length: 0, ...over };
}

/** Issue de la plongée vue par wireUi (undefined tant qu'elle n'est pas finie). */
export const outcome: { ended?: boolean } = {};

/** Branche l'interface comme le ferait ui.js : on prend la première carte, on quitte le marchand. */
export function wireUi(log: string[] = []) {
  delete outcome.ended;
  Object.assign(fx, {
    overlay() {}, roomLoaded() {},
    choice() { const u = rollUps(3, etat.room.type === 'defi')[0]; if (u) { takeUp(u); log.push(u.id); } openPortals(); },
    shop() { openPortals(); },
    end(won: boolean) { log.push(won ? 'VICTOIRE' : 'DEFAITE'); outcome.ended = won; },
  });
  return log;
}

/** Nouvelle plongée à graine fixe. */
export function start(n = 1) { seed(n); for (const k in keys) keys[k] = false; newRun(); }

/** Avance de n images de jeu (sans manette). */
export function run(n: number) { for (let i = 0; i < n && game.state === 'play'; i++) update(DT, null); }

/** Plongée complète « assistée » : le héros est invulnérable et chaque ennemi présent prend un coup fatal,
 * mais tout le reste (vagues, salles, portails, transitions, boss et ses phases, récompenses) suit les vraies règles.
 * Renvoie le journal : types de salles traversées, pouvoirs pris, fin. */
export function assistedRun(seedN = 1, maxFrames = 60 * 60 * 20) {
  const log = wireUi([]);
  start(seedN);
  const rooms = [etat.room.type];
  let lastRoom = etat.room;
  for (let f = 0; f < maxFrames; f++) {
    if (outcome.ended !== undefined) break;
    etat.P.hp = etat.S.maxHp; etat.P.inv = 1;
    for (const e of etat.enemies) if (!e.dead && !(e.spawnT > 0)) hitEnemy(e, 5000, 0, 0, { quiet: true });
    if (etat.room.type === 'shop' && etat.room.obj && !etat.room.obj.used) { etat.P.x = etat.room.obj.x; etat.P.y = etat.room.obj.y + 40; }
    else if (etat.portals.length && !game.trans) {
      const p = etat.portals.find(q => q.type === 'combat') || etat.portals[0];
      etat.P.x = p.x; etat.P.y = p.y;
    }
    update(DT, null);
    if (etat.room !== lastRoom) { lastRoom = etat.room; rooms.push(etat.room.type); }
  }
  return { log, rooms };
}
