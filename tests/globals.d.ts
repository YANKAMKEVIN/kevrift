// Ce que les tests de navigateur ajoutent ou lisent dans la page (window.__kev est déclaré par src/main.ts).
import type {} from '../src/main.ts';

/** Manette standard simulée, pilotée par le test. */
export interface FakePad {
  id: string; index: number; connected: boolean; mapping: string; timestamp: number;
  axes: number[]; buttons: { pressed: boolean; touched: boolean; value: number }[];
  /** Appuie (on = true) ou relâche le bouton i. */ btn: (i: number, on: boolean) => void;
}

declare global {
  /** Accès de test au jeu, aussi lisible sans « window. » dans page.evaluate. */
  var __kev: Window['__kev'];
  interface Window {
    /** Manette simulée (tests/commandes.ts). */ __pad: FakePad;
    /** Minuteries de bac à sable posées par les tests. */ __guard: ReturnType<typeof setInterval>; __assist: ReturnType<typeof setInterval>;
  }
}
