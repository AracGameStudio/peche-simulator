import { RARITIES, RARITY_INFO, RUNIC, ZONES, RODS, BAITS, type Rarity, type ZoneId } from './data';
import { pickSpecies, SPECIES_BY_ID, type Species } from './species';
import { rollMeasure, type Measure } from './measures';

/** Renvoie un nombre dans [0, 1[. Injectable pour des tests déterministes. */
export type Rng = () => number;

export function rollDie(faces: number, rng: Rng = Math.random): number {
	return 1 + Math.floor(rng() * faces);
}

export interface Reroll {
	/** Index du dé relancé. */
	index: number;
	from: number;
	to: number;
	/** Vrai si la relance a amélioré le dé (sinon on garde l'ancienne valeur). */
	kept: boolean;
}

export interface DiceRoll {
	faces: number[];
	/** Valeurs finales, après relances. */
	values: number[];
	rerolls: Reroll[];
}

/** Lance tous les dés, puis relance `rerolls` fois le plus petit dé en gardant le meilleur. */
export function rollDice(faces: number[], rerolls: number, rng: Rng = Math.random): DiceRoll {
	const values = faces.map((f) => rollDie(f, rng));
	const log: Reroll[] = [];
	for (let i = 0; i < rerolls && values.length > 0; i++) {
		// Le dé le plus « décevant » : le plus loin de son maximum.
		let index = 0;
		for (let j = 1; j < values.length; j++) {
			if (faces[j] - values[j] > faces[index] - values[index]) index = j;
		}
		const from = values[index];
		const to = rollDie(faces[index], rng);
		const kept = to > from;
		if (kept) values[index] = to;
		log.push({ index, from, to, kept });
	}
	return { faces: [...faces], values, rerolls: log };
}

export function rarityForScore(effectiveScore: number): Rarity {
	let result: Rarity = RARITIES[0];
	for (const rarity of RARITIES) {
		if (effectiveScore >= RARITY_INFO[rarity].minScore) result = rarity;
	}
	return result;
}

export interface Loadout {
	dice: number[];
	rod: number;
	bait: number;
}

export interface Catch {
	roll: DiceRoll;
	rodBonus: number;
	/** Somme des dés + bonus de canne. */
	score: number;
	/** Score - difficulté de la zone : c'est lui qui décide de la rareté. */
	effectiveScore: number;
	zone: ZoneId;
	rarity: Rarity;
	species: Species;
	/** Taille, poids et sexe de ce poisson-là. */
	measure: Measure;
	fishId: string;
	fishName: string;
	/** Poisson runique (1 chance sur 256) : reflet magique et valeur multipliée. */
	runic: boolean;
	/** Valeur de vente de ce poisson-là (multipliée s'il est runique). */
	value: number;
	/** Poisson attiré par le banc dans lequel on pêchait. */
	fromSchool: boolean;
}

/** Prix de vente d'un poisson, runique ou non. */
export function fishValue(baseValue: number, runic: boolean): number {
	return runic ? baseValue * RUNIC.valueMultiplier : baseValue;
}

export interface FishOptions {
	/** Mode test du Labo : toutes les prises sont runiques. */
	forceRunic?: boolean;
	/** On pêche dans un banc (schools.ts) : son poisson et son attirance. */
	school?: SchoolLure;
}

export interface SchoolLure {
	speciesId: string;
	/** Probabilité que le poisson du banc morde quand la rareté tombe sur la sienne. */
	focus: number;
}

/**
 * Tirage « runique », fait une seule fois par prise, APRÈS l'espèce et les
 * mensurations : il ne change donc ni la rareté ni l'espèce tirées. On consomme
 * toujours un nombre, même en mode forcé, pour garder la même suite de tirages.
 */
export function rollRunic(rng: Rng = Math.random, force = false): boolean {
	const runic = rng() < RUNIC.chance;
	return force || runic;
}

/** Une partie de pêche complète : lancer, score, rareté, poisson. */
export function fish(loadout: Loadout, zone: ZoneId, rng: Rng = Math.random, options: FishOptions = {}): Catch {
	const roll = rollDice(loadout.dice, BAITS[loadout.bait].rerolls, rng);
	const rodBonus = RODS[loadout.rod].bonus;
	const score = roll.values.reduce((sum, v) => sum + v, 0) + rodBonus;
	const effectiveScore = score - ZONES[zone].difficulty;
	const rarity = rarityForScore(effectiveScore);
	// Dans un banc : si la rareté est celle de son poisson, il mord le plus souvent.
	// Hors d'un banc, aucun nombre de plus n'est tiré (les tirages restent les mêmes).
	const lure = options.school;
	const lured = !!lure && rng() < lure.focus && SPECIES_BY_ID[lure.speciesId]?.rarity === rarity;
	const species = lured ? SPECIES_BY_ID[lure!.speciesId] : pickSpecies(zone, rarity, rng);
	const measure = rollMeasure([species.reference.length, species.reference.weight], rng);
	const runic = rollRunic(rng, options.forceRunic);
	return {
		roll,
		rodBonus,
		score,
		effectiveScore,
		zone,
		rarity,
		species,
		measure,
		fishId: species.id,
		fishName: species.name,
		runic,
		value: fishValue(species.value, runic),
		fromSchool: lured
	};
}

/** Probabilité de chaque rareté, estimée sur `samples` lancers. Sert à l'équilibrage. */
export function rarityOdds(
	loadout: Loadout,
	zone: ZoneId,
	samples = 20000,
	rng: Rng = Math.random
): { odds: Record<Rarity, number>; averageValue: number } {
	const counts = Object.fromEntries(RARITIES.map((r) => [r, 0])) as Record<Rarity, number>;
	let totalValue = 0;
	for (let i = 0; i < samples; i++) {
		const result = fish(loadout, zone, rng);
		counts[result.rarity]++;
		totalValue += result.value;
	}
	const odds = Object.fromEntries(RARITIES.map((r) => [r, counts[r] / samples])) as Record<
		Rarity,
		number
	>;
	return { odds, averageValue: totalValue / samples };
}
