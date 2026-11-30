/** Chemin du bot autour des murs : une grille de cases de 16 px, un parcours en largeur depuis la
 * destination (portail, ennemi…), puis la direction de la case voisine la plus proche du but.
 * Utilisé seulement quand la ligne droite est bouchée par un mur (renfoncements, passages trop étroits).
 * Tableaux réservés une fois : aucune allocation par image. */
import { H, W } from '../config.ts';
import { solidAt } from './rooms.ts';
import { etat } from './state.ts';
import type { Room } from './state.ts';

const CELL = 16, GW = Math.ceil(W / CELL), GH = Math.ceil(H / CELL), N = GW * GH;
const free = new Uint8Array(N), dist = new Int16Array(N), queue = new Int32Array(N);
let gridRoom: Room | null = null, gridR = 0, fieldCell = -1, fieldRoom: Room | null = null;
/** Direction trouvée par pathDir (réutilisée). */
export const way = { x: 0, y: 0 };

/** Cases où le centre du héros (rayon r) peut se tenir, recalculées à chaque nouvelle salle. */
function buildGrid(r: number) {
  gridRoom = etat.room; gridR = r; fieldCell = -1;
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) free[j * GW + i] = solidAt(i * CELL + CELL / 2, j * CELL + CELL / 2, r + 5) ? 0 : 1;
}
const cellOf = (x: number, y: number) => Math.min(GH - 1, Math.max(0, Math.floor(y / CELL))) * GW + Math.min(GW - 1, Math.max(0, Math.floor(x / CELL)));

/** Distances (en cases) de chaque case libre à la case de destination. */
function buildField(goal: number) {
  fieldCell = goal; fieldRoom = etat.room;
  dist.fill(-1);
  let head = 0, tail = 0;
  dist[goal] = 0; queue[tail++] = goal;
  while (head < tail) {
    const c = queue[head++], ci = c % GW, cj = (c - ci) / GW, d = dist[c] + 1;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const i = ci + di, j = cj + dj;
      if ((di || dj) && i >= 0 && j >= 0 && i < GW && j < GH) {
        const n = j * GW + i;
        // en diagonale, les deux cases d'angle doivent être libres (pas de coin coupé)
        if (dist[n] < 0 && free[n] && (!di || !dj || (free[cj * GW + i] && free[j * GW + ci]))) { dist[n] = d; queue[tail++] = n; }
      }
    }
  }
}

/** La ligne droite du point (x, y) au but (gx, gy) est-elle libre pour un cercle de rayon r ? */
export function clearLine(x: number, y: number, gx: number, gy: number, r: number) {
  const dx = gx - x, dy = gy - y, n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 8);
  for (let k = 1; k < n; k++) if (solidAt(x + dx * k / n, y + dy * k / n, r)) return false;
  return true;
}

/** Direction (dans way) pour aller de (x, y) vers (gx, gy) en contournant les murs ;
 * false si aucun chemin n'est connu (le bot garde alors la ligne droite). */
export function pathDir(x: number, y: number, gx: number, gy: number, r: number) {
  if (gridRoom !== etat.room || gridR !== r) buildGrid(r);
  const goal = cellOf(gx, gy);
  if (goal !== fieldCell || fieldRoom !== etat.room) buildField(goal);
  const here = cellOf(x, y), hi = here % GW, hj = (here - hi) / GW;
  let best = -1, bd = 1 << 14;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    const i = hi + di, j = hj + dj;
    if (i < 0 || j < 0 || i >= GW || j >= GH) continue;
    const n = j * GW + i;
    if (dist[n] >= 0 && dist[n] < bd) { bd = dist[n]; best = n; }
  }
  if (best < 0) return false;
  const bi = best % GW, bx = bi * CELL + CELL / 2, by = (best - bi) / GW * CELL + CELL / 2;
  const dx = bx - x, dy = by - y, d = Math.sqrt(dx * dx + dy * dy);
  if (d < 1) return false;
  way.x = dx / d; way.y = dy / d;
  return true;
}
