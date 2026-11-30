import { RARITIES, RARITY_INFO, ZONES, RODS, BAITS, type Rarity, type ZoneId } from './data';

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

export function fishId(zone: ZoneId, rarity: Rarity): string {
	return `${zone}:${rarity}`;
}

export function fishValue(zone: ZoneId, rarity: Rarity): number {
	return RARITY_INFO[rarity].baseValue * ZONES[zone].valueMultiplier;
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
	fishId: string;
	fishName: string;
	value: number;
}

/** Une partie de pêche complète : lancer, score, rareté, poisson. */
export function fish(loadout: Loadout, zone: ZoneId, rng: Rng = Math.random): Catch {
	const roll = rollDice(loadout.dice, BAITS[loadout.bait].rerolls, rng);
	const rodBonus = RODS[loadout.rod].bonus;
	const score = roll.values.reduce((sum, v) => sum + v, 0) + rodBonus;
	const effectiveScore = score - ZONES[zone].difficulty;
	const rarity = rarityForScore(effectiveScore);
	return {
		roll,
		rodBonus,
		score,
		effectiveScore,
		zone,
		rarity,
		fishId: fishId(zone, rarity),
		fishName: ZONES[zone].fish[rarity],
		value: fishValue(zone, rarity)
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
