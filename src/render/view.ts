/** État propre à l'affichage (échelle, densité de pixels, horloge, menus) : jamais lu par la simulation. */
export const view = {
  /** Pixels CSS par unité de jeu. */ scale: 1,
  /** Densité de pixels utilisée (plafonnée pour les téléphones). */ dpr: 1,
  /** Plafond de densité, abaissé par la qualité automatique de l'appli Android (quality.ts). */ cap: 2,
  /** Horodatage de la dernière image affichée. */ lastT: 0,
  /** Écran auquel revenir depuis l'aide ou les réglages. */ ovBack: 'oTitle',
};
/** Densité de pixels maximale : au-delà, le coût de remplissage explose sur mobile pour un gain invisible. */
export const MAX_DPR = 2;
export function cappedDpr(devicePixelRatio: number, cap = MAX_DPR) { return Math.min(cap, devicePixelRatio > 0 ? devicePixelRatio : 1); }
/** Marges réservées par l'écran (encoche, îlot, coins arrondis, barre d'accueil), en pixels CSS. */
export interface Marges { haut: number; droite: number; bas: number; gauche: number }
/** Place disponible pour la scène : la fenêtre moins les marges, jamais moins d'un pixel (rotation en cours). */
export function zoneSure(largeur: number, hauteur: number, m: Marges) {
  return { largeur: Math.max(1, largeur - m.gauche - m.droite), hauteur: Math.max(1, hauteur - m.haut - m.bas) };
}
