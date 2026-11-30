import { describe, expect, it } from 'vitest';
import { clampToDisc, facingAngle, inputDirection, step } from './movement';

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
