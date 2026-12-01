/** Premier geste guidé de la toute première plongée : une règle à la fois, apprise en jouant.
 * D'abord bouger, puis frapper ; ensuite la main fantôme s'efface pour de bon (drapeau `guide` de la sauvegarde).
 * Module pur, sans DOM : il dit seulement quoi désigner selon l'état (tests/unit/guide.test.ts). */
import type { GameState, InputMode } from './sim/state.ts';

export type GuideStep = 'bouger' | 'frapper';

/** Distance (unités de jeu) à parcourir pour que « bouger » soit acquis : un vrai geste, pas un frôlement. */
export const MOVE_MIN = 40;

export interface GuideInput {
  /** Le guidage a déjà été fait (sauvegarde). */ done: boolean;
  /** État de la partie : la main ne se montre qu'en pleine plongée, jamais sur un menu. */ state: GameState;
  /** Mode démo (le bot joue) : jamais de main. */ demo: boolean;
  /** Distance parcourue depuis le début de la plongée. */ moved: number;
  /** Le héros a déjà frappé. */ attacked: boolean;
}

/** Ce qu'il faut désigner maintenant, ou null (rien à montrer). */
export function guideStep(g: GuideInput): GuideStep | null {
  if (g.done || g.demo || g.state !== 'play' || guideDone(g)) return null;
  return g.moved < MOVE_MIN ? 'bouger' : 'frapper';
}

/** Les deux gestes sont faits : le guidage est terminé et ne reviendra plus. */
export function guideDone(g: Pick<GuideInput, 'moved' | 'attacked'>) { return g.moved >= MOVE_MIN && g.attacked; }

/** Mode de commande ramené à ce que la consigne doit nommer. */
export type GuideMode = 'touch' | 'kb' | 'pad';
export const guideMode = (m: InputMode): GuideMode => m === 'touch' ? 'touch' : m === 'pad' ? 'pad' : 'kb';

/** Consigne affichée près de la cible, selon le mode de commande. */
export const GUIDE_TEXT: Record<GuideStep, Record<GuideMode, string>> = {
  bouger: {
    touch: 'Pose le pouce à gauche et glisse pour bouger',
    kb: 'ZQSD, WASD ou flèches pour bouger',
    pad: 'Stick gauche pour bouger',
  },
  frapper: {
    touch: 'Touche LAME pour frapper',
    kb: 'Clic gauche ou J pour frapper',
    pad: 'X ou RT pour frapper',
  },
};

/** Où montrer la cible, en fractions de la scène (0 à 1) : au doigt, la zone du joystick puis le bouton LAME
 * ('lame' : la position vient du bouton lui-même) ; au clavier et à la manette, le héros. */
export function guideSpot(step: GuideStep, mode: GuideMode, hero: { x: number; y: number }, size: { w: number; h: number }): { x: number; y: number } | 'lame' {
  if (mode === 'touch') return step === 'bouger' ? { x: .2, y: .62 } : 'lame';
  return { x: hero.x / size.w, y: hero.y / size.h };
}
