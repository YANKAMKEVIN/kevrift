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

/** Paroi de l'écran titre (style.css : `width:max(46%,352px)`) et druse qui la borde (geode.css : 4.6em, em = 16 px × échelle). */
const PAROI_PART = .46, PAROI_MIN_PX = 352, DRUSE_EM = 4.6;
/** Le héros du tableau peint commence vers 3 % de sa largeur : c'est ce point qu'on pose au bord de l'ouverture. */
const TABLEAU_DEBUT = .03;
/**
 * Cadrage du tableau peint de l'écran titre, en unités de jeu : où s'ouvre la roche (`ouverture`, après la moitié
 * de la druse), où poser le bord gauche d'un tableau large de `iw`, et le centre de l'ouverture pour les lueurs.
 * Le tableau est décalé vers la droite pour que le héros à l'épée reste visible à côté de la paroi ;
 * si la paroi prend presque toute la largeur (fenêtre très étroite), le tableau reste centré.
 */
export function cadrageTitre(largeur: number, iw: number, scale: number) {
  const em = Math.max(8, 16 * scale), paroi = Math.max(PAROI_PART * largeur * scale, PAROI_MIN_PX) / scale;
  const ouverture = paroi + DRUSE_EM * em / 2 / scale;
  if (ouverture > largeur * .75) return { ouverture: 0, x: (largeur - iw) / 2, centre: largeur / 2 };
  return { ouverture, x: ouverture - TABLEAU_DEBUT * iw, centre: (ouverture + largeur) / 2 };
}
