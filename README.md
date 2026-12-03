# Pêche simulator

Jeu de pêche incrémental dans le navigateur (SvelteKit + Threlte). On lance des dés, le score détermine la rareté du poisson, on vend les poissons pour améliorer ses dés et son équipement (canne, appât, bateau) et pêcher des poissons plus rares.

> **Tu débutes ?** Suis le [guide pas à pas](docs/GUIDE-DEBUTANT.md) : compte GitHub, Git Bash, Node.js et test du jeu dans le navigateur. Tout le contexte du projet est dans [CLAUDE.md](CLAUDE.md).

## Lancer le jeu

```sh
npm install
npm run dev
```

Puis ouvrir http://localhost:5173. On pilote son bateau avec ZQSD, WASD ou les flèches dans un monde ouvert (carte : [docs/carte-monde.png](docs/carte-monde.png)). On part de la ville de départ, tout à l'ouest ; la rivière mène au lac, au nord, d'où descend le fleuve jusqu'à la mer. Le bouton « Pêcher » (ou E / espace) arrête le bateau et lance la canne : les dés roulent au-dessus de la tête, s'arrêtent quand ça mord, puis le poisson jaillit : le pingouin lève les ailerons et le poisson 3D tourne sur lui-même au-dessus de lui (environ 6 s, réglable dans `CATCH_ANIMATION` de `data.ts`) pendant que la bulle annonce la prise. On peut relancer ou repartir sans attendre la fin de cette présentation. On commence amarré au ponton de la ville de départ. **Larguer les amarres** : bouton ⛵ ou touche L (les cordes reviennent à bord). **S'amarrer** : près d'un ponton, bouton ⚓ ou touche P ; le bateau vient se ranger le long de la tête du ponton et deux cordes s'accrochent aux bittes. **Le port n'est utilisable qu'amarré** : P ouvre alors son menu, d'où l'on peut voyager vers le port d'une autre zone débloquée (on y arrive déjà amarré). Les pontons sont solides : on rebondit dessus comme sur la terre. La partie est sauvegardée dans le navigateur (localStorage) toutes les 5 secondes et à la fermeture de l'onglet.

## Règles de pêche

1. On lance ses dés (au départ une seule pièce : 1 ou 2). L'appât relance le plus mauvais dé, on garde le meilleur résultat.
2. Score = somme des dés + bonus de la canne.
3. Score effectif = score − difficulté de la zone. Il décide de la rareté : commun, peu commun, rare, épique, légendaire.
4. Chaque zone (8 en tout) a 20 poissons (6 communs, 5 peu communs, 4 rares, 3 épiques, 2 légendaires). Dans une rareté, les premiers sortent plus souvent et valent moins. Valeur : valeur de la rareté × multiplicateur de la zone × 0,8 à 1,4. La liste est dans `src/lib/game/species.ts`. Chaque poisson est un modèle 3D low poly (voir « Affichage des poissons »).
5. On vend, et on achète : améliorer un dé (pièce → d4 → d6 → … → d20), ajouter un dé, qui est toujours une pièce (6 max), canne, appât, bateau (débloque rivière → lac → fleuve → mer → océan, puis marécage avec le cargo, tropiques et pôle avec le chalutier). Toutes les zones sont sur la même carte : en entrant dans une zone, le bateau se transforme en celui de la zone (barque, bateau à moteur, péniche, cargo, chalutier hauturier...). Sans le bon bateau, on bute à la limite de la zone et un message dit lequel il faut. Le marécage est une zone annexe, plus facile que la mer ; les tropiques puis le pôle sont les défis de fin de partie, après l'océan.

## Poissons runiques

