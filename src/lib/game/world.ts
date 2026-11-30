/** Dimensions du monde, partagées entre la logique et le rendu. */
export const ISLAND_RADIUS = 6;
/** Marge pour que le perso reste sur le sable et ne marche pas dans l'eau. */
export const SHORE_MARGIN = 0.6;
export const WALKABLE_RADIUS = ISLAND_RADIUS - SHORE_MARGIN;
export const PLAYER_SPEED = 4; // unités par seconde
export const WATER_SIZE = 200;

/** Ponton : rectangle marchable qui part du bord de l'île vers le sud (+z). */
export const PIER = {
	halfWidth: 0.45,
	zStart: ISLAND_RADIUS - 1,
	zEnd: ISLAND_RADIUS + 1.8,
	/** Pour le rendu : planche un peu plus large et longue que la zone marchable. */
	length: 2.6,
	width: 1
};

/** Point de pêche au bout du ponton, et distance à laquelle le bouton « Pêcher » apparaît. */
export const FISHING_SPOT = { x: 0, z: PIER.zEnd - 0.1 };
export const FISHING_RANGE = 1.3;
/** Distance entre le perso et le bouchon une fois la ligne lancée. */
export const CAST_DISTANCE = 3;
