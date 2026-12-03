# Pêche simulator : contexte pour Claude

Ce fichier donne tout le contexte du projet à Claude (ou à toute personne qui le reprend). Il est lu automatiquement par Claude Code au début de chaque session. Garde-le à jour quand une décision importante est prise.

Le guide pour débuter (GitHub, Git, Node.js, tester le jeu) est dans [docs/GUIDE-DEBUTANT.md](docs/GUIDE-DEBUTANT.md).

## Vision

Un jeu de pêche **incrémental** dans le navigateur, en vue de dessus, en **low-poly**, dans un **monde ouvert** où l'on navigue d'une zone à l'autre. Le cœur du jeu, ce sont des **lancers de dés** : on lance ses dés, on obtient un score, et ce score décide de la rareté du poisson pêché, donc de sa valeur. On vend les poissons pour améliorer ses dés ou acheter de l'équipement, afin de faire de plus gros scores et de pêcher des poissons plus rares.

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
  - `species.ts` : les 160 poissons (20 par zone), avec leur forme, leurs couleurs et leur motif.
  - `fishModel.ts` : paramètres des modèles 3D des poissons (9 archétypes de corps, proportions, nageoires, couleurs) et taille affichée selon la longueur mesurée. Les maillages sont construits dans `src/lib/components/fish/` (géométries en cache, libérées quand plus rien ne les affiche).
  - `measures.ts` : taille et poids de référence, tirage du sexe/taille/poids, records.
  - `progression.ts` : enregistrer une prise, vendre (`sellFish`, `sellAll`, derrière `canSell`), places de l'inventaire (`inventoryFull`), acheter, voyager.
  - `schools.ts` : **bancs de poissons** (place et poisson = fonction pure de la zone et de l'époque, banc où l'on est, le plus proche, attirance, ce que révèle la boussole, chance par lancer). Réglages : `SCHOOLS` et `COMPASSES` dans `data.ts`.
  - `shops.ts` : les **boutiques** de la ville des castors (qui vend quoi, castor, catalogue avec ce qu'on possède). `aquarium.ts` : le **grand aquarium** (dons, une salle par zone, liste des dons).
  - `village.ts` : **la ville des castors** (place, 5 maisons, chemin depuis le ponton de la ville de départ, où le pingouin peut marcher `walkable`, pas du pingouin `stepWalker`, maison devant laquelle on se tient, castors et leur pose = fonction pure du temps `beaverPose`). Dessinée par `components/village/` (`Village.svelte`, `LogHouse.svelte`, `Beaver.svelte`, `WalkingPenguin.svelte`, et pour les intérieurs `Interior.svelte` (3D), `InteriorPanel.svelte` (boutiques, aquarium) et `LoadingDoor.svelte` (chargement en passant une porte)).
  - `equipment.ts` : équiper / déséquiper cannes, appâts et dés. `wardrobe.ts` : habits du pingouin (emplacements tête, corps, cou).
  - `save.ts` : sauvegarde localStorage (version 3 : position du bateau sur la carte) avec migration des anciennes sauvegardes (v1 et v2 : bateau remis au port de sa zone). Champs de l'inventaire : `bestRod`, `bestBait`, `spareDice`, `wardrobe` (absents des vieilles sauvegardes = équipement en main, sac vide, tenue jaune).
  - `fishing.ts` + `fishing.svelte.ts` : déroulé d'une pêche (lancer, attente, ferrage, résultat).
  - `map.ts` : **la carte du monde ouvert** (formes d'eau de chaque zone, terres, ports). `docs/carte-monde.png` en est l'image (générée depuis ce fichier) ; `docs/carte-monde-v1.png` est le dessin d'origine. `zonesAt(x, z)` dit dans quelle(s) zone(s) on est.
  - `navigation.ts` : pilotage du bateau (accélération, virage, collisions avec la terre **et les pontons**, blocage à l'entrée d'une zone fermée, changement de zone). `hull.ts` : rectangle de la coque et test de chevauchement de rectangles.
  - `docks.ts` : **les pontons** (collés à la côte, tête en T, bittes d'amarrage, place du bateau amarré, rectangles de collision). Ceux de la mer et de l'océan gardent leur forme d'origine (océan sur flotteurs).
  - `mooring.ts` : **amarrage** (libre → approche → attache → amarré → largage), fonctions pures. Réglages : `MOORING` dans `data.ts`.
  - `portServices.ts` : ce qu'on peut faire au port (un onglet par service dans `PortMenu.svelte`).
  - `world.ts` : apparence du bateau et de l'ambiance de chaque zone. `movement.ts` : direction des touches.
  - `decor.ts` : décor du monde (maisons, rochers, et la végétation des rives par zone : chênes et buis sur la rivière, peupliers et bouleaux au lac, saules sur le fleuve, cocotiers en mer, cyprès au marécage, bananiers et fougères aux tropiques, blocs de glace au pôle), placé une fois pour toutes. Réglages : `VEGETATION`. **Règle de la caméra** : sur une berge qui a de l'eau juste au nord (côté caméra), seulement des plantes basses (`maxHeightAt`, testé). Les plantes se serrent au bord de l'eau (`VEGETATION.falloff`). Le rendu fusionne le décor immobile par carré de 20 unités (`components/decorMeshes.ts`, une matière, couleurs par sommet).
  - `ambience.ts` : effets de chaque zone (vent, moutons d'écume, feuilles, neige), rendus par `components/Weather.svelte` (particules calculées par la carte graphique ; balancement des plantes dans le shader du décor, `DECOR_WIND`).
  - `wildlife.ts` : animaux (crabes, écureuils, martins-pêcheurs, baleines, dauphins, ours polaires, lézards rouges) : placement fixe et pose = fonction pure du temps (`animalPose`, testée). Modèles low poly dans `components/wildlife/`, seuls les animaux proches sont dessinés. Réglages : `WILDLIFE`.
  - `audio.ts` : tous les sons synthétisés en Web Audio (aucun fichier audio).
  - `gear.ts` : apparence de l'équipement (couleur de canne, appât, dés).
  - `simulate.ts` : joueur automatique pour mesurer le rythme de progression.
- `src/lib/components/` : scène 3D Threlte et interface (`fish/` modèles 3D des poissons, vignettes du carnet et visionneuse, `World.svelte` terrain et décor, `Port.svelte`, `PortMenu.svelte`, `Hud.svelte`, `MainMenu.svelte`, `FishBook.svelte`, `InventoryPanel.svelte`, `Schools.svelte` (bancs dans l'eau), `CompassHud.svelte` (boussole et fiche du banc), `Player.svelte` (le pêcheur, qui dessine `Penguin.svelte` : le pingouin et ses habits, aussi utilisé par l'aperçu de l'inventaire), `Water.svelte`...).
- `src/routes/+page.svelte` : le jeu. `src/routes/labo/` : page « Labo » sans 3D qui partage la sauvegarde ; on y achète encore tout, mais c'est maintenant un **outil de test** (les vraies boutiques sont dans la ville des castors).

Conventions : la logique va dans `src/lib/game/` avec des tests, l'affichage dans les composants. Les fonctions aléatoires prennent un `rng` en paramètre pour être testables. Les touches clavier utilisent `e.code` (marche en AZERTY et QWERTY).

## Règles du jeu

1. On commence avec **une seule pièce** (un « dé » à 2 faces : 1 ou 2), donc seulement des poissons communs au tout début.
2. **Appât** : relance le plus mauvais dé, on garde le meilleur résultat (Pain 0, Asticots 1, Vers de terre 2, Leurre souple 3, Leurre doré 4 relances).
3. **Canne** : bonus ajouté au score (Bambou +0, Fibre +1, Carbone +2, Compétition +4, Maître +6, Légendaire +9).
4. **Score effectif = somme des dés + bonus de canne − difficulté de la zone.**
5. Rareté selon le score effectif : Commun (0+), Peu commun (7+), Rare (11+), Épique (16+), Légendaire (22+).
6. Dés : on peut monter le plus petit dé d'un cran (**pièce → d4 → d6 → d8 → d10 → d12 → d20**) ou ajouter un dé, qui est **toujours une pièce** (6 maximum). Prix : `DICE_PRICES` dans `data.ts` (amélioration 6 × 1,33^crans déjà faits, pièce en plus 30 × 5^(dés − 1)). Dans le Labo et le HUD, la pièce s'appelle « pièce » (`dieName` dans `gear.ts`) ; elle est ronde et dorée.
7. Les prix sont dans `data.ts`. Ils ont été réglés pour qu'on atteigne l'océan en environ 750 lancers (vérifiable avec le joueur automatique du Labo). Avec le départ à une pièce (médiane sur 8 parties) : lac vers 40 lancers, fleuve 70, mer 180, chalutier 745 ; 6 d20 vers 970 lancers.

## Monde ouvert, zones et bateaux

Toutes les zones sont sur une seule carte (`docs/carte-monde.png`, tracée dans `map.ts`). On navigue de l'une à l'autre sans changement de scène. Le chemin suit l'ordre de progression : la **ville de départ** est tout à l'ouest, la **rivière** part de la ville et se jette dans le **lac**, au nord ; le lac est la source du **fleuve**, qui descend jusqu'à la **mer**.

- **Le bateau se transforme** en celui de la zone où l'on entre (une gerbe d'écume masque le changement). Les zones se chevauchent un peu à leurs frontières : on garde son bateau tant qu'on est dans le chevauchement, pour ne pas changer sans arrêt.
- **Une zone sans le bon bateau est bloquée** : le bateau s'arrête à la limite et un message dit quel bateau il faut.
- **Contre la terre, le bateau rebondit** (berge, île, rochers, banquise) : il repart vers le large avec une partie de sa vitesse, tangue un instant, une gerbe d'écume jaillit au point de contact et un petit « bonk » se fait entendre. Il ne peut plus rester coincé (test qui pousse le bateau contre six rives dans toutes les directions). Réglages : `SHIP_BOUNCE` dans `data.ts`.
- La rivière ne touche pas le fleuve : avec la barque, on bute à l'entrée du lac ; avec le bateau à moteur, on bute à l'entrée du fleuve. (Il y avait une écluse quand la rivière traversait le fleuve ; elle a disparu avec le nouveau tracé.)
- **Ports et amarrage** : un ponton par zone, collé à la côte (sauf la mer et l'océan, sur flotteurs), avec une tête en T et deux bittes. On heurte les pontons comme la terre (rebond).
  - Près d'un ponton : bouton « ⚓ S'amarrer » ou touche P. Le bateau glisse à sa place le long de la tête (s'il est collé au ponton, il recule d'abord, pivote, puis accoste), deux cordes volent jusqu'aux bittes et se tendent.
  - **Amarré, et seulement amarré**, on peut utiliser le port (P ouvre son menu). Le bateau ne bouge plus. « ⛵ Larguer » (touche L) : les cordes reviennent à bord et on repart.
  - Se téléporter vers un autre port : on y arrive **déjà amarré**. Une nouvelle partie commence amarrée à la ville de départ. La sauvegarde retient `moored`.
  - **Toute nouvelle fonctionnalité de port s'ajoute comme service** dans `portServices.ts` (+ sa section dans `PortMenu.svelte`) : elle n'est alors accessible qu'amarré, comme voulu. Le raccourci « Y aller » après l'achat d'un bateau ne s'affiche qu'amarré.
- **Acheter un bateau ne téléporte plus** : une annonce propose d'aller au port de la nouvelle zone.

| Zone | Bateau | Bateau à posséder | Difficulté | Valeur × |
|---|---|---|---|---|
| Rivière | Barque | Barque (départ) | 0 | 1 |
| Lac | Bateau à moteur | Bateau à moteur | 3 | 2 |
| Fleuve | Péniche | Péniche | 6 | 3,5 |
| Mer | Cargo | Cargo | 10 | 6 |
| Marécage | Hydroglisseur | Cargo | 8 | 5 |
| Océan | Chalutier hauturier | Chalutier hauturier | 15 | 10 |
| Tropiques | Catamaran | Chalutier hauturier | 26 | 12 |
| Pôle | Brise-glace | Chalutier hauturier | 36 | 14 |

L'hydroglisseur, le catamaran et le brise-glace ne s'achètent pas : ce sont les bateaux de ces zones.

Équilibrage des zones annexes (vérifié avec le joueur automatique) : le **marécage** rapporte plus que la mer à l'arrivée du cargo, puis moins quand l'équipement monte. Avec le chalutier, l'**océan** est le meilleur coin au début, les **tropiques** ensuite, et le **pôle** est le défi final, rentable seulement avec un équipement presque au maximum.

Une zone posée sur la carte sans ses poissons peut être marquée `comingSoon` dans `data.ts` : elle reste fermée avec le message « bientôt disponible ».

Note : la demande initiale disait « péniche sur l'océan ». Une péniche est un bateau fluvial, donc elle a été placée sur le fleuve, et le propriétaire en a été informé.

## Ville des castors (à pied)

- **C'est la ville de départ**, tout à l'ouest, juste au nord du ponton de la rivière (elle a remplacé l'ancienne ville sur fond gris et ses 12 maisons génériques). Style tout en bois : maisons en rondins, palissade, souches rongées en pointe, piles de bûches, lanternes, totem au milieu de la place.
- **Y aller** : amarré au ponton de la ville de départ, bouton « 🚶 Descendre à terre » ou touche **T**. Le pingouin pose le pied sur le ponton et marche (ZQSD / WASD / flèches) sur le chemin qui longe la rive jusqu'à la place. Au bout du ponton, « ⛵ Remonter à bord » (T). À pied : pas de pêche, pas de port ; inventaire, carnet et menu restent ouverts.
- Le pingouin ne marche que sur le ponton, le chemin et la place (`walkable`), et glisse le long des maisons. La caméra le suit (plus près que celle du bateau, un peu en avant), et le décor, l'eau et les animaux se chargent autour de lui.
- **5 maisons** en arc au nord de la place, porte vers la caméra : chantier naval, grand aquarium, **maison du pingouin au centre**, magasin de pêche, casino.
- **Entrer** : devant une porte, bouton « 🚪 Entrer » ou **E**. Petit écran de chargement (`LoadingDoor`, 0,9 s), puis **on ne voit plus que l'intérieur** (le dehors est caché, pas détruit ; caméra fixe ; panneau à droite). Sortir : « 🚪 Sortir », **E** ou **Échap** : on réapparaît devant la porte.
  - **Chantier naval** : Barnabé vend les **bateaux** (tous listés : à toi / suivant / verrouillé) ; la maquette du prochain bateau est sur son ber.
  - **Casino** : Rosalie vend les **dés** (améliorer le plus petit, ajouter une pièce) ; tapis vert, dés qui tournent, piles de pièces.
  - **Magasin de pêche** : Gaston vend les **cannes, les appâts et les boussoles** (la boussole n'avait pas de maison attitrée : elle est ici).
  - **Grand aquarium** : Sidonie, la conservatrice. **Une salle par zone** (8), changée avec ◀ ▶ (ou Q / D). On **fait don** d'un poisson de l'inventaire au lieu de le vendre (un par espèce ; un runique peut remplacer plus tard le même poisson normal) : il nage dans le grand bassin de la salle de sa zone. Onglets « Salles », « Faire un don », « Liste des dons ». Sauvegardé dans `aquarium` (absent des vieilles sauvegardes = vide).
  - **Maison du pingouin** : lit, cheminée qui crépite, tapis, tableau ; bouton « 👕 Changer de tenue » (inventaire, onglet Habits). Pas d'autre fonction pour l'instant.
- Les achats passent toujours par `buy` (progression.ts). La vente des poissons reste dans l'inventaire.
- **Castors** : 7 qui se promènent (deux portent une bûche, deux petits jouent autour du totem, un regarde l'aquarium, un accueille à l'entrée). Modèle original : corps brun rond, museau clair, deux grandes dents, gros yeux du jeu, large queue plate quadrillée. La demande citait Quenotor comme inspiration : on a gardé l'idée (grande queue, dents qui dépassent) sans reprendre son dessin.
- Pas sauvegardé (ni la promenade ni la maison où l'on est) : au rechargement, on se retrouve à bord, amarré. En dev, `__game.walker` donne la position du pingouin à pied.

## Inventaire

- Bouton 🎒 ou touche I, partout. Trois onglets : Poissons, Équipement, Habits.
- **Places** : `INVENTORY.capacity` (20) dans `data.ts`, un poisson = une place (runiques compris). **Inventaire plein : on ne peut plus pêcher** (`castLine` renvoie null, `Fishing.start` refuse, le HUD le signale).
- **Vente** depuis l'inventaire pour l'instant (un, une espèce, tout). Le propriétaire veut la changer plus tard : toute la vente passe par `canSell` dans `progression.ts` (par exemple pour la réserver à un service du port).
- **Équipement** : on garde toutes les cannes et tous les appâts achetés (le meilleur possédé suffit : on possède ceux d'avant), on choisit celui en main ; déséquiper = bambou / pain. Les dés se rangent dans le sac (`spareDice`) : au moins 1 lancé, 6 en tout au maximum. Un achat s'équipe tout de suite.
- **Habits** : purement décoratifs, tous offerts au départ pour l'instant (`STARTER_CLOTHES`). Un nouvel habit = une entrée dans `CLOTHES` (`wardrobe.ts`) + son dessin dans `Penguin.svelte`.

## Bancs de poissons et boussole

- **Boussole** (achetée puis améliorée dans la boutique, `COMPASSES`, sauvegardée dans `compass`) : niveau 1 Boussole (250) montre les bancs et pointe le plus proche ; 2 Boussole graduée (2 500) dit la rareté ; 3 Boussole de navigateur (15 000) dit l'espèce et combien il en reste ; 4 Boussole d'astronome (80 000) donne la chance exacte par lancer. Chaque amélioration ajoute aussi un peu d'attirance (`focusBonus`).
- **Sans boussole, pas de banc** : ils ne s'affichent pas et n'ont aucun effet.
- **Bancs** : 3 par zone, dans l'eau libre de la zone (loin de la terre et des pontons), d'un poisson peu commun, rare, épique ou légendaire (jamais commun). Ils changent tous de place toutes les 4 minutes (`SCHOOLS.lifetime`) et se dispersent après quelques prises de leur poisson (`SCHOOLS.size`, compté en mémoire, pas sauvegardé).
- **Effet** : le bateau dans le cercle du banc, quand le lancer tombe sur la rareté du poisson du banc, c'est lui qui mord avec la probabilité `focus` (75 % pour un peu commun à 45 % pour un légendaire, + bonus de la boussole). **Le banc ne change jamais la rareté** : il faut toujours le score pour l'attraper. Hors d'un banc, les tirages sont exactement les mêmes qu'avant. La bulle de prise affiche « 🧭 Du banc ».
- Mesuré : pour le poisson visé, la chance passe d'environ 6 % à 30-50 % par lancer selon la rareté et le niveau de boussole.
- Le joueur automatique (`simulate.ts`) n'achète pas la boussole (il ne navigue pas jusqu'aux bancs) : le rythme mesuré ne change pas.
- En mode dev, `__game` dans la console donne la partie (par exemple pour placer le bateau dans un banc).

## Poissons et carnet

- 160 espèces (20 par zone : 6 communs, 5 peu communs, 4 rares, 3 épiques, 2 légendaires). Dans une rareté, les premiers sortent plus souvent et valent moins.
- Chaque espèce a une **taille et un poids de référence** réalistes (`measures.ts`).
- Chaque prise tire un **sexe** (mâle ♂ / femelle ♀), une **taille** (environ ±18 %, femelles un peu plus grandes) et un **poids** (proportionnel au cube de la taille).
- **Records** par espèce : le plus long, le plus court, le plus lourd, le plus léger. Les battre affiche un tampon « RECORD ! », des confettis et un carillon. La première prise ne compte pas.
- **Carnet des poissons** : bouton 📖 ou touche C. Silhouettes pour les poissons pas encore pêchés. Case « Tout voir dans le carnet » du Labo (`labo.revealBook`, en mémoire seulement) : montre toutes les espèces et leur version runique, sans toucher à la sauvegarde (`book.ts`).
- **Poissons runiques** (l'équivalent des « shinys ») : 1 prise sur 256, tirée en dernier (n'influence ni rareté ni espèce), valeur ×10, reflet violet en seconde passe (`fish/runicMaterial.ts`, matière partagée), fête dans `RunicFx.svelte`, fanfare `playRunicJingle`, présentation +2,5 s. Stock à part (`runicInventory`) et compte par espèce (`runics`) dans la sauvegarde (absents des vieilles sauvegardes = aucun runique). Réglages : `RUNIC` dans `data.ts`. Case « Forcer les poissons runiques » du Labo (`labo.svelte.ts`, en mémoire seulement).
- Les poissons sont des **modèles 3D low poly générés par le code** (pas de fichiers de modèles). La liste du carnet utilise des vignettes rendues une fois par espèce ; seul le poisson ouvert ou pêché a un modèle 3D animé.

## Direction artistique et ambiance

- Héros : un **pingouin en ciré jaune** de marin (tenue de départ ; d'autres habits se mettent depuis l'inventaire).
- **Gros yeux ronds « un peu bêbêtes »** (`components/CuteEye.svelte` : blanc ovale, grand iris bleu nuit, pupille, gros reflet, clignement) pour le pingouin, les manchots, les mouettes, les martins-pêcheurs, les lézards et les dauphins. Version `simple` (3 objets au lieu de 6) pour les petites bêtes vues de loin.
- Ambiance **cosy et douce**, formes arrondies, couleurs chaudes.
- Au moment de la prise : le poisson saute hors de l'eau, le pingouin lève les ailerons et le poisson 3D tourne sur lui-même au-dessus de lui (plus lentement pour les raretés élevées), flotte, puis rapetisse et disparaît. Une bulle donne le nom, la rareté, le sexe, la taille et le poids, avec une petite fanfare originale. Durées et réglages : `CATCH_ANIMATION` dans `data.ts` (entrée 0,9 s, présentation 6 s) ; la présentation ne bloque pas les contrôles.
- Ombres : la zone d'ombre du soleil suit ce que voit la caméra (`components/shadowFit.ts`, testé), quelle que soit la hauteur de la caméra du bateau.
- Eau animée par shader : courant sur la rivière et le fleuve, houle, remous et écume en mer et sur l'océan. Le sillage suit la trace réelle de la poupe (`wakeTrail.ts`) avec un motif ancré dans le monde : il ne saute pas, suit les virages et s'efface à l'arrêt (réglages `WAKE` en haut de `Water.svelte`). Mouettes.
- Musique douce et nostalgique, composée et synthétisée pour le jeu, avec le bruit des vagues et des mouettes. Boutons 🎵 et 🔊.
- L'équipement se voit : couleur de la canne selon le niveau, appât au bout de la ligne, dés sur un plateau.
- Menu de lancement : titre PECHE SIMULATOR, Jouer, Crédits (« Ata c'est le meilleur »), Quitter.

## Contrôles

- Naviguer : ZQSD, WASD ou flèches (le haut de l'écran est le nord de la carte).
- Pêcher : bouton « Pêcher », E ou Espace (le bateau s'arrête et le pingouin lance sa ligne depuis le bastingage).
- S'amarrer / ouvrir le port : bouton ⚓ ou P. Larguer les amarres : bouton ⛵ ou L.
- À terre (ville des castors) : bouton 🚶 / ⛵ ou T, amarré au ponton de la ville de départ. Entrer / sortir d'une maison : 🚪 ou E (Échap pour sortir).
- À l'aquarium : ◀ ▶ (flèches, Q / D) pour changer de salle.
- Inventaire : 🎒 ou I. Carnet : 📖 ou C. Menu : Échap ou ☰.

## État actuel et suite

Fait (PR #1 à #18) : socle, moteur de dés, pêche animée, une carte par zone, 100 poissons, pingouin, ambiance et musique, menu, équipement visible, carnet des poissons, guide débutant. Puis : **monde ouvert** (une seule carte, navigation, bateau qui se transforme, ports et téléportation), **ouverture du marécage, des tropiques et du pôle** (60 poissons, décor, équilibrage), et **nouveau tracé** : lac au nord comme source du fleuve, rivière à l'ouest seulement, ville de départ tout à l'ouest. Puis sillage, mouettes, rebond du bateau, **poissons runiques**, **végétation des rives**, **monde vivant** (animaux et effets d'ambiance), gros yeux, **pontons et amarrage**, **inventaire** (places limitées, vente, équipement, habits du pingouin), **bancs de poissons** avec la boussole, **départ à une pièce** (dés pièce → d20), **ville des castors** à pied (à la place de la ville de départ), et **intérieurs des maisons** (boutiques, aquarium, chez soi).

**Prochaines étapes :**
1. Le casino « on verra plus tard » : pour l'instant il vend les dés. Décider s'il reste la boutique des dés.
2. Retirer les achats de la page `/labo` quand les boutiques de la ville suffiront.
3. Polish (modèles, animations, interface).

## Façon de travailler

- Une branche et une PR par fonctionnalité, vers `main`.
- Messages de commit et de PR en français.
- Faire vérifier le jeu dans le navigateur (et joindre des captures) en plus des tests.