- **1 prise sur 256** est runique, quelle que soit l'espèce, la rareté ou la zone. Le tirage est fait une fois par prise, après celui de l'espèce et des mensurations : il ne change pas les chances des raretés ni des espèces.
- **Valeur × 10** : le poisson se vend dix fois son prix. Sur les ~750 lancers qui mènent à l'océan, on en voit environ 3, ce qui accélère la progression d'environ 3,5 % en moyenne (mesuré avec le joueur automatique : chalutier vers le lancer 687 au lieu de 712).
- Le poisson garde son modèle 3D, avec un **reflet violet** qui défile en bandes diagonales sur sa surface (partout où il est en 3D : la prise, la bulle, le carnet).
- **Fête** : halo violet qui pulse, rayons, étincelles qui montent, bannière « ✨ Poisson runique ! ✨ », confettis violets et dorés, fanfare à part, et une présentation plus longue de 2,5 s.
- **Carnet** : un ✨ marque les espèces dont on a pêché un runique ; leur fiche donne le nombre de runiques, leur prix, marque les prises runiques dans l'historique et permet de voir le modèle runique (boutons Normal / ✨ Runique).
- Les anciennes sauvegardes restent valables : aucun poisson n'y est runique.
- Pour tester : dans `/labo`, cocher « Forcer les poissons runiques » rend toutes les prises runiques, au Labo et dans le jeu si on y revient par « Retour au jeu ». Ce réglage n'est pas sauvegardé (il se décoche au rechargement).
- Réglages (chance, multiplicateur, durée en plus, halo, reflet) : `RUNIC` dans `src/lib/game/data.ts`.

Tous les chiffres sont dans `src/lib/game/data.ts`. La page `/labo` (qui sert aussi de boutique pour l'instant) partage la sauvegarde du jeu et permet de jouer la boucle sans 3D, de voir les chances par zone et de lancer un joueur automatique pour mesurer le rythme.

## Inventaire

- Bouton 🎒 (en haut à gauche, avec le nombre de places prises) ou touche `I`. Il s'ouvre partout, amarré ou non.
- **Poissons** : 20 places (`INVENTORY.capacity` dans `data.ts`), un poisson par place, runique ou non. **Inventaire plein = on ne peut plus pêcher** : un message le dit et le bouton 🎒 clignote en rouge. On vend un poisson, toute une espèce ou tout l'inventaire. La vente passe par `canSell` (`progression.ts`) : c'est le seul endroit à changer pour réserver la vente à un port plus tard.
- **Équipement** : toutes les cannes et tous les appâts achetés restent dans l'inventaire (`bestRod`, `bestBait`) ; on choisit celui qu'on a en main. Déséquiper reprend la canne en bambou ou le pain. Les dés peuvent être rangés dans le sac (`spareDice`) ou ressortis ; il en faut au moins un, et 6 au plus en tout. La boutique propose toujours la canne et l'appât suivant le meilleur possédé, et compte les dés du sac.
- **Habits** du pingouin (`wardrobe.ts`, dessinés dans `Penguin.svelte`) : tête (chapeau de marin, bonnet, casquette, chapeau de paille), corps (ciré jaune, marinière, gilet de sauvetage, pull), cou (écharpe, nœud papillon), et « Rien » partout. Aperçu 3D qui tourne. Purement décoratifs, tous offerts pour l'instant (pas encore de boutique d'habits).
- Les vieilles sauvegardes gardent leur équipement en main comme meilleur possédé, un sac vide et la tenue jaune d'origine.

## Ville des castors

- C'est la ville de départ, juste au-dessus du ponton de la rivière. Amarré : « 🚶 Descendre à terre » (touche `T`), puis le pingouin monte à pied jusqu'à la place, tout en bois. Des castors s'y promènent.
- 5 maisons en rondins où l'on entre (« 🚪 Entrer » ou `E`, petit chargement, puis on ne voit que l'intérieur) :
  - **chantier naval** : le castor Barnabé vend les bateaux ;
  - **casino** : Rosalie vend les dés (améliorations, pièces en plus) ;
  - **magasin de pêche** : Gaston vend les cannes, les appâts et les boussoles ;
  - **grand aquarium** : une salle par zone ; on fait don de ses poissons (au lieu de les vendre) et ils nagent dans le bassin de leur salle, avec la liste des dons ;
  - **maison du pingouin** : chez soi, avec un bouton pour changer de tenue.
- Retour : au bout du ponton, « ⛵ Remonter à bord » (`T`).
- Logique : `src/lib/game/village.ts`, `shops.ts`, `aquarium.ts` (testées dans `village.spec.ts` et `interiors.spec.ts`). Affichage : `src/lib/components/village/`.

