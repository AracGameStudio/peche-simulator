# Pêche simulator

Jeu de pêche incrémental dans le navigateur (SvelteKit + Threlte). On lance des dés, le score détermine la rareté du poisson, on vend les poissons pour améliorer ses dés et son équipement (canne, appât, bateau) et pêcher des poissons plus rares.

## Lancer le jeu

```sh
npm install
npm run dev
```

Puis ouvrir http://localhost:5173. Déplacement : ZQSD, WASD ou flèches. La partie est sauvegardée dans le navigateur (localStorage) toutes les 5 secondes et à la fermeture de l'onglet.

## Commandes

- `npm test` : tests unitaires (Vitest)
- `npm run check` : vérification des types
- `npm run build` : build statique dans `build/`

## Organisation

- `src/lib/game/` : logique du jeu, sans 3D (déplacement, sauvegarde, état). C'est ici que viendra le moteur de dés.
- `src/lib/components/` : scène 3D Threlte et interface.
