/**
 * Toutes les valeurs d'équilibrage du jeu sont ici, pour pouvoir les ajuster
 * sans toucher à la logique. Les tests vérifient seulement la cohérence.
 */

export const RARITIES = ['commun', 'peu-commun', 'rare', 'epique', 'legendaire'] as const;
export type Rarity = (typeof RARITIES)[number];

export interface RarityInfo {
	label: string;
	/** Score effectif minimum (score - difficulté de la zone) pour obtenir cette rareté. */
	minScore: number;
	/** Valeur de base d'un poisson de cette rareté, multipliée par la zone. */
	baseValue: number;
	color: string;
}

export const RARITY_INFO: Record<Rarity, RarityInfo> = {
	commun: { label: 'Commun', minScore: 0, baseValue: 2, color: '#b0b7bd' },
	'peu-commun': { label: 'Peu commun', minScore: 7, baseValue: 5, color: '#5cb85c' },
	rare: { label: 'Rare', minScore: 11, baseValue: 15, color: '#3a8fd6' },
	epique: { label: 'Épique', minScore: 16, baseValue: 50, color: '#a35cd6' },
	legendaire: { label: 'Légendaire', minScore: 22, baseValue: 100, color: '#f0a020' }
};

export const ZONE_IDS = ['riviere', 'lac', 'fleuve', 'mer', 'ocean'] as const;
export type ZoneId = (typeof ZONE_IDS)[number];

export interface Zone {
	id: ZoneId;
	label: string;
	/** Niveau de bateau nécessaire pour y aller. */
	requiredBoat: number;
	/** Retirée du score : plus la zone est profonde, plus c'est dur d'avoir du rare. */
	difficulty: number;
	/** Multiplie la valeur des poissons pêchés ici. */
	valueMultiplier: number;
	/** Un poisson par rareté, dans l'ordre de RARITIES. */
	fish: Record<Rarity, string>;
}

export const ZONES: Record<ZoneId, Zone> = {
	riviere: {
		id: 'riviere',
		label: 'Rivière',
		requiredBoat: 0,
		difficulty: 0,
		valueMultiplier: 1,
		fish: {
			commun: 'Goujon',
			'peu-commun': 'Gardon',
			rare: 'Truite fario',
			epique: 'Ombre commun',
			legendaire: 'Saumon royal'
		}
	},
	lac: {
		id: 'lac',
		label: 'Lac',
		requiredBoat: 1,
		difficulty: 3,
		valueMultiplier: 2,
		fish: {
			commun: 'Perche',
			'peu-commun': 'Tanche',
			rare: 'Brochet',
			epique: 'Omble chevalier',
			legendaire: 'Corégone doré'
		}
	},
	fleuve: {
		id: 'fleuve',
		label: 'Fleuve',
		requiredBoat: 2,
		difficulty: 6,
		valueMultiplier: 3.5,
		fish: {
			commun: 'Brème',
			'peu-commun': 'Carpe',
			rare: 'Sandre',
			epique: 'Silure',
			legendaire: 'Esturgeon'
		}
	},
	mer: {
		id: 'mer',
		label: 'Mer',
		requiredBoat: 3,
		difficulty: 10,
		valueMultiplier: 6,
		fish: {
			commun: 'Sardine',
			'peu-commun': 'Maquereau',
			rare: 'Bar',
			epique: 'Dorade royale',
			legendaire: 'Mérou géant'
		}
	},
	ocean: {
		id: 'ocean',
		label: 'Océan',
		requiredBoat: 4,
		difficulty: 15,
		valueMultiplier: 10,
		fish: {
			commun: 'Hareng',
			'peu-commun': 'Bonite',
			rare: 'Thon rouge',
			epique: 'Espadon',
			legendaire: 'Marlin bleu'
		}
	}
};

/** Faces possibles d'un dé, du plus petit au plus gros. Améliorer un dé le fait monter d'un cran. */
export const DIE_FACES = [4, 6, 8, 10, 12, 20] as const;
export const STARTING_DICE = [6, 6];
export const MAX_DICE = 6;

export interface EquipmentTier {
	label: string;
	/** Prix pour acheter ce niveau (0 pour le niveau de départ). */
	cost: number;
}

/** Canne : bonus fixe ajouté au score. */
export const RODS: (EquipmentTier & { bonus: number })[] = [
	{ label: 'Canne en bambou', cost: 0, bonus: 0 },
	{ label: 'Canne en fibre', cost: 30, bonus: 1 },
	{ label: 'Canne en carbone', cost: 200, bonus: 2 },
	{ label: 'Canne de compétition', cost: 1500, bonus: 4 },
	{ label: 'Canne de maître', cost: 10000, bonus: 6 },
	{ label: 'Canne légendaire', cost: 60000, bonus: 9 }
];

/** Appât : nombre de relances du plus petit dé (on garde le meilleur résultat). */
export const BAITS: (EquipmentTier & { rerolls: number })[] = [
	{ label: 'Pain', cost: 0, rerolls: 0 },
	{ label: 'Asticots', cost: 50, rerolls: 1 },
	{ label: 'Vers de terre', cost: 500, rerolls: 2 },
	{ label: 'Leurre souple', cost: 4000, rerolls: 3 },
	{ label: 'Leurre doré', cost: 30000, rerolls: 4 }
];

/**
 * Bateau : son niveau débloque les zones (voir Zone.requiredBoat).
 * Acheter un bateau emmène dans la zone qu'il débloque, avec sa propre carte.
 */
export const BOATS: EquipmentTier[] = [
	{ label: 'Barque', cost: 0 },
	{ label: 'Bateau à moteur', cost: 100 },
	{ label: 'Péniche', cost: 1000 },
	{ label: 'Cargo', cost: 8000 },
	{ label: 'Chalutier hauturier', cost: 60000 }
];

/** Prix pour ajouter un dé (d4) : dépend du nombre de dés déjà possédés. */
export function addDieCost(diceCount: number): number {
	return Math.round(60 * Math.pow(5, diceCount - STARTING_DICE.length));
}

/** Prix pour faire monter d'un cran le plus petit dé : dépend du total d'améliorations déjà faites. */
export function upgradeDieCost(faceSteps: number): number {
	return Math.round(20 * Math.pow(1.35, faceSteps));
}
