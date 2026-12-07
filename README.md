# KEVRIFT

Roguelike d'action vu de dessus, jouable directement dans le navigateur. Tu es un guerrier de cristal qui plonge dans la Faille : trois strates de salles générées au hasard, des améliorations à choisir entre chaque salle, et l'Archonte Fracturé qui t'attend au fond. Une partie dure de 10 à 15 minutes.

## Jouer

En ligne : https://yankamkevin.github.io/kevrift/ (une fois GitHub Pages activé).

En local (Node 22.18 ou plus récent) : le jeu est écrit en TypeScript, servi par Vite qui le compile à la volée. La musique et les sons sont toujours générés pendant la partie.

```bash
npm ci
npm start          # puis ouvrir http://localhost:8000
```

## Appli Android

APK installable (Capacitor), plein écran et en paysage, icône et écran de démarrage tirés des illustrations du jeu (le héros de cristal devant la Faille en fusion). L’APK se télécharge depuis le téléphone : <https://github.com/yankamkevin/kevrift/releases/latest/download/kevrift.apk> (l’ouvrir, puis autoriser l’installation).

- Bouton retour, comme Échap : l’aide et les réglages reviennent à l’écran d’avant, la plongée se met en pause (dans la pause, elle reprend) ; en fin de plongée il ramène au titre ; au titre, il quitte l’appli. Pendant le choix d’un pouvoir ou chez le marchand, il ne fait rien.
- Quand l’appli passe derrière, le son se coupe et la plongée attend en pause au retour.
- Tout est embarqué, polices comprises : l’appli marche hors ligne.

La CI (`.github/workflows/android.yml`) construit l’APK, le fait jouer au doigt sur un émulateur Android (`e2e/android.mjs` : aide, réglages, joystick et lame au doigt, pause, arrière-plan, paysage imposé, fin de plongée) puis le publie dans les Releases à chaque fusion. Signature : secrets `ANDROID_KEYSTORE_BASE64` et `ANDROID_KEYSTORE_PASSWORD`, créés par `bash mobile/creer-cle.sh`.

## Appli iOS

Le même jeu existe en appli iPhone et iPad (Capacitor), construite et lancée sur un simulateur iPhone à chaque PR (`.github/workflows/ios.yml`, `e2e/ios.mjs`).

