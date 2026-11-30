# Pêche simulator : contexte pour Claude

Ce fichier donne tout le contexte du projet à Claude (ou à toute personne qui le reprend). Il est lu automatiquement par Claude Code au début de chaque session. Garde-le à jour quand une décision importante est prise.

Le guide pour débuter (GitHub, Git, Node.js, tester le jeu) est dans [docs/GUIDE-DEBUTANT.md](docs/GUIDE-DEBUTANT.md).

## Vision

Un jeu de pêche **incrémental** dans le navigateur, en vue de dessus, en **low-poly**. Le cœur du jeu, ce sont des **lancers de dés** : on lance ses dés, on obtient un score, et ce score décide de la rareté du poisson pêché, donc de sa valeur. On vend les poissons pour améliorer ses dés ou acheter de l'équipement, afin de faire de plus gros scores et de pêcher des poissons plus rares.

Principes à respecter :

- **La boucle de jeu doit être rapide.** Une partie de pêche dure 2 à 3 secondes, du clic à l'annonce du poisson.
- **Sauvegarde locale uniquement** (localStorage du navigateur), sans compte ni serveur.
- **Prototype jouable d'abord**, le polish ensuite.
- **Tout est original.** Pas de musique, nom ou personnage copié d'un autre jeu. Le style s'inspire de l'ambiance douce et arrondie d'Animal Crossing, sans rien reprendre. On a refusé de recopier le jingle du coffre de Zelda, et on n'utilise pas le mot « pokédex » (marque déposée) : c'est le « Carnet des poissons ».
- **Textes du jeu en français.**

## Stack technique

- SvelteKit 2 + Svelte 5 (runes : `$state`, `$derived`, `$effect`, `$props`).
- Threlte 8 (Three.js 0.187 pour Svelte) pour la 3D.
- TypeScript, Vitest pour les tests.
- `@sveltejs/adapter-static` : le jeu est un site statique (`ssr = false`, prérendu).
- Versions épinglées : `vite ~7.2.2` et `vitest ~4.0.10` (des versions plus récentes faisaient planter `npm install`), `adapter-static@3` (la v4 demande SvelteKit 3).
- Node.js 22 (LTS) ou plus récent.

## Commandes

- `npm install` : installe les dépendances (une fois, puis après chaque changement de `package.json`).
- `npm run dev` : lance le jeu sur http://localhost:5173
- `npm test` : tests unitaires (Vitest)
- `npm run check` : vérification des types (doit finir avec 0 erreur et 0 avertissement)
- `npm run build` puis `npm run preview` : version finale sur http://localhost:4173

Avant chaque PR : `npm run check` et `npm test` doivent passer.

## Organisation du code

- `src/lib/game/` : **logique pure, sans 3D**. Testée avec Vitest (`*.spec.ts`).
  - `data.ts` : **tous les chiffres d'équilibrage** (raretés, zones, dés, cannes, appâts, bateaux, prix).
  - `dice.ts` : lancer de dés, score, rareté, choix du poisson et de ses mensurations.
  - `species.ts` : les 100 poissons (20 par zone). `sprite.ts` les dessine en SVG.
  - `measures.ts` : taille et poids de référence, tirage du sexe/taille/poids, records.
  - `progression.ts` : enregistrer une prise, vendre, acheter, voyager.
  - `save.ts` : sauvegarde localStorage (version 2) avec migration des anciennes sauvegardes.
  - `fishing.ts` + `fishing.svelte.ts` : déroulé d'une pêche (lancer, attente, ferrage, résultat).
  - `world.ts` : une carte et un bateau par zone. `movement.ts` : déplacement sur le pont.
  - `audio.ts` : tous les sons synthétisés en Web Audio (aucun fichier audio).
  - `gear.ts` : apparence de l'équipement (couleur de canne, appât, dés).
  - `simulate.ts` : joueur automatique pour mesurer le rythme de progression.
- `src/lib/components/` : scène 3D Threlte et interface (`Hud.svelte`, `MainMenu.svelte`, `FishBook.svelte`, `Player.svelte`, `Water.svelte`...).
- `src/routes/+page.svelte` : le jeu. `src/routes/labo/` : page « Labo » sans 3D qui partage la sauvegarde et **sert de boutique** pour l'instant.

Conventions : la logique va dans `src/lib/game/` avec des tests, l'affichage dans les composants. Les fonctions aléatoires prennent un `rng` en paramètre pour être testables. Les touches clavier utilisent `e.code` (marche en AZERTY et QWERTY).

