import { describe, expect, it } from 'vitest';
import { PER_RARITY, SPECIES, SPECIES_BY_ID, pickSpecies, speciesIn } from './species';
import { OPEN_ZONE_IDS, RARITIES, ZONE_IDS } from './data';
import { REFERENCE } from './measures';

describe('species catalog', () => {
	it('has 20 different fish per zone with the expected rarity split', () => {
		expect(OPEN_ZONE_IDS).toEqual([...ZONE_IDS]);
		for (const zone of OPEN_ZONE_IDS) {
			const fish = speciesIn(zone);
			expect(fish).toHaveLength(20);
			expect(new Set(fish.map((f) => f.name)).size).toBe(20);
			for (const rarity of RARITIES) expect(speciesIn(zone, rarity)).toHaveLength(PER_RARITY[rarity]);
		}
	});

	it('has unique ids and names across the whole game', () => {
		expect(Object.keys(SPECIES_BY_ID)).toHaveLength(160);
		expect(new Set(SPECIES.map((s) => s.name)).size).toBe(160);
	});

	it('makes the last fish of a rarity the rarest and most valuable', () => {
		for (const zone of OPEN_ZONE_IDS) {
			for (const rarity of RARITIES) {
				const pool = speciesIn(zone, rarity);
				for (let i = 1; i < pool.length; i++) {
					expect(pool[i].value).toBeGreaterThanOrEqual(pool[i - 1].value);
					expect(pool[i].weight).toBeLessThan(pool[i - 1].weight);
				}
			}
		}
	});
});

describe('pickSpecies', () => {
	it('stays in the asked zone and rarity', () => {
		for (let i = 0; i < 50; i++) {
			const s = pickSpecies('mer', 'rare');
			expect(s.zone).toBe('mer');
			expect(s.rarity).toBe('rare');
		}
	});

	it('covers the whole pool from low to high rolls', () => {
		const pool = speciesIn('lac', 'commun');
		expect(pickSpecies('lac', 'commun', () => 0).id).toBe(pool[0].id);
		expect(pickSpecies('lac', 'commun', () => 0.9999).id).toBe(pool[pool.length - 1].id);
	});
});

describe('reference measures', () => {
	it('every species has a realistic reference size and weight', () => {
		for (const s of SPECIES) {
			expect(REFERENCE[s.name]).toBeDefined();
			expect(s.reference.length).toBeGreaterThan(0);
			expect(s.reference.weight).toBeGreaterThan(0);
		}
	});
});
