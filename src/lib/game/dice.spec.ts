import { describe, expect, it } from 'vitest';
import { fish, rarityForScore, rarityOdds, rollDice, rollDie } from './dice';
import { RARITIES, RARITY_INFO, ZONE_IDS, ZONES } from './data';

/** Rng qui renvoie une suite de valeurs fixée, pour des lancers prévisibles. */
const sequence = (...values: number[]) => {
	let i = 0;
	return () => values[i++ % values.length];
};
/** Valeur de rng qui donne la face `face` sur un dé à `faces` faces. */
const face = (value: number, faces: number) => (value - 1 + 0.5) / faces;

describe('rollDie', () => {
	it('covers 1..faces', () => {
		expect(rollDie(6, () => 0)).toBe(1);
		expect(rollDie(6, () => 0.9999)).toBe(6);
	});
});

describe('rollDice', () => {
	it('rerolls the worst die and keeps improvements only', () => {
		// d6 = 2, d6 = 5, puis relance du 2 → 6 (gardé), puis relance du 5 → 1 (ignoré)
		const rng = sequence(face(2, 6), face(5, 6), face(6, 6), face(1, 6));
		const roll = rollDice([6, 6], 2, rng);
		expect(roll.values).toEqual([6, 5]);
		expect(roll.rerolls).toEqual([
			{ index: 0, from: 2, to: 6, kept: true },
			{ index: 1, from: 5, to: 1, kept: false }
		]);
	});
});

describe('rarityForScore', () => {
	it('uses the highest threshold reached', () => {
		expect(rarityForScore(-3)).toBe('commun');
		expect(rarityForScore(RARITY_INFO.rare.minScore)).toBe('rare');
		expect(rarityForScore(999)).toBe('legendaire');
	});
});

describe('fish', () => {
	it('adds the rod bonus and subtracts the zone difficulty', () => {
		const rng = sequence(face(6, 6), face(6, 6));
		const result = fish({ dice: [6, 6], rod: 2, bait: 0 }, 'lac', rng);
		expect(result.score).toBe(12 + 2);
		expect(result.effectiveScore).toBe(14 - ZONES.lac.difficulty);
		expect(result.species.zone).toBe('lac');
		expect(result.species.rarity).toBe(result.rarity);
		expect(result.fishName).toBe(result.species.name);
		expect(result.value).toBe(result.species.value);
	});
});

describe('balance sanity', () => {
	it('thresholds and values grow with rarity', () => {
		for (let i = 1; i < RARITIES.length; i++) {
			const prev = RARITY_INFO[RARITIES[i - 1]];
			const cur = RARITY_INFO[RARITIES[i]];
			expect(cur.minScore).toBeGreaterThan(prev.minScore);
			expect(cur.baseValue).toBeGreaterThan(prev.baseValue);
		}
	});

	it('deeper zones are harder but pay more', () => {
		for (let i = 1; i < ZONE_IDS.length; i++) {
			const prev = ZONES[ZONE_IDS[i - 1]];
			const cur = ZONES[ZONE_IDS[i]];
			expect(cur.difficulty).toBeGreaterThan(prev.difficulty);
			expect(cur.valueMultiplier).toBeGreaterThan(prev.valueMultiplier);
			expect(cur.requiredBoat).toBe(prev.requiredBoat + 1);
		}
	});

	it('a fresh player can catch every rarity except legendary in the river', () => {
		const { odds } = rarityOdds({ dice: [6, 6], rod: 0, bait: 0 }, 'riviere', 5000);
		expect(odds.commun).toBeGreaterThan(0);
		expect(odds['peu-commun']).toBeGreaterThan(0);
		expect(odds.legendaire).toBe(0);
	});
});
