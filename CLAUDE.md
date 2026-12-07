# KEVRIFT

Roguelike d'action vu de dessus dans le navigateur : **TypeScript strict + Vite + Canvas 2D**, sans framework. Menus en DOM, sons et musique synthétisés en WebAudio. Publié sur GitHub Pages par `.github/workflows/pages.yml` à chaque fusion dans `main`.

**Kevin décide du game design.** Ne pas changer l'équilibrage, les pouvoirs, les ennemis, le boss, le plan des strates ni les textes du jeu sans son accord, sauf bug avéré (décrit dans le commit). L'empreinte (`tests/unit/empreinte.test.ts`) signale tout changement de simulation, même involontaire.

## Règles

1. Une tâche n'est finie que si `npm test` est vert (types, unitaires, bot, construction, fumée, plongée complète, commandes, menus, captures). Avant une fusion, la CI GitHub doit être verte.
2. **Aucun fichier de plus de 400 lignes**, `src/` et `tests/` (`tests/unit/architecture.test.ts`, bloquant).
3. **`src/sim/` est pur et déterministe** : ni DOM, ni horloge, ni `Math.random` (hasard à graine de `sim/math.ts`). Même graine + mêmes commandes = même plongée.
4. Changement **voulu** de la simulation : régénérer l'empreinte (`EMPREINTE_ECRIRE=1 npx vitest run tests/unit/empreinte.test.ts`) et l'écrire dans le commit. Changement non voulu : c'est une régression.
5. Sauvegarde (`src/save.ts`) : tout changement de format incrémente `SAVE_VERSION` et ajoute une étape à `migrate()`, avec un test. Une sauvegarde abîmée est mise de côté, jamais écrasée ; stockage bloqué : le jeu tourne quand même.
6. Tout en TypeScript strict, tests compris : pas de `any`, pas de `@ts-ignore`. Imports relatifs en `.ts` (Node 22.18+ exécute `src/sim/` et les tests tels quels).
7. Interface : tout bouton se pilote à la souris, au clavier (Tab, flèches, Entrée, Échap), à la manette (croix, A, B) et au doigt (≥ 44 px). Tout nouvel écran ou bouton est couvert par un test de navigateur.
8. Une évolution visible met à jour les captures (`npm run build && npx playwright test --update-snapshots`) ; relire les images avant de les committer.
9. Le jeu ne charge rien depuis un autre site (polices dans `fonts/`).
10. Machine partagée : les tests de navigateur tirent un port entre 5200 et 5999 et ne réutilisent jamais un serveur existant.
11. Commits petits, en français. Ne jamais désactiver ni sauter un test pour obtenir du vert.

## Commandes

```bash
npm ci
npm start                    # http://localhost:8000
npm test                     # tout
npm run types                # tsc sur src/, tools/, tests/
npm run unit                 # vitest
npm run bot -- --parties 50  # le bot joue 50 plongées libres et 50 gardées
npm run menus                # un test de navigateur (aussi : smoke, partie, commandes, grille, geode, captures)
SITE_DIR=dist npm run partie # sur la version construite
```

Options d'URL : `?graine=N` (plongée reproductible, coupe la démo), `?turbo=N` (accéléré), `?demo=N` (délai du mode démo, 0 = jamais). `window.__kev` expose l'état aux tests de navigateur (typé dans `tests/globals.d.ts`).

## Arborescence

```
src/sim/      simulation pure : état, salles, combat, boss, pouvoirs, une image, bot (pilote)
src/render/   canvas : toile et DPR, sol, héros, ennemis, HUD (gemmes.ts : prismes et gemmes), écran titre
src/geode/    habillage « Géode » : taille des éclats (pure), pose sur la page ; matière dans geode.css
src/ui.ts     écrans DOM       src/input.ts  clavier, souris, manette, tactile
src/demo.ts   mode démo        src/save.ts   sauvegarde versionnée     src/audio.ts  WebAudio
tests/unit/   vitest           tests/*.ts    navigateur (Playwright) ; tests/captures/ (@playwright/test)
tools/bot.ts  bot en ligne de commande
```
