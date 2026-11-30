import { describe, expect, it } from 'vitest';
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

	it('migrates a version 1 save, keeping money and position', () => {
		const v1 = JSON.stringify({ version: 1, money: 12, player: { x: 1, z: 2 }, savedAt: 5 });
		expect(parseSave(v1)).toEqual({ ...newGame(), money: 12, player: { x: 1, z: 2 }, savedAt: 5 });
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
			player: { x: 1.5, z: -2 },
			dice: [8, 6, 4],
			rod: 2,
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
});
