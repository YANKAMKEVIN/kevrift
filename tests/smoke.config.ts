// Réglages du test de fumée (tests/smoke.ts) pour kevrift
/** Réglages possibles du test de fumée (les champs facultatifs gardent leur valeur par défaut). */
export interface SmokeConfig {
  /** Page à ouvrir (index.html par défaut). */ page?: string;
  /** Boutons à actionner pour lancer le jeu (et leur variante tactile). */ start: string[]; startTouch?: string[];
  /** Touches jouées sur ordinateur. */ keys?: string[]; /** Clics dans la zone de jeu. */ mouse?: boolean;
  /** Images/s minimales sur ordinateur. */ minFps?: number; /** Durée de jeu (ms). */ playMs?: number;
  /** Erreurs console tolérées. */ ignoreErrors?: RegExp[]; /** Éléments visibles une fois le jeu lancé. */ mustSee?: string[];
  /** Vérifier aussi les boutons pendant la partie (vrai par défaut). */ checkInGame?: boolean;
}
const cfg: SmokeConfig = {
  start: ['#bPlay'], keys: ['KeyW','KeyA','KeyS','KeyD','KeyJ','Space'], mouse: true,
  minFps: 8,
};
export default cfg;
