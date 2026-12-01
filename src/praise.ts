/** Fin de plongée : titre, phrase qui nomme la performance (ou ce qui a fait tomber), prochain cap.
 * Module pur, sans DOM : testé sous Node (tests/unit/praise.test.ts). */
import { ROMAN } from './config.ts';
import type { EnemyKind } from './sim/types.ts';

/** Titres de victoire : ils tournent d'une victoire à l'autre (le premier est l'ancien titre unique). */
export const WIN_TITLES = [
  'La Faille est scellée',
  'L\'Archonte est brisé',
  'Le Néant recule',
  'Lumière retrouvée',
  'Cristal invaincu',
  'Plongée légendaire',
  'Retour triomphal',
] as const;
export const LOSS_TITLE = 'La Faille t\'a englouti';
export const QUIT_TITLE = 'Plongée interrompue';

/** Ce qui a mis fin à la plongée. */
export type Cause = { k: 'victoire' } | { k: 'abandon' } | { k: 'boss'; reste: number } | { k: 'ennemi'; type: EnemyKind } | { k: 'tir' } | { k: 'inconnu' };

/** Bilan d'une plongée, tel que l'écran de fin le lit. */
export interface Bilan { time: number; kills: number; rooms: number; ups: number; stratum: number; roomNum: number }
/** Record d'avant la plongée (null s'il n'y en avait pas). */
export interface Avant { won: boolean; rooms: number; time: number }

/** Qui a fait tomber le héros, au nom du joueur (avec l'article). */
export const KILLERS: Record<EnemyKind, string> = {
  mite: 'Une nuée', spitter: 'Un cracheur', bomber: 'Un kamikaze', splitter: 'Un cristal diviseur',
  mini: 'Un éclat de cristal', brute: 'Un golem', weaver: 'Un tisseur', sentinel: 'Une sentinelle',
};

/** Durée lisible : « 4 min 14 » ou « 52 s ». */
export function duree(s: number) {
  const m = Math.floor(s / 60), r = Math.floor(s % 60);
  return m ? `${m} min ${String(r).padStart(2, '0')}` : `${r} s`;
}
const pl = (n: number, un: string, des: string) => `${n.toLocaleString('fr-FR')} ${n > 1 ? des : un}`;

/** Titre de l'écran de fin ; wins = nombre de victoires, celle-ci comprise (le titre change à chaque victoire). */
export function endTitle(cause: Cause, wins: number) {
  if (cause.k === 'victoire') return WIN_TITLES[Math.max(0, wins - 1) % WIN_TITLES.length];
  return cause.k === 'abandon' ? QUIT_TITLE : LOSS_TITLE;
}

/** La phrase sous le titre : ce que le joueur a accompli, ou pourquoi il est tombé (court). */
export function performanceLine(cause: Cause, b: Bilan) {
  const ou = `strate ${ROMAN[b.stratum] ?? ROMAN[ROMAN.length - 1]}, salle ${b.roomNum + 1}`;
  switch (cause.k) {
    case 'victoire': return `L'Archonte vaincu en ${duree(b.time)}, avec ${pl(b.kills, 'ennemi abattu', 'ennemis abattus')} et ${pl(b.ups, 'pouvoir', 'pouvoirs')}.`;
    case 'boss': return `L'Archonte t'a terrassé alors qu'il ne lui restait que ${Math.max(1, Math.round(cause.reste * 100))} % de vie.`;
    case 'ennemi': return `${KILLERS[cause.type]} t'a terrassé (${ou}), après ${pl(b.kills, 'ennemi vaincu', 'ennemis vaincus')}.`;
    case 'tir': return `Un tir ennemi t'a terrassé (${ou}), après ${pl(b.kills, 'ennemi vaincu', 'ennemis vaincus')}.`;
    case 'abandon': return b.rooms ? `Tu as quitté la Faille (${ou}), après ${pl(b.rooms, 'salle traversée', 'salles traversées')}.` : 'Tu as quitté la Faille dès la première salle.';
    default: return `Tu es tombé (${ou}), après ${pl(b.kills, 'ennemi vaincu', 'ennemis vaincus')}.`;
  }
}

/** Prochain cap, montré en dernier : record battu ou à battre, puis la prochaine strate à atteindre. */
export function nextReward(cause: Cause, b: Bilan, avant: Avant | null, record: boolean) {
  if (cause.k === 'victoire') {
    if (record) return `Nouveau record : ${duree(b.time)}. Prochain défi : replonger encore plus vite.`;
    return avant && avant.won ? `Ton record reste ${duree(avant.time)}. Prochain défi : le battre.` : 'Prochain défi : la vaincre plus vite encore.';
  }
  const cap = cause.k === 'boss' || b.stratum >= 2 ? 'briser l\'Archonte' : `atteindre la strate ${ROMAN[b.stratum + 1]}`;
  if (record && b.rooms > 0) return `Nouveau record : ${pl(b.rooms, 'salle', 'salles')}. Prochain cap : ${cap}.`;
  if (avant && !avant.won && avant.rooms >= b.rooms) return `Encore ${pl(avant.rooms - b.rooms + 1, 'salle', 'salles')} pour battre ton record. Prochain cap : ${cap}.`;
  return `Prochain cap : ${cap}.`;
}

/** Libellé du bouton qui relance : une revanche n'a de sens qu'après être tombé au combat. */
export function againLabel(cause: Cause) {
  return cause.k === 'victoire' || cause.k === 'abandon' ? 'REJOUER' : 'REVANCHE';
}

/** Position minimale des entités lues pour trouver la cause. */
interface Pt { x: number; y: number }
/** Ce qui a fait tomber le héros : l'Archonte s'il est là, sinon l'ennemi le plus proche (ou un tir tout près). */
export function causeOf(P: Pt, enemies: readonly (Pt & { type: EnemyKind | 'boss'; r: number; dead: boolean })[], bullets: readonly (Pt & { dead: boolean })[], boss: { hp: number; maxHp: number } | null): Cause {
  if (boss) return { k: 'boss', reste: Math.max(0, boss.hp) / boss.maxHp };
  let best: EnemyKind | null = null, bd = 90;
  for (const e of enemies) { if (e.dead || e.type === 'boss') continue; const d = Math.hypot(e.x - P.x, e.y - P.y) - e.r; if (d < bd) { bd = d; best = e.type; } }
  if (best) return { k: 'ennemi', type: best };
  for (const t of bullets) if (!t.dead && Math.hypot(t.x - P.x, t.y - P.y) < 60) return { k: 'tir' };
  return { k: 'inconnu' };
}
