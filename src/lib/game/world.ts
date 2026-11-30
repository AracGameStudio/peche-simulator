/** Dimensions du monde, partagées entre la logique et le rendu. */
export const ISLAND_RADIUS = 6;
/** Marge pour que le perso reste sur le sable et ne marche pas dans l'eau. */
export const SHORE_MARGIN = 0.6;
export const WALKABLE_RADIUS = ISLAND_RADIUS - SHORE_MARGIN;
export const PLAYER_SPEED = 4; // unités par seconde
export const WATER_SIZE = 200;
