import { describe, expect, it } from 'vitest';
import { shipAtPort } from './navigation';
import { fishingSpot } from './world';
import {
	SAVE_KEY,
	loadFromStorage,
	newGame,
	parseSave,
	serializeSave,
	writeToStorage
} from './save';

class MemoryStorage {
	items = new Map<string, string>();
	getItem(key: string) {
		return this.items.get(key) ?? null;
	}
	setItem(key: string, value: string) {
		this.items.set(key, value);
	}
	removeItem(key: string) {
		this.items.delete(key);
	}
}

describe('parseSave', () => {
	it('starts a new game when nothing is saved', () => {
		expect(parseSave(null)).toEqual(newGame());
	});

	it('starts a new game on corrupted data', () => {
		expect(parseSave('{not json')).toEqual(newGame());
		expect(parseSave(JSON.stringify({ version: 1, money: 'lots' }))).toEqual(newGame());
	});

	it('migrates a version 1 save, keeping money and starting at the river port', () => {
		const v1 = JSON.stringify({ version: 1, money: 12, player: { x: 1, z: 2 }, savedAt: 5 });
		expect(parseSave(v1)).toEqual({ ...newGame(), money: 12, savedAt: 5 });
	});

	it('migrates a version 2 save by docking the boat at the port of its zone', () => {
		const v2 = JSON.stringify({ ...newGame(), version: 2, ship: undefined, boat: 2, zone: 'fleuve', player: { x: 0, z: 0 } });
		const save = parseSave(v2);
		expect(save.version).toBe(3);
		expect(save.zone).toBe('fleuve');
		expect(save.ship).toEqual(shipAtPort('fleuve'));
		expect(save.player).toEqual(fishingSpot('fleuve'));
	});

	it('keeps a valid boat position from a version 3 save', () => {
		const ship = { ...shipAtPort('riviere'), x: shipAtPort('riviere').x - 3 };
		const loaded = parseSave(JSON.stringify({ ...newGame(), ship, moored: null }));
		expect(loaded.ship).toEqual(ship);
		expect(loaded.moored).toBeNull();
	});

	it('sends a boat stranded on land or in a forbidden zone back to port', () => {
		const onLand = parseSave(JSON.stringify({ ...newGame(), ship: { x: 340, z: 25, heading: 0 } }));
		expect(onLand.ship).toEqual(shipAtPort('riviere'));
		// Dans le lac sans le bateau à moteur : retour à la rivière.
		const lake = parseSave(JSON.stringify({ ...newGame(), zone: 'lac', ship: shipAtPort('lac') }));
		expect(lake.zone).toBe('riviere');
		expect(lake.ship).toEqual(shipAtPort('riviere'));
	});

	it('sends boats saved in water that no longer exists back to the port of their zone', () => {
		// L'ancienne rivière à l'est du fleuve, l'ancien lac, et le haut du fleuve devenu lac.
		const oldRiver = parseSave(JSON.stringify({ ...newGame(), ship: { x: 364, z: 54, heading: 0 } }));
		expect(oldRiver.ship).toEqual(shipAtPort('riviere'));
		const oldLake = parseSave(JSON.stringify({ ...newGame(), boat: 1, zone: 'lac', ship: { x: 87, z: 51, heading: 0 } }));
		expect(oldLake.ship).toEqual(shipAtPort('lac'));
		const topOfFleuve = parseSave(JSON.stringify({ ...newGame(), boat: 2, zone: 'fleuve', ship: { x: 200, z: 20, heading: -Math.PI / 2 } }));
		expect(topOfFleuve.zone).toBe('fleuve');
		expect(topOfFleuve.ship).toEqual(shipAtPort('fleuve'));
	});

	it('drops invalid equipment and dice', () => {
		const bad = JSON.stringify({
			...newGame(),
			rod: 99,
			dice: [7, 6],
			zone: 'lune',
			inventory: { 'riviere:commun': -2, 'lac:rare': 3 }
		});
		const save = parseSave(bad);
		expect(save.rod).toBe(0);
		expect(save.dice).toEqual(newGame().dice);
		expect(save.zone).toBe('riviere');
		expect(save.inventory).toEqual({ 'lac:brochet': 3 });
	});

	it('round-trips a save', () => {
		const data = {
			...newGame(),
			money: 42,
			dice: [8, 6, 4],
			spareDice: [10],
			rod: 1,
			bestRod: 3,
			bait: 0,
			bestBait: 2,
			wardrobe: { owned: newGame().wardrobe.owned, worn: { head: 'bonnet', body: 'mariniere', neck: null } },
			journal: { 'riviere:truite-fario': 3 }
		};
		const restored = parseSave(serializeSave(data, 1000));
		expect(restored).toEqual({ ...data, savedAt: 1000 });
	});
});