## Bancs de poissons et boussole

- La **boussole** s'achète puis s'améliore dans la boutique (4 niveaux, `COMPASSES` dans `data.ts`). Sans elle, les bancs restent invisibles.
- Chaque zone a **3 bancs** (cercle d'eau sombre, ombres de poissons qui tournent, bulles, un poisson qui saute). Ils changent de place toutes les 4 minutes et se dispersent après quelques prises.
- Dans un banc, quand le lancer tombe sur la rareté de son poisson, c'est lui qui mord le plus souvent. Le banc ne change pas la rareté.
- En haut à gauche, l'aiguille pointe le banc le plus proche, avec sa distance. Près d'un banc, une fiche en dit plus selon le niveau : rien (1), la rareté (2), l'espèce et le nombre restant (3), la chance par lancer (4).
- Logique : `src/lib/game/schools.ts` (testée dans `schools.spec.ts`). Affichage : `Schools.svelte` et `CompassHud.svelte`.

## Carnet des poissons

- Bouton 📖 ou touche `C` en jeu : les 160 poissons, rangés par zone (silhouette tant qu'ils ne sont pas pêchés), avec pour chacun la taille et le poids de référence, le nombre de prises, mâles et femelles, les records et les 10 dernières prises.
- Chaque poisson pêché a un sexe, une taille et un poids tirés autour de sa référence (`src/lib/game/measures.ts`) : taille ±18 % environ, femelles un peu plus grandes, poids proportionnel au cube de la taille avec un facteur d'embonpoint.
- Le plus long, le plus court, le plus lourd et le plus léger de chaque espèce sont des records : les battre déclenche le tampon « RECORD ! », des confettis et un carillon. La première prise d'une espèce ne compte pas comme record.
- Pour observer tous les poissons sans les pêcher : dans `/labo`, cocher « Tout voir dans le carnet », puis revenir au jeu par « Retour au jeu ». Les 160 espèces s'affichent (bordure en pointillés pour celles pas encore pêchées), avec leur modèle 3D et leur version runique. C'est un simple affichage : les compteurs et la sauvegarde ne changent pas, et la case se décoche au rechargement.
- La sauvegarde garde les stats par espèce, les 50 dernières prises et le nombre de poissons runiques pêchés par espèce.

## Végétation des rives

Chaque zone a ses plantes, des deux côtés de l'eau (`src/lib/game/decor.ts`, réglages dans `VEGETATION`) :

- **Rivière** : chênes et buis, buissons, roseaux.
- **Lac** : peupliers, bouleaux, buissons, roseaux.
- **Fleuve** : saules pleureurs, feuillus, buissons, roseaux.
- **Mer** : cocotiers et herbes de dune.
- **Marécage** : cyprès, arbres morts, souches, roseaux.
- **Côte de l'océan** : pins et herbes de dune.
- **Tropiques** : palmiers, cocotiers, bananiers, fougères, fleurs.
- **Pôle** : petits blocs de glace et congères sur la banquise.
- **Ville de départ** : massifs de fleurs, buissons et buis entre les maisons.
- **Prairies** de l'ouest : quelques arbres et buissons épars.

**La caméra voit toujours le bateau.** Elle est au sud du bateau et regarde vers le nord. Une berge qui a de l'eau juste au nord (à moins du recul de la caméra de la zone + 3 unités) est donc entre la caméra et le bateau : on n'y met que des plantes basses (1,2 unité au plus : buissons, fleurs, herbes, glace). Les grands arbres vont sur les autres berges.

Les plantes se **serrent au bord de l'eau**. La densité est maximale jusqu'à 5 unités de l'eau, puis baisse vite au-delà (`VEGETATION.falloff`) : les rives sont fournies et la terre derrière reste aérée.

**Ombres** : la zone où le soleil projette des ombres est recadrée à chaque image sur ce que voit la caméra (`src/lib/components/shadowFit.ts`). Avec les grands bateaux, dont la caméra est plus haute, on ne voit plus la limite des ombres.

Le décor immobile est fusionné par carré de 20 unités : un seul maillage par carré, avec les couleurs portées par les sommets et une seule matière (`src/lib/components/decorMeshes.ts`). Seuls les carrés proches du bateau sont construits, et ceux qui s'éloignent sont libérés. La végétation ne change rien aux collisions : le bateau ne bute que sur la terre de la carte.

## Un monde vivant

**Effets d'ambiance par zone** (`src/lib/game/ambience.ts`, rendu dans `Weather.svelte`) :
- **Vent** : les arbres, les palmiers, les roseaux et les herbes se balancent par rafales, plus fort en mer, sur l'océan et au pôle. Des traînées de vent filent dans l'air au large.
- **Vagues** : des moutons d'écume naissent et s'effacent sur l'eau de la mer, de l'océan, des tropiques et du pôle, jamais sur la terre.
- **Feuilles** qui tombent en tourbillonnant sur la rivière, le lac et le fleuve (un peu au marais).
- **Neige** au pôle.

En changeant de zone, on passe d'une ambiance à l'autre en douceur.

**Animaux** (`src/lib/game/wildlife.ts`, modèles dans `components/wildlife/`). Ils sont placés une fois pour toutes, et leurs mouvements sont des fonctions du temps, testées :
- **Crabes** qui marchent de côté sur les plages de la mer, de l'océan et des tropiques.
- **Écureuils** qui sautillent au pied des arbres puis grimpent au tronc (rivière, lac, fleuve).
- **Martins-pêcheurs** perchés sur les roseaux qui plongent dans l'eau et reviennent.
- **Baleines** au large de l'océan : elles remontent, soufflent, nagent en surface puis sondent en montrant la queue.
- **Dauphins** en bandes de trois qui sautent hors de l'eau (mer, océan, tropiques).
- **Ours polaires** qui font le tour des icebergs ou se promènent sur la banquise.
- **Lézards rouges** qui filent d'un point à l'autre sur les rives du marais.

Seuls les animaux proches du bateau sont animés et dessinés. Les nombres et les distances se règlent dans `WILDLIFE`.

## Affichage des poissons

Les poissons sont des **modèles 3D low poly générés par le code**, sans fichier de modèle ni image :

- `src/lib/game/fishModel.ts` (logique pure, testée) traduit ce que `species.ts` dit de chaque espèce en paramètres 3D : archétype de corps, proportions, queue, nageoires, œil, couleurs, motif, barbillons. L'embonpoint de l'espèce (poids de référence rapporté au cube de sa longueur) rend les poissons lourds plus ronds. Une petite variation propre à chaque espèce évite que deux poissons du même archétype soient identiques.
- 9 archétypes : **fuselé** (truites, perches, morues…), **élancé** (brochets, harengs, sandres…), **disque** (carpes, brèmes, poissons-papillons…), **plat** (sole, turbot, flétans, les deux yeux du même côté), **raie** (corps à plat et queue en fouet), **anguille** (anguilles, lamproies, murène…), **rostre** (espadon, marlin, voilier, lépisostés), **requin** (requins, esturgeon), **trapu** (silures, mérous, baudroie…).
- `src/lib/components/fish/` crée les maillages : quelques centaines de triangles par poisson, facettes visibles (flat shading), couleurs portées par les sommets, une seule matière partagée. La géométrie de chaque espèce est mise en cache et libérée (`dispose`) quand plus rien ne l'affiche.
- **Écran de prise** : le poisson jaillit en 3D dans la scène, à une taille qui suit sa longueur mesurée, puis apparaît dans la bulle où il nage sur place (la queue bat, le corps ondule). La bulle garde un seul canvas 3D pour toute la partie.
- **Carnet** : la liste affiche des vignettes rendues une seule fois par espèce par un moteur 3D partagé (le défilement reste fluide) ; seul le poisson ouvert a son modèle 3D animé. Les poissons pas encore pêchés restent en silhouette. Dans la fiche et la bulle, un poisson plus grand ou plus petit que l'adulte typique de son espèce est montré plus grand ou plus petit.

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
