import { describe, expect, it } from 'vitest';
import { clampToDisc, facingAngle, inputDirection, isWalkable, onPier, step } from './movement';
import { FISHING_SPOT, PIER } from './world';

const none = { up: false, down: false, left: false, right: false };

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
		const next = step({ x: 0, z: 0 }, { ...none, right: true }, 4, 0.5, 10);
		expect(next).toEqual({ x: 2, z: 0 });
	});

	it('stays inside the walkable radius', () => {
		const next = step({ x: 4.9, z: 0 }, { ...none, right: true }, 4, 1, 5);
		expect(Math.hypot(next.x, next.z)).toBeCloseTo(5);
	});
});

describe('clampToDisc', () => {
	it('leaves inside points untouched', () => {
		expect(clampToDisc({ x: 1, z: 1 }, 5)).toEqual({ x: 1, z: 1 });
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

describe('pier', () => {
	it('can walk from the island onto the pier and reach the fishing spot', () => {
		let p = { x: 0, z: 0 };
		for (let i = 0; i < 200; i++) p = step(p, { ...none, down: true }, 4, 0.05);
		expect(onPier(p)).toBe(true);
		expect(p.z).toBeCloseTo(PIER.zEnd, 1);
		expect(isWalkable(FISHING_SPOT)).toBe(true);
	});

	it('cannot step off the side of the pier into the water', () => {
		const p = { x: 0, z: PIER.zEnd - 0.2 };
		const next = step(p, { ...none, right: true }, 4, 1);
		expect(next.x).toBe(PIER.halfWidth);
		expect(onPier(next)).toBe(true);
	});

	it('slides along the island edge instead of stopping', () => {
		const edge = { x: 5.4, z: 0 };
		const next = step(edge, { ...none, right: true, up: true }, 4, 0.1, 5.4);
		expect(next.z).toBeLessThan(0);
		expect(Math.hypot(next.x, next.z)).toBeLessThanOrEqual(5.4 + 1e-9);
	});
});