## Règles du jeu

1. On commence avec **2 dés à 6 faces** (2d6).
2. **Appât** : relance le plus mauvais dé, on garde le meilleur résultat (Pain 0, Asticots 1, Vers de terre 2, Leurre souple 3, Leurre doré 4 relances).
3. **Canne** : bonus ajouté au score (Bambou +0, Fibre +1, Carbone +2, Compétition +4, Maître +6, Légendaire +9).
4. **Score effectif = somme des dés + bonus de canne − difficulté de la zone.**
5. Rareté selon le score effectif : Commun (0+), Peu commun (7+), Rare (11+), Épique (16+), Légendaire (22+).
6. Dés : on peut monter le plus petit dé d'un cran (d4 → d6 → d8 → d10 → d12 → d20) ou ajouter un dé (6 maximum).
7. Les prix sont dans `data.ts`. Ils ont été réglés pour qu'on atteigne l'océan en environ 750 lancers (vérifiable avec le joueur automatique du Labo).

## Zones et bateaux

Chaque zone a sa propre carte, son bateau et ses 20 poissons. Acheter un bateau emmène directement dans sa zone.

| Zone | Bateau | Difficulté | Valeur ×  |
|---|---|---|---|
| Rivière | Barque (départ) | 0 | 1 |
| Lac | Bateau à moteur | 3 | 2 |
| Fleuve | Péniche | 6 | 3,5 |
| Mer | Cargo | 10 | 6 |
| Océan | Chalutier hauturier | 15 | 10 |

Note : la demande initiale disait « péniche sur l'océan ». Une péniche est un bateau fluvial, donc elle a été placée sur le fleuve, et le propriétaire en a été informé.

## Poissons et carnet

- 100 espèces (20 par zone : 6 communs, 5 peu communs, 4 rares, 3 épiques, 2 légendaires). Dans une rareté, les premiers sortent plus souvent et valent moins.
- Chaque espèce a une **taille et un poids de référence** réalistes (`measures.ts`).
- Chaque prise tire un **sexe** (mâle ♂ / femelle ♀), une **taille** (environ ±18 %, femelles un peu plus grandes) et un **poids** (proportionnel au cube de la taille).
- **Records** par espèce : le plus long, le plus court, le plus lourd, le plus léger. Les battre affiche un tampon « RECORD ! », des confettis et un carillon. La première prise ne compte pas.
- **Carnet des poissons** : bouton 📖 ou touche C. Silhouettes pour les poissons pas encore pêchés.

## Direction artistique et ambiance

- Héros : un **pingouin en ciré jaune** de marin.
- Ambiance **cosy et douce**, formes arrondies, couleurs chaudes.
- Au moment de la prise : le poisson saute hors de l'eau, le pingouin le brandit, une bulle donne le nom, la rareté, le sexe, la taille et le poids, avec une petite fanfare originale.
- Eau animée par shader : courant sur la rivière et le fleuve, houle, remous et écume en mer et sur l'océan. Mouettes.
- Musique douce et nostalgique, composée et synthétisée pour le jeu, avec le bruit des vagues et des mouettes. Boutons 🎵 et 🔊.
- L'équipement se voit : couleur de la canne selon le niveau, appât au bout de la ligne, dés sur un plateau.
- Menu de lancement : titre PECHE SIMULATOR, Jouer, Crédits (« Ata c'est le meilleur »), Quitter.

## Contrôles

- Déplacement : ZQSD, WASD ou flèches.
- Pêcher : bouton « Pêcher », E ou Espace (près du bord du bateau).
- Carnet : 📖 ou C. Menu : Échap ou ☰.

## État actuel et suite

Fait (PR #1 à #7) : socle, moteur de dés, pêche animée, une carte par zone, 100 poissons, pingouin, ambiance et musique, menu, équipement visible, carnet des poissons.

**Prochaine étape : la boutique dans le jeu.** Aujourd'hui on achète les améliorations dans la page `/labo`. Il faut une boutique dans la scène 3D (par exemple un marchand sur le quai ou un menu boutique). Ensuite : polish (modèles, animations, interface).

## Façon de travailler

- Une branche et une PR par fonctionnalité, vers `main`.
- Messages de commit et de PR en français.
- Faire vérifier le jeu dans le navigateur (et joindre des captures) en plus des tests.
