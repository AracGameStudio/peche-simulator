import { describe, expect, it } from 'vitest';
import { COMPASSES, OPEN_ZONE_IDS, SCHOOLS } from './data';
import { fish } from './dice';
import { DOCKS } from './docks';
import { isWater, zonesAt } from './map';
import { buy, upgradeOffers } from './progression';
import { newGame, parseSave } from './save';
import {
	activeSchools,
	nearestSchool,
	schoolAt,
	schoolChance,
	schoolEpoch,
	schoolFocus,
	schoolInfo,
	schoolsFor,
	seededRng
} from './schools';
import { SPECIES_BY_ID, speciesIn } from './species';

describe('bancs de poissons', () => {
	it('places the schools of every zone in open water of that zone, away from the pier', () => {
		for (const zone of OPEN_ZONE_IDS) {
			for (const epoch of [0, 1, 2, 1000]) {
				const schools = schoolsFor(zone, epoch);
				expect(schools, `${zone} époque ${epoch}`).toHaveLength(SCHOOLS.perZone);
				for (const s of schools) {
					expect(zonesAt(s)[0]).toBe(zone);
					for (let k = 0; k < 16; k++) {
						const a = (k / 16) * Math.PI * 2;
						expect(isWater({ x: s.x + Math.cos(a) * s.radius, z: s.z + Math.sin(a) * s.radius })).toBe(true);
					}
					const dock = DOCKS[zone].start;
					expect(Math.hypot(dock.x - s.x, dock.z - s.z)).toBeGreaterThan(SCHOOLS.dockClearance);
					expect(SPECIES_BY_ID[s.speciesId].zone).toBe(zone);
					expect(SPECIES_BY_ID[s.speciesId].rarity).toBe(s.rarity);
					expect(s.rarity).not.toBe('commun');
				}
			}
		}
	});

	it('is the same for a given epoch and moves at the next one', () => {
		expect(schoolsFor('lac', 5)).toEqual(schoolsFor('lac', 5));
		expect(schoolsFor('lac', 6)[0]).not.toEqual(schoolsFor('lac', 5)[0]);
		expect(schoolEpoch(SCHOOLS.lifetime * 1000 * 3 + 10)).toBe(3);
	});

	it('finds the school we are in, the nearest one, and drops emptied schools', () => {
		const schools = schoolsFor('mer', 2);
		const s = schools[0];
		expect(schoolAt(schools, { x: s.x + s.radius * 0.9, z: s.z })?.id).toBe(s.id);
		expect(nearestSchool(schools, { x: s.x + s.radius + 4, z: s.z })?.distance).toBeCloseTo(4, 5);
		expect(activeSchools('mer', 2, { [s.id]: s.size })).not.toContainEqual(s);
		expect(activeSchools('mer', 2, { [s.id]: s.size - 1 })).toContainEqual(s);
	});

	it('makes the school fish bite much more often, more so with a better compass', () => {
		// Le moins fréquent des poissons peu communs de la rivière, à portée de 2d6.
		const species = speciesIn('riviere', 'peu-commun').at(-1)!;
		const school = { ...schoolsFor('riviere', 7)[0], speciesId: species.id, rarity: species.rarity };
		const loadout = { dice: [6, 6], rod: 0, bait: 0 };
		const rate = (compass: number) => {
			const rng = seededRng(42);
			const lure = compass ? { speciesId: school.speciesId, focus: schoolFocus(school, compass) } : undefined;
			let hits = 0;
			for (let i = 0; i < 20000; i++) if (fish(loadout, 'riviere', rng, { school: lure }).fishId === school.speciesId) hits++;
			return hits / 20000;
		};
		const without = rate(0);
		const basic = rate(1);
		const best = rate(4);
		expect(basic).toBeGreaterThan(without * 2);
		expect(best).toBeGreaterThan(basic);
		// Le chiffre de la boussole d'astronome colle à ce qu'on observe.
		expect(schoolChance(loadout, school, 4)).toBeCloseTo(best, 1);
	});

	it('never changes the rarity: a school only chooses among fish of the rolled rarity', () => {
		const school = schoolsFor('ocean', 3)[0];
		const rng = seededRng(3);
		const plain = seededRng(3);
		const loadout = { dice: [8, 8, 8], rod: 2, bait: 1 };
		for (let i = 0; i < 300; i++) {
			const a = fish(loadout, 'ocean', rng, { school: { speciesId: school.speciesId, focus: 1 } });
			if (a.fromSchool) expect(a.rarity).toBe(school.rarity);
		}
		// Hors d'un banc, les tirages sont exactement ceux d'avant.
		expect(fish(loadout, 'ocean', plain).fromSchool).toBe(false);
	});

	it('reveals more with each compass level', () => {
		const school = schoolsFor('fleuve', 1)[0];
		const loadout = { dice: [6, 6], rod: 0, bait: 0 };
		expect(schoolInfo(school, 1, loadout, 0)).toEqual({ rarity: null, species: null, remaining: null, chance: null });
		expect(schoolInfo(school, 2, loadout, 0).rarity).toBe(school.rarity);
		const third = schoolInfo(school, 3, loadout, 1);
		expect(third.species?.id).toBe(school.speciesId);
		expect(third.remaining).toBe(school.size - 1);
		expect(third.chance).toBeNull();
		expect(schoolInfo(school, 4, loadout, 0).chance).not.toBeNull();
	});
});

describe('boussole', () => {
	it('is bought then upgraded up to the last level, and saved', () => {
		const state = newGame();
		state.money = 1e9;
		for (let level = 1; level < COMPASSES.length; level++) {
			expect(upgradeOffers(state).find((o) => o.id === 'compass')?.cost).toBe(COMPASSES[level].cost);
			expect(buy(state, 'compass')).toBe(true);
			expect(state.compass).toBe(level);
		}
		expect(upgradeOffers(state).find((o) => o.id === 'compass')?.cost).toBeNull();
		expect(parseSave(JSON.stringify(state)).compass).toBe(COMPASSES.length - 1);
		expect(parseSave(JSON.stringify({ ...state, compass: undefined })).compass).toBe(0);
	});
});
