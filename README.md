# Pêche simulator

Jeu de pêche incrémental dans le navigateur (SvelteKit + Threlte). On lance des dés, le score détermine la rareté du poisson, on vend les poissons pour améliorer ses dés et son équipement (canne, appât, bateau) et pêcher des poissons plus rares.

> **Tu débutes ?** Suis le [guide pas à pas](docs/GUIDE-DEBUTANT.md) : compte GitHub, Git Bash, Node.js et test du jeu dans le navigateur. Tout le contexte du projet est dans [CLAUDE.md](CLAUDE.md).

## Lancer le jeu

```sh
npm install
npm run dev
```

Puis ouvrir http://localhost:5173. On pilote son bateau avec ZQSD, WASD ou les flèches dans un monde ouvert (carte : [docs/carte-monde.png](docs/carte-monde.png)). Le bouton « Pêcher » (ou E / espace) arrête le bateau et lance la canne : les dés roulent au-dessus de la tête, s'arrêtent quand ça mord, et le poisson s'affiche selon sa rareté. Près d'un port, le bouton ⚓ (ou P) permet de se téléporter vers le port d'une autre zone débloquée. La partie est sauvegardée dans le navigateur (localStorage) toutes les 5 secondes et à la fermeture de l'onglet.

## Règles de pêche

1. On lance ses dés (au départ 2d6). L'appât relance le plus mauvais dé, on garde le meilleur résultat.
2. Score = somme des dés + bonus de la canne.
3. Score effectif = score − difficulté de la zone. Il décide de la rareté : commun, peu commun, rare, épique, légendaire.
4. Chaque zone (8 en tout) a 20 poissons (6 communs, 5 peu communs, 4 rares, 3 épiques, 2 légendaires). Dans une rareté, les premiers sortent plus souvent et valent moins. Valeur : valeur de la rareté × multiplicateur de la zone × 0,8 à 1,4. La liste est dans `src/lib/game/species.ts`, les sprites sont dessinés en SVG par `sprite.ts`.
5. On vend, et on achète : améliorer un dé (d4 → d6 → … → d20), ajouter un dé (6 max), canne, appât, bateau (débloque rivière → lac → fleuve → mer → océan, puis marécage avec le cargo, tropiques et pôle avec le chalutier). Toutes les zones sont sur la même carte : en entrant dans une zone, le bateau se transforme en celui de la zone (barque, bateau à moteur, péniche, cargo, chalutier hauturier...). Sans le bon bateau, on bute à la limite de la zone et un message dit lequel il faut. Le marécage est une zone annexe, plus facile que la mer ; les tropiques puis le pôle sont les défis de fin de partie, après l'océan.

Tous les chiffres sont dans `src/lib/game/data.ts`. La page `/labo` (qui sert aussi de boutique pour l'instant) partage la sauvegarde du jeu et permet de jouer la boucle sans 3D, de voir les chances par zone et de lancer un joueur automatique pour mesurer le rythme.

## Carnet des poissons

- Bouton 📖 ou touche `C` en jeu : les 160 poissons, rangés par zone (silhouette tant qu'ils ne sont pas pêchés), avec pour chacun la taille et le poids de référence, le nombre de prises, mâles et femelles, les records et les 10 dernières prises.
- Chaque poisson pêché a un sexe, une taille et un poids tirés autour de sa référence (`src/lib/game/measures.ts`) : taille ±18 % environ, femelles un peu plus grandes, poids proportionnel au cube de la taille avec un facteur d'embonpoint.
- Le plus long, le plus court, le plus lourd et le plus léger de chaque espèce sont des records : les battre déclenche le tampon « RECORD ! », des confettis et un carillon. La première prise d'une espèce ne compte pas comme record.
- La sauvegarde garde les stats par espèce et les 50 dernières prises.

## Ambiance

- Menu de lancement (Jouer, Crédits, Quitter), Échap pour y revenir.
- Eau animée par un shader (`Water.svelte`) : courant sur la rivière et le fleuve, houle et écume en mer et sur l'océan, écume et sillage autour de la coque. Mouettes au-dessus du bateau.
- Sons synthétisés en Web Audio (`audio.ts`), sans fichier : vagues selon la zone, cris de mouettes, fanfare de prise et une mélodie douce composée pour le jeu. Boutons 🎵 et 🔊.
- L'équipement se voit : couleur de la canne selon son niveau, appât au bout de la ligne et dans sa boîte, dés sur un plateau (forme et couleur selon les faces).

## Commandes

- `npm test` : tests unitaires (Vitest)
- `npm run check` : vérification des types
- `npm run build` : build statique dans `build/`

## Organisation

- `src/lib/game/` : logique du jeu, sans 3D : carte du monde (`map.ts`), navigation, sauvegarde, état, dés, progression, simulation d'équilibrage.
- `src/lib/components/` : scène 3D Threlte et interface.