describe('catch log', () => {
	it('keeps measures and records, drops broken entries', () => {
		const raw = JSON.stringify({
			...newGame(),
			stats: { 'riviere:goujon': { minLength: 10, maxLength: 14, minWeight: 0.02, maxWeight: 0.04, males: 1, females: 1 }, 'x:y': {} },
			log: { 'riviere:goujon': [{ length: 12, weight: 0.03, sex: 'male', at: 1 }, { length: -1, weight: 0, sex: 'x', at: 2 }] }
		});
		const save = parseSave(raw);
		expect(save.stats['riviere:goujon'].maxLength).toBe(14);
		expect(Object.keys(save.stats)).toEqual(['riviere:goujon']);
		expect(save.log['riviere:goujon']).toHaveLength(1);
	});
});

describe('fish id migration', () => {
	it('converts one-fish-per-rarity ids to the first species of that rarity and drops unknown ids', () => {
		const old = JSON.stringify({
			...newGame(),
			inventory: { 'riviere:commun': 2, 'riviere:goujon': 1, 'atlantide:poulpe': 4 },
			journal: { 'ocean:legendaire': 1 }
		});
		const save = parseSave(old);
		expect(save.inventory).toEqual({ 'riviere:goujon': 3 });
		expect(save.journal).toEqual({ 'ocean:coelacanthe': 1 });
	});
});

describe('storage helpers', () => {
	it('writes and reads back through storage', () => {
		const storage = new MemoryStorage() as unknown as Storage;
		writeToStorage({ ...newGame(), money: 7 }, storage);
		expect(storage.getItem(SAVE_KEY)).not.toBeNull();
		expect(loadFromStorage(storage).money).toBe(7);
	});

	it('never throws when storage is broken', () => {
		const broken = {
			getItem() {
				throw new Error('blocked');
			},
			setItem() {
				throw new Error('quota');
			}
		} as unknown as Storage;
		expect(loadFromStorage(broken)).toEqual(newGame());
		expect(writeToStorage(newGame(), broken)).toBe(false);
	});

	it('gives old saves the equipment they held, an empty bag and the default outfit', () => {
		const old = JSON.stringify({ version: 3, money: 5, player: { x: 0, z: 0 }, dice: [8, 6], rod: 3, bait: 2, boat: 0, zone: 'riviere' });
		const save = parseSave(old);
		expect(save.bestRod).toBe(3);
		expect(save.bestBait).toBe(2);
		expect(save.spareDice).toEqual([]);
		expect(save.wardrobe.worn).toEqual({ head: 'chapeau-marin', body: 'cire', neck: null });
	});

	it('never keeps more than six dice in all, nor unknown clothes', () => {
		const raw = JSON.stringify({
			...newGame(),
			dice: [6, 6, 6, 6, 6],
			spareDice: [4, 4, 4, 7],
			wardrobe: { owned: ['bonnet', 'cape-inconnue'], worn: { head: 'cape-inconnue', body: 'bonnet', neck: 'echarpe' } }
		});
		const save = parseSave(raw);
		expect(save.dice.length + save.spareDice.length).toBe(6);
		expect(save.wardrobe.owned).not.toContain('cape-inconnue');
		expect(save.wardrobe.worn).toEqual({ head: 'chapeau-marin', body: 'cire', neck: 'echarpe' });
	});
});
