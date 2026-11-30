/** Bouton retour d'Android : ce qu'il fait selon l'écran (logique pure, testée). */

export type ActionRetour = 'quitter' | 'echap' | 'menu' | 'rien';

export interface EtatRetour {
  /** game.state : title, play, pause, choice (pouvoir, marchand), over. */
  etat: string;
  /** Aide ou réglages ouverts (depuis le titre ou la pause). */
  sousMenu: boolean;
  /** Mode démo de l'écran titre en cours. */
  demo: boolean;
}

/**
 * Comme Échap : l'aide et les réglages reviennent à l'écran d'avant, la plongée se met en pause et
 * la pause la relance. Au titre (démo comprise), le retour quitte l'appli ; en fin de plongée il
 * ramène au titre. Pendant le choix d'un pouvoir ou chez le marchand, il ne fait rien (il faut choisir).
 */
export function actionRetour(e: EtatRetour): ActionRetour {
  if (e.sousMenu) return 'echap';
  if (e.demo || e.etat === 'title') return 'quitter';
  if (e.etat === 'play' || e.etat === 'pause') return 'echap';
  if (e.etat === 'over') return 'menu';
  return 'rien';
}