- **Usages d'iOS** : plein écran sans barre d'état, indicateur d'accueil discret (un premier glisser du bas ne quitte pas la partie par mégarde), interface hors de l'encoche et de la barre d'accueil (`env(safe-area-inset-*)`), pas de rebond de la page. Le **glisser depuis le bord gauche** fait ce que fait le bouton retour d'Android ; l'appli ne se ferme jamais d'elle-même (règle de l'App Store). En arrière-plan, la partie se met en pause.
- **Icône et démarrage** : `npm run mobile:icones-ios` (même source que l'icône Android).
- **Version** : `npm run mobile:ios` reprend la version de `package.json` (et le numéro de build, comme le versionCode d'Android).

```bash
npm run mobile:ios      # jeu construit -> ios/ (Mac avec Xcode pour la suite)
open ios/App/App.xcodeproj
```

**Ce qu'il reste à faire de ton côté (Kevin)** : sans compte Apple Developer (99 $ par an), l'appli n'est pas signée ; elle tourne sur le simulateur mais ne s'installe ni sur un vrai iPhone, ni sur TestFlight, ni sur l'App Store. Avec le compte, il faudra créer l'identifiant `dev.kevin.kevrift` dans App Store Connect et ajouter aux secrets du dépôt le certificat de distribution et une clé d'API App Store Connect ; la CI pourra alors publier sur TestFlight.

## Commandes

| Action | Clavier et souris | Manette | Tactile |
|---|---|---|---|
| Bouger | ZQSD, WASD ou flèches | Stick gauche | Joystick à gauche de l'écran |
| Viser | Souris | Stick droit (sinon visée auto) | Visée auto |
| Lame | Clic gauche ou J | X ou RT | LAME |
| Rune (tir) | Clic droit ou K | Y ou LT | RUNE |
| Esquive | Espace ou Maj | A ou RB | ESQUIVE |
| Nova | E | B ou LB | NOVA |
| Pause | Échap ou P | Start | II |

## Le jeu

- **Trois strates** : les Jardins de Verre, les Forges Pourpres, puis le Cœur du Néant, chacune avec ses couleurs, ses pièges et sa musique.
- **Sept types d'ennemis** et des champions : nuées rapides, cracheurs, kamikazes, golems qui chargent, tisseurs qui se téléportent, sentinelles en spirale, et des cristaux qui se divisent.
- **26 améliorations** en trois raretés : lames orbitales, éclairs en chaîne, traînée de feu, temps suspendu, dernier souffle, et bien d'autres.
- **Des choix de chemin** : après chaque salle, choisis un portail entre combat, défi, fontaine de soin ou marchand.
- **Le renvoi** : un coup de lame au bon moment renvoie les tirs ennemis.
- **La Nova** : chaque coup remplit une jauge qui déclenche une onde capable de balayer l'écran.
- **Le boss** : l'Archonte Fracturé, en trois phases, avec des spirales, des lasers tournants, des charges et une pluie d'éclats.

- **Première plongée guidée** : une main fantôme montre où poser le pouce pour bouger, puis le bouton LAME (au clavier ou à la manette, la consigne nomme les bonnes touches). Le reste de l'arène s'assombrit, la main ne prend aucun toucher et disparaît pour de bon après le premier coup.
- **Fin de plongée** : sept titres de victoire qui changent à chaque victoire, une phrase qui dit ce que tu as accompli ou ce qui t'a fait tomber (le golem, le cracheur, l'Archonte et ce qu'il lui restait de vie…), puis le prochain cap (record à battre, strate suivante). Les éléments arrivent en file, toutes les 300 ms ; « REVANCHE » relance en un toucher après une chute.

- **Le mode démo** : laisse l'écran titre tranquille 25 secondes et le bot joue une plongée devant toi, sans son. N'importe quelle touche, un clic ou un toucher te rend la main ; rien n'est sauvegardé.

Les réglages (volume, secousses, lueur), ta meilleure partie, le palmarès de tes 5 meilleures plongées et ta carrière (plongées, victoires, ennemis vaincus) sont gardés dans ton navigateur.

## Technique

Version 1.5.0 (affichée sur l'écran titre). Le code est en **TypeScript strict** (`src/**/*.ts`, aucun `any`). `npm run build` produit la version regroupée et minifiée dans `dist/` (Vite) ; c'est elle que GitHub Pages publie, par le workflow `.github/workflows/pages.yml`, à chaque fusion dans `main`.

Le code est séparé en deux mondes :

- **`src/sim/`, la simulation** : règles pures et déterministes, sans DOM. Un hasard à graine (`seed(n)`, mulberry32) ; le son passe par un port (`sfx`, `music`) et l'interface par `fx`. Elle tourne telle quelle sous Node (tests, bot).
- **`src/render/`, le rendu** et l'interface (`ui.ts`, `input.ts`, `audio.ts`) : ils lisent l'état de la simulation et ont leur propre hasard cosmétique, pour qu'une même graine donne toujours la même plongée.

| Fichier | Rôle |
|---|---|
| `src/config.ts` | Données : strates, plan d'une plongée, ennemis, boss, portails. |
| `src/sim/types.ts` | Types des entités : ennemis, Archonte, projectiles, particules, ramassables, salles, portails. |
| `src/sim/state.ts` | État de la plongée, commandes, ports vers l'interface et le son. |
| `src/sim/math.ts` | Hasard à graine, calculs, filtrage sur place (pas d'allocation par image). |
| `src/sim/rooms.ts` | Plongée et salles : génération, vagues, portails, progression, cartes de pouvoir. |
| `src/sim/combat.ts`, `boss.ts`, `effects.ts`, `ups.ts` | Combat, ennemis, Archonte et ses phases, effets, les 26 pouvoirs. |
| `src/sim/update.ts`, `hero.ts` | Une image de jeu, en petites étapes (héros, vagues, ennemis, tirs, zones, ramassables, portails). |
| `src/sim/bot.ts`, `botpath.ts` | Bot qui joue des plongées entières (tests, `npm run bot`, mode démo) et contourne les murs. |
| `src/render/*.ts` | Toile et densité de pixels, sol, héros, ennemis, HUD, écran titre. |
| `src/save.ts` | Sauvegarde versionnée. |
| `src/guide.ts`, `src/coach.ts` | Premier geste guidé : quoi montrer (pur, testé) et la main fantôme (DOM). |
| `src/praise.ts` | Écran de fin : titres, phrase de performance ou cause de la chute, prochain cap (pur, testé). |
| `src/demo.ts` | Mode démo de l'écran titre (le bot joue, rien n'est sauvegardé). |
| `src/ui.ts`, `src/input.ts`, `src/audio.ts`, `src/art.ts` | Écrans, entrées (clavier, souris, manette, tactile), son, visuels peints. |

Types : `npm run types` (`tsc` en mode strict, `noUnusedLocals`, `noImplicitReturns`…, aussi sur `tools/`, `tests/` et les fichiers de configuration). Les imports sont écrits en `.ts` et sans syntaxe propre à TypeScript à l'exécution : Node 22.18+ exécute la simulation telle quelle (`node tools/bot.ts`).
`?graine=N` rend une plongée reproductible et `?turbo=N` l'accélère (utilisés par les tests). `?demo=N` règle le délai du mode démo en secondes (`?demo=0` le coupe ; il est coupé d'office avec `?graine`).
Perf mobile : densité de pixels plafonnée à 2, boucle d'affichage et son arrêtés quand l'onglet est caché, listes d'entités filtrées sur place, particules recyclées, objets de forme fixe et petites fonctions que le moteur JavaScript optimise vite : une image de simulation alloue ~4,4 Ko (21 Ko en 1.3.0), d'où moins de passages du ramasse-miettes et d'à-coups sur téléphone (`npm run alloc`, garde-fou à 10 Ko dans les tests). Les polices (Chakra Petch, Unbounded, licence SIL OFL) sont embarquées dans `fonts/` : le jeu ne charge rien depuis un autre site.

## Identité : « Géode »

Le menu est un objet du monde du jeu : une géode fendue. Roche noire `#0B0E14`, cristal turquoise `#35E0D0`, améthyste `#C34BD6`, gangue ardoise `#2A3140`.

- **Matière** : des éclats taillés. Chaque bouton, carte ou panneau est un polygone irrégulier avec une table plate (où se pose le texte) et une couronne de facettes éclairées d'en haut à gauche. Aucun coin arrondi, aucune lueur portée.
- **Lettrage** : Syne (titres, bouton principal, noms gravés du HUD), Chakra Petch pour le texte courant et les chiffres ; les deux sont dans `fonts/`.
- **Bouton** : une gemme. Le cristal turquoise plein pour l'action, la gangue ardoise pour le reste.
- **Verbe** : « FENDRE » lance la plongée.
- **Mouvement** : au repos, un reflet descend la druse de l'écran titre, pointe après pointe, puis fait le tour du bouton principal, facette après facette. Au survol, au focus ou au toucher, les facettes tournées vers la lumière s'allument. `prefers-reduced-motion` coupe le reflet au repos.

`src/geode/taille.ts` (pur, testé par `tests/unit/taille.test.ts`) taille les éclats à partir d'une graine : même nom, même cristal, donc des captures stables. `src/geode/eclats.ts` pose contours et facettes sur la page (SVG décoratif, `aria-hidden`). `geode.css` porte la matière, `style.css` le socle. Le HUD, peint sur la toile, utilise les mêmes formes (`src/render/gemmes.ts`) : prismes de vie et de nova, gemmes d'esquive et de salles.

## Visuels

Les 13 visuels du dossier `art/` ont été peints avec Codex (prompts dans `tools/art/prompts.json`) :
le tableau de l'écran titre, un sol par strate (Jardins de verre, Forges pourpres, Cœur du néant),
le héros, les 7 ennemis et l'Archonte. Les signaux de jeu (visée du cracheur, mèche du kamikaze,
charge de la brute, phases du boss) restent dessinés par-dessus. Si une image manque, le jeu
retombe sur le dessin procédural d'origine.

## Sauvegarde

Clé `kevrift.sauvegarde` dans le navigateur : `{ version: 3, cfg: { mus, sfx, shake, glow }, best, top: [5 meilleures], stats: { runs, wins, kills, rooms, time, deepest }, guide }`.
Tout changement de format incrémente `SAVE_VERSION` et ajoute une étape à `migrate()` (v1 -> v2 : le record devient la première ligne du palmarès ; v2 -> v3 : drapeau `guide` du premier geste guidé, déjà vrai pour qui a fini au moins une plongée).
Une sauvegarde abîmée ou d'une version plus récente est mise de côté sous `kevrift.sauvegarde.abimee`, jamais écrasée. Stockage bloqué ou plein : le jeu tourne quand même.
L'ancien format (`kevrift_cfg` et `kevrift_best`) est repris automatiquement une fois, puis effacé.

## Tests

```bash
npm ci
npm test            # types + unitaires + bot + construction + fumée (sources et dist) + plongée complète + commandes + menus + grille + géode + captures
npm run bot -- --parties 50   # le bot joue 50 plongées libres et 50 gardées
```

- `npm run unit` (vitest, 522 tests, tous écrits en TypeScript strict) : génération des salles sur 40 graines, vagues et budgets, portails et progression des strates, combat (critiques, recul, combo, renvoi, bouclier, épines, dernier souffle, esquive, Nova), effet exact des 26 pouvoirs, tirage des cartes, phases et mort de l'Archonte, premier geste guidé, écran de fin (titres, cause de la chute, prochain cap), palette (contrastes, daltonisme), sauvegarde (migrations jusqu'à la v3, palmarès, carrière, données abîmées, stockage bloqué ou plein), déterminisme, glissement contre les murs (aucun saut, jamais dans un mur), chemin du bot, particules recyclées, mémoire allouée par image, règles d'architecture (simulation sans DOM, fichiers de moins de 400 lignes, tout en TypeScript sans `any`, tests compris, aucune ressource venue d'un autre site).
- Empreinte (`tests/unit/empreinte.test.ts`) : un rejeu à commandes scriptées, dont l'état complet est haché à chaque image, et les bilans du bot sur 40 plongées doivent rester identiques bit pour bit (`tests/unit/empreinte.json`). Toute réécriture sans changement de règles doit la garder ; un changement voulu des règles la régénère avec `EMPREINTE_ECRIRE=1 npx vitest run tests/unit/empreinte.test.ts`.
- `npm run bot` : un bot joue de vraies plongées sur la simulation, sans navigateur et sans tricher (il esquive, frappe, tire, choisit ses pouvoirs, achète, prend les portails). Il vérifie des invariants à chaque image. En mode gardé (PV remis au maximum), il doit battre l'Archonte à chaque graine.
- `npm run smoke` (et `smoke:dist` sur la version construite) : le jeu joue tout seul sur ordinateur, iPhone SE et Pixel 7 couché ; échoue sur toute erreur console, un bouton hors écran, une page qui déborde ou une chute d'images/s.
- `npm run partie` : dans le navigateur, le héros bouge et frappe au clavier, l'onglet caché met en pause et arrête la boucle, puis une plongée assistée va jusqu'à l'écran de victoire en cliquant les vraies cartes ; record, palmarès, carrière, réglages, ancien format et sauvegarde abîmée vérifiés après rechargement.
- `npm run commandes` : 80 vérifications dans le navigateur, au clavier et à la souris (menus, 4 directions, diagonale, chaque action, pause, pas de touche collée), à la manette simulée (navigation des menus, sticks et zone morte, chaque bouton, front montant, manette débranchée) et au tactile réel envoyé par le navigateur (joystick, chaque bouton, deux doigts à la fois, boutons d'au moins 44 px, ni défilement ni zoom).

- `npm run menus` : 67 vérifications : menus au clavier (flèches, Entrée, Échap, retour à la pause depuis ses sous-menus), curseurs de volume au clavier et à la manette, cartes et marchand sans souris, touches relâchées quand la fenêtre perd le focus, pause posée après un passage de salle, aide au doigt, et le mode démo (départ seul, bot qui joue, rien de sauvegardé, retour au titre par touche, clic, toucher, manette ou onglet caché, sans rien déclencher d'autre).
- `npm run grille` : la grille de qualité des meilleurs jeux mobiles, au doigt sur téléphone couché (915 × 412) et petit téléphone (640 × 360) : un seul bouton d'action à l'accueil (au moins 240 × 52 px, centré à 73 % de la hauteur), un toucher avant de jouer, premier geste en moins de 10 s à travers la main fantôme, main disparue ensuite et après rechargement, contrastes des textes mesurés sur l'image réelle (4,5:1), cibles d'au moins 44 px, écran de fin en file avec la cause de la chute et relance en un toucher. Les règles de couleur (contrastes, daltonisme ΔE ≥ 10) sont aussi vérifiées en unitaire (`tests/unit/palette.test.ts`).
- `npm run geode` : 72 vérifications de l'habillage sur ordinateur, téléphone couché et petit téléphone : chaque bouton, interrupteur, carte et panneau est un éclat taillé dont le centre reçoit le doigt, aucun coin arrondi, rien ne déborde, lettrage en Syne embarquée, tailles stables d'un chargement à l'autre, reflet au focus, reflet au repos coupé si l'on demande moins de mouvement.
- `npm run captures` : 7 écrans (titre, aide, réglages, pause, cartes, marchand, fin) comparés image par image à `tests/captures/images/`, sur ordinateur et téléphone couché (@playwright/test, tolérance 0,2 %, sur `dist/` : `npm run build` avant). Après un changement visuel voulu : `npx playwright test --update-snapshots`, puis relire les images.

Les tests de navigateur démarrent eux-mêmes Vite (ou servent `dist/` avec `SITE_DIR=dist`) sur un port libre entre 5200 et 5999.

## À décider par Kevin

- **Difficulté** : le bot libre (sans aide) gagne environ 38 % de ses plongées (230 sur 600). Rien n'a été changé.
- **Délai du mode démo** : 25 secondes sur l'écran titre (`DEMO_DELAY` dans `src/demo.ts`).
- **Passages étroits** : certaines salles (motif « scatter » et « pillars ») laissent entre deux murs des fentes de 12 à 21 px, plus étroites que le héros (22 px) : elles ressemblent à des passages mais n'en sont pas. Avant la 1.3.1, le héros pouvait parfois les franchir d'un bond à travers le mur (bug corrigé) ; aujourd'hui il s'y arrête. Élargir ou supprimer ces fentes changerait le plan des salles : à toi de voir.

La CI GitHub (`.github/workflows/tests.yml`) lance tout sur chaque PR et bloque en cas d'échec. GitHub Pages est publié par `.github/workflows/pages.yml` (source de Pages : « GitHub Actions »).
