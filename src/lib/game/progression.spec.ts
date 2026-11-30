import { describe, expect, it } from 'vitest';
import { buy, castLine, inventoryValue, sellAll, travel, upgradeOffers } from './progression';
import { newGame } from './save';
import { BOATS, RODS, ZONES, addDieCost } from './data';
import { simulate } from './simulate';
import { spawnPoint } from './world';

describe('castLine and selling', () => {
	it('adds the catch to the inventory and journal, then sells it', () => {
		const state = newGame();
		const result = castLine(state, () => 0.99);
		expect(state.inventory[result.fishId]).toBe(1);
		expect(state.journal[result.fishId]).toBe(1);
		expect(inventoryValue(state.inventory)).toBe(result.value);
		expect(sellAll(state)).toBe(result.value);
		expect(state.money).toBe(result.value);
		expect(state.inventory).toEqual({});
		expect(state.journal[result.fishId]).toBe(1);
	});
});

describe('travel', () => {
	it('needs the right boat', () => {
		const state = newGame();
		expect(travel(state, 'lac')).toBe(false);
		state.boat = ZONES.lac.requiredBoat;
		expect(travel(state, 'lac')).toBe(true);
		expect(state.zone).toBe('lac');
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

	it('upgrades the smallest die and adds d4 dice', () => {
		const state = newGame();
		state.money = 1_000_000;
		state.dice = [8, 6];
		buy(state, 'upgradeDie');
		expect(state.dice).toEqual([8, 8]);
		const cost = addDieCost(2);
		const before = state.money;
		buy(state, 'addDie');
		expect(state.dice).toEqual([8, 8, 4]);
		expect(before - state.money).toBe(cost);
	});

	it('buying a boat takes you to the zone it unlocks, on its deck', () => {
		const state = newGame();
		state.money = BOATS[1].cost;
		expect(buy(state, 'boat')).toBe(true);
		expect(state.zone).toBe('lac');
		expect(state.player).toEqual(spawnPoint('lac'));
	});

	it('stops at max level', () => {
		const state = newGame();
		state.money = 1e12;
		state.boat = BOATS.length - 1;
		expect(upgradeOffers(state).find((o) => o.id === 'boat')?.cost).toBeNull();
		expect(buy(state, 'boat')).toBe(false);
	});
});

describe('pacing', () => {
	it('an automatic player unlocks the lake quickly but not the ocean', () => {
		const { state } = simulate(150);
		expect(state.boat).toBeGreaterThanOrEqual(1);
		expect(state.boat).toBeLessThan(BOATS.length - 1);
	});
});
