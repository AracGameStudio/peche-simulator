import { describe, expect, it } from 'vitest';
import { newGame } from './save';
import { INVENTORY } from './data';
import { buy, castLine, inventoryCount, inventoryFull, sellAll, sellFish, upgradeOffers } from './progression';
import { equipBait, equipDie, equipRod, ownedDice, unequipBait, unequipDie, unequipRod } from './equipment';
import { newWardrobe, takeOff, wear } from './wardrobe';
import { SPECIES_BY_ID } from './species';

const seeded = (seed: number) => () => {
	seed = (seed * 16807) % 2147483647;
	return seed / 2147483647;
};

describe('inventaire', () => {
	it('stops fishing once every slot is taken, and starts again after selling', () => {
		const state = newGame();
		const rng = seeded(7);
		for (let i = 0; i < INVENTORY.capacity; i++) expect(castLine(state, rng)).not.toBeNull();
		expect(inventoryCount(state)).toBe(INVENTORY.capacity);
		expect(inventoryFull(state)).toBe(true);
		expect(castLine(state, rng)).toBeNull();
		expect(inventoryCount(state)).toBe(INVENTORY.capacity);
		sellAll(state);
		expect(inventoryFull(state)).toBe(false);
		expect(castLine(state, rng)).not.toBeNull();
	});

	it('counts runic fish as one slot each', () => {
		const state = newGame();
		state.inventory = { 'riviere:gardon': INVENTORY.capacity - 1 };
		state.runicInventory = { 'riviere:gardon': 1 };
		expect(inventoryFull(state)).toBe(true);
	});

	it('sells part of a species stack at its value', () => {
		const state = newGame();
		const id = Object.keys(SPECIES_BY_ID)[0];
		state.inventory = { [id]: 3 };
		state.runicInventory = { [id]: 1 };
		const value = SPECIES_BY_ID[id].value;
		expect(sellFish(state, id, false, 2)).toBe(value * 2);
		expect(state.inventory[id]).toBe(1);
		expect(sellFish(state, id, false, 5)).toBe(value);
		expect(state.inventory[id]).toBeUndefined();
		expect(sellFish(state, id, true)).toBeGreaterThan(value);
		expect(state.runicInventory).toEqual({});
		expect(sellFish(state, id, true)).toBe(0);
	});
});

describe('équipement', () => {
	it('keeps every rod bought and lets you switch between them', () => {
		const state = newGame();
		state.money = 1e9;
		buy(state, 'rod');
		buy(state, 'rod');
		expect(state.rod).toBe(2);
		expect(state.bestRod).toBe(2);
		expect(equipRod(state, 1)).toBe(true);
		expect(state.rod).toBe(1);
		// La boutique propose la canne suivante après la meilleure, pas après celle en main.
		expect(upgradeOffers(state).find((o) => o.id === 'rod')?.label).toBe('Canne de compétition');
		expect(equipRod(state, 3)).toBe(false);
		expect(unequipRod(state)).toBe(true);
		expect(state.rod).toBe(0);
		expect(state.bestRod).toBe(2);
	});

	it('does the same for baits', () => {
		const state = newGame();
		state.bestBait = 3;
		expect(equipBait(state, 3)).toBe(true);
		expect(equipBait(state, 4)).toBe(false);
		expect(unequipBait(state)).toBe(true);
		expect(state.bait).toBe(0);
	});

	it('moves dice between the hand and the bag, always keeping one to throw', () => {
		const state = newGame();
		state.dice = [8, 6];
		expect(unequipDie(state, 0)).toBe(true);
		expect(state.dice).toEqual([6]);
		expect(state.spareDice).toEqual([8]);
		expect(unequipDie(state, 0)).toBe(false);
		expect(equipDie(state, 0)).toBe(true);
		expect(state.dice).toEqual([6, 8]);
		expect(state.spareDice).toEqual([]);
	});

	it('counts bagged dice for the six-dice limit and their price', () => {
		const state = newGame();
		state.money = 1e9;
		state.dice = [6, 6, 6];
		state.spareDice = [4, 4, 4];
		expect(upgradeOffers(state).find((o) => o.id === 'addDie')?.cost).toBeNull();
		// Les dés lancés passent avant ceux du sac pour l'amélioration.
		state.spareDice = [4];
		buy(state, 'upgradeDie');
		expect(state.dice).toEqual([8, 6, 6]);
		expect(ownedDice(state)).toHaveLength(4);
	});
});

describe('habits', () => {
	it('wears one piece per slot and can leave a slot empty', () => {
		const wardrobe = newWardrobe();
		expect(wear(wardrobe, 'bonnet')).toBe(true);
		expect(wardrobe.worn.head).toBe('bonnet');
		expect(wear(wardrobe, 'echarpe')).toBe(true);
		expect(takeOff(wardrobe, 'body')).toBe(true);
		expect(wardrobe.worn).toEqual({ head: 'bonnet', body: null, neck: 'echarpe' });
		expect(takeOff(wardrobe, 'body')).toBe(false);
		expect(wear(wardrobe, 'inconnu')).toBe(false);
	});
});
