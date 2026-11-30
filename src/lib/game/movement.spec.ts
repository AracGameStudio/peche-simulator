import { describe, expect, it } from 'vitest';
import { canFishFrom, clampToDeck, facingAngle, inputDirection, onDeck, step } from './movement';
import { MAPS, spawnPoint } from './world';
import { ZONE_IDS } from './data';

const none = { up: false, down: false, left: false, right: false };
const deck = { xMin: -2, xMax: 2, zMin: -1, zMax: 1 };

describe('inputDirection', () => {
	it('is zero without input', () => {
		expect(inputDirection(none)).toEqual({ x: 0, z: 0 });
	});

	it('normalizes diagonals so they are not faster', () => {
		const d = inputDirection({ ...none, up: true, right: true });
		expect(Math.hypot(d.x, d.z)).toBeCloseTo(1);
		expect(d.x).toBeGreaterThan(0);
		expect(d.z).toBeLessThan(0);
	});

	it('cancels opposite keys', () => {
		expect(inputDirection({ ...none, left: true, right: true })).toEqual({ x: 0, z: 0 });
	});
});

describe('step', () => {
	it('moves at the given speed', () => {
		expect(step({ x: 0, z: 0 }, { ...none, right: true }, 4, 0.25, deck)).toEqual({ x: 1, z: 0 });
	});

	it('never leaves the deck and slides along the rail', () => {
		const next = step({ x: 0, z: 0.9 }, { ...none, right: true, down: true }, 4, 1, deck);
		expect(next.z).toBe(deck.zMax);
		expect(next.x).toBeGreaterThan(0);
		expect(onDeck(next, deck)).toBe(true);
	});

	it('brings back a player standing off the deck (old save, new boat)', () => {
		expect(step({ x: 0, z: 7.8 }, none, 4, 0.016, deck)).toEqual({ x: 0, z: 1 });
	});
});

describe('clampToDeck', () => {
	it('leaves deck points untouched', () => {
		expect(clampToDeck({ x: 1, z: 0.5 }, deck)).toEqual({ x: 1, z: 0.5 });
	});
});

describe('canFishFrom', () => {
	it('only near the rail facing the camera', () => {
		expect(canFishFrom({ x: 0, z: deck.zMax }, deck)).toBe(true);
		expect(canFishFrom({ x: 0, z: 0 }, deck)).toBe(false);
	});

	it('every map has a spawn on deck and a reachable fishing rail', () => {
		for (const zone of ZONE_IDS) {
			const map = MAPS[zone];
			const spawn = spawnPoint(zone);
			expect(onDeck(spawn, map.deck)).toBe(true);
			let p = spawn;
			for (let i = 0; i < 50; i++) p = step(p, { ...none, down: true }, 4, 0.05, map.deck);
			expect(canFishFrom(p, map.deck)).toBe(true);
		}
	});
});

describe('facingAngle', () => {
	it('is null when idle', () => {
		expect(facingAngle({ x: 0, z: 0 })).toBeNull();
	});

	it('faces +z with angle 0', () => {
		expect(facingAngle({ x: 0, z: 1 })).toBe(0);
	});
});
