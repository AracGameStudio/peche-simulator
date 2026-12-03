import { describe, expect, it } from 'vitest';
import { buy, canEnter, castLine, inventoryValue, sellAll, teleport, upgradeOffers } from './progression';
import { newGame } from './save';
import { BOATS, RODS, ZONES, addDieCost } from './data';
import { fish } from './dice';
import { simulate } from './simulate';
import { fishingSpot } from './world';
import { shipAtPort } from './navigation';

describe('castLine and selling', () => {
	it('adds the catch to the inventory and journal, then sells it', () => {
		const state = newGame();
		const result = castLine(state, () => 0.99)!;
		expect(state.inventory[result.fishId]).toBe(1);
		expect(state.journal[result.fishId]).toBe(1);
		expect(inventoryValue(state.inventory)).toBe(result.value);
		expect(sellAll(state)).toBe(result.value);
		expect(state.money).toBe(result.value);
		expect(state.inventory).toEqual({});
		expect(state.journal[result.fishId]).toBe(1);
	});
});

describe('teleport', () => {
	it('needs the right boat and docks at the port of the zone', () => {
		const state = newGame();
		expect(teleport(state, 'lac')).toBe(false);
		state.boat = ZONES.lac.requiredBoat;
		expect(teleport(state, 'lac')).toBe(true);
		expect(state.zone).toBe('lac');
		expect(state.ship).toEqual(shipAtPort('lac'));
		expect(state.player).toEqual(fishingSpot('lac'));
	});

	it('opens the marsh with the sea boat, the tropics and the pole with the ocean boat', () => {
		const state = newGame();
		state.boat = ZONES.mer.requiredBoat;
		expect(canEnter(state, 'marecage')).toBe(true);
		expect(canEnter(state, 'tropiques')).toBe(false);
		expect(teleport(state, 'pole')).toBe(false);
		state.boat = ZONES.ocean.requiredBoat;
		expect(canEnter(state, 'tropiques')).toBe(true);
		expect(teleport(state, 'pole')).toBe(true);
		expect(state.zone).toBe('pole');
	});
});

describe('buy', () => {
	it('refuses when too poor and spends money otherwise', () => {
		const state = newGame();
		expect(buy(state, 'rod')).toBe(false);
		state.money = RODS[1].cost + 5;
		expect(buy(state, 'rod')).toBe(true);
		expect(state.rod).toBe(1);
		expect(state.money).toBe(5);
	});

	it('upgrades the smallest die and adds coins', () => {
		const state = newGame();
		state.money = 1_000_000;
		state.dice = [8, 6];
		buy(state, 'upgradeDie');
		expect(state.dice).toEqual([8, 8]);
		const cost = addDieCost(2);
		const before = state.money;
		buy(state, 'addDie');
		expect(state.dice).toEqual([8, 8, 2]);
		expect(before - state.money).toBe(cost);
	});

	it('buying a boat unlocks zones but leaves you where you are', () => {
		const state = newGame();
		const ship = { ...state.ship };
		state.money = BOATS[1].cost;
		expect(buy(state, 'boat')).toBe(true);
		expect(state.zone).toBe('riviere');
		expect(state.ship).toEqual(ship);
		expect(canEnter(state, 'lac')).toBe(true);
	});

	it('tells which zones the next boat opens', () => {
		const state = newGame();
		state.boat = 2;
		expect(upgradeOffers(state).find((o) => o.id === 'boat')?.description).toBe('Débloque : Mer, Marécage.');
	});

	it('stops at max level', () => {
		const state = newGame();
		state.money = 1e12;
		state.boat = BOATS.length - 1;
		expect(upgradeOffers(state).find((o) => o.id === 'boat')?.cost).toBeNull();
		expect(buy(state, 'boat')).toBe(false);
	});
});

describe('pièce', () => {
	it('starts with a single coin and climbs it step by step up to a d20', () => {
		const state = newGame();
		expect(state.dice).toEqual([2]);
		state.money = 1e9;
		const seen: number[] = [];
		while (buy(state, 'upgradeDie') && state.dice.length === 1) seen.push(state.dice[0]);
		expect(seen).toEqual([4, 6, 8, 10, 12, 20]);
		expect(upgradeOffers(state).find((o) => o.id === 'upgradeDie')?.cost).toBeNull();
		expect(upgradeOffers(state).find((o) => o.id === 'addDie')?.label).toContain('pièce');
	});

	it('a coin rolls only 1 or 2', () => {
		const values = new Set<number>();
		const rng = (() => {
			let x = 7;
			return () => ((x = (x * 16807) % 2147483647) / 2147483647);
		})();
		for (let i = 0; i < 200; i++) values.add(fish({ dice: [2], rod: 0, bait: 0 }, 'riviere', rng).roll.values[0]);
		expect([...values].sort()).toEqual([1, 2]);
	});
});

describe('pacing', () => {
	it('an automatic player unlocks the lake quickly but not the ocean', () => {
		const { state } = simulate(150);
		expect(state.boat).toBeGreaterThanOrEqual(1);
		expect(state.boat).toBeLessThan(BOATS.length - 1);
	});
});
