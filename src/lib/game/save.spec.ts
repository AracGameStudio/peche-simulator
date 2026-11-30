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

	it('round-trips a save', () => {
		const data = { ...newGame(), money: 42, player: { x: 1.5, z: -2 } };
		const restored = parseSave(serializeSave(data, 1000));
		expect(restored).toEqual({ ...data, savedAt: 1000 });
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
