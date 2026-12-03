/**
 * Apparence de l'équipement, pour voir ses améliorations dans le jeu :
 * la canne change de couleur, l'appât se voit au bout de la ligne et dans
 * sa boîte, chaque dé a sa forme et sa couleur selon son nombre de faces.
 */

export interface RodLook {
	color: string;
	/** Couleur des anneaux et du moulinet. */
	accent: string;
	metalness: number;
	/** Les meilleures cannes brillent un peu. */
	glow: number;
}

/** Une apparence par niveau de canne (même ordre que RODS). */
export const ROD_LOOKS: RodLook[] = [
	{ color: '#c8a46a', accent: '#6b4423', metalness: 0, glow: 0 }, // bambou
	{ color: '#4f9a5a', accent: '#d8d8d8', metalness: 0.1, glow: 0 }, // fibre
	{ color: '#24262e', accent: '#c0c4cc', metalness: 0.5, glow: 0 }, // carbone
	{ color: '#d23a3a', accent: '#f4f4f4', metalness: 0.3, glow: 0 }, // compétition
	{ color: '#2b55b8', accent: '#e6c25a', metalness: 0.6, glow: 0.15 }, // maître
	{ color: '#f2c94c', accent: '#fff3c4', metalness: 0.8, glow: 0.45 } // légendaire
];

export type BaitKind = 'pain' | 'asticots' | 'vers' | 'leurre' | 'leurre-dore';
/** Un appât par niveau (même ordre que BAITS). */
export const BAIT_KINDS: BaitKind[] = ['pain', 'asticots', 'vers', 'leurre', 'leurre-dore'];

export interface DieLook {
	color: string;
	/** Forme 3D du dé. */
	shape: 'coin' | 'tetra' | 'cube' | 'octa' | 'deca' | 'dodeca' | 'icosa';
}

export const DIE_LOOKS: Record<number, DieLook> = {
	2: { color: '#d9a441', shape: 'coin' },
	4: { color: '#6cc56c', shape: 'tetra' },
	6: { color: '#f4f1ea', shape: 'cube' },
	8: { color: '#5aa0e0', shape: 'octa' },
	10: { color: '#a070d8', shape: 'deca' },
	12: { color: '#e0604a', shape: 'dodeca' },
	20: { color: '#f2c94c', shape: 'icosa' }
};

export function dieLook(faces: number): DieLook {
	return DIE_LOOKS[faces] ?? DIE_LOOKS[6];
}

/** Nom d'un dé : « pièce » pour 2 faces, sinon « d6 », « d20 »... */
export function dieName(faces: number): string {
	return faces === 2 ? 'pièce' : `d${faces}`;
}
