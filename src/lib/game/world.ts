import { ZONE_BOATS, type ZoneId } from './data';

/**
 * Apparence du bateau et de l'ambiance de chaque zone. Le bateau est dessiné
 * dans son propre repère (proue vers +x) et pivote avec son cap ; le pingouin
 * pêche depuis le bastingage côté +z (la bande jaune).
 */

export const WATER_SIZE = 400;
/** Distance entre le perso et le bouchon une fois la ligne lancée. */
export const CAST_DISTANCE = 3;

export interface Deck {
	xMin: number;
	xMax: number;
	zMin: number;
	zMax: number;
}

export interface ZoneMap {
	boatName: string;
	/** Partie du pont où l'on peut marcher. */
	deck: Deck;
	/** Taille de la coque (longueur selon x, largeur selon z). */
	hull: { length: number; width: number; height: number };
	water: string;
	sky: string;
	/** Caméra au-dessus et en arrière du perso : plus le bateau est grand, plus elle recule. */
	camera: { height: number; back: number };
}

export const MAPS: Record<ZoneId, ZoneMap> = {
	riviere: {
		boatName: ZONE_BOATS.riviere.label,
		deck: { xMin: -1, xMax: 1, zMin: -0.35, zMax: 0.35 },
		hull: { length: 2.8, width: 1.1, height: 0.45 },
		water: '#3f9fb5',
		sky: '#a9d9e8',
		camera: { height: 9, back: 6 }
	},
	lac: {
		boatName: ZONE_BOATS.lac.label,
		deck: { xMin: -1.6, xMax: 0.9, zMin: -0.55, zMax: 0.55 },
		hull: { length: 4, width: 1.6, height: 0.6 },
		water: '#2e86a8',
		sky: '#bfe3f0',
		camera: { height: 11, back: 7 }
	},
	fleuve: {
		boatName: ZONE_BOATS.fleuve.label,
		deck: { xMin: -3.6, xMax: 2, zMin: -0.85, zMax: 0.85 },
		hull: { length: 9, width: 2.2, height: 0.8 },
		water: '#4b8a86',
		sky: '#c8dfd6',
		camera: { height: 14, back: 9 }
	},
	mer: {
		boatName: ZONE_BOATS.mer.label,
		deck: { xMin: -6, xMax: 3.8, zMin: 0.3, zMax: 1.9 },
		hull: { length: 15, width: 4.4, height: 1.4 },
		water: '#1f6f9a',
		sky: '#9fc9e3',
		camera: { height: 18, back: 11 }
	},
	ocean: {
		boatName: ZONE_BOATS.ocean.label,
		deck: { xMin: -4.6, xMax: 1.8, zMin: -1.3, zMax: 1.3 },
		hull: { length: 11, width: 3.2, height: 1.1 },
		water: '#124e78',
		sky: '#7fa9c7',
		camera: { height: 16, back: 10 }
	},
	marecage: {
		boatName: ZONE_BOATS.marecage.label,
		deck: { xMin: -1.3, xMax: 0.9, zMin: -0.6, zMax: 0.6 },
		hull: { length: 3.6, width: 1.8, height: 0.4 },
		water: '#5f7d4a',
		sky: '#c9d6b0',
		camera: { height: 10, back: 7 }
	},
	tropiques: {
		boatName: ZONE_BOATS.tropiques.label,
		deck: { xMin: -2.2, xMax: 1.6, zMin: -1.3, zMax: 1.3 },
		hull: { length: 6, width: 3.4, height: 0.7 },
		water: '#2fc4c0',
		sky: '#bfeefa',
		camera: { height: 13, back: 8 }
	},
	pole: {
		boatName: ZONE_BOATS.pole.label,
		deck: { xMin: -4.8, xMax: 2, zMin: -1.3, zMax: 1.3 },
		hull: { length: 12, width: 3.4, height: 1.3 },
		water: '#3a6f8f',
		sky: '#dfeaf2',
		camera: { height: 16, back: 10 }
	}
};

/** Place du pingouin sur le pont : au milieu du bastingage, là où il pêche. */
export function fishingSpot(zone: ZoneId) {
	const { deck } = MAPS[zone];
	return { x: (deck.xMin + deck.xMax) / 2, z: deck.zMax - 0.05 };
}
