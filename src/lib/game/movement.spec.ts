import { describe, expect, it } from 'vitest';
import { facingAngle, inputDirection } from './movement';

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

describe('facingAngle', () => {
	it('is null when idle', () => {
		expect(facingAngle({ x: 0, z: 0 })).toBeNull();
	});

	it('faces +z with angle 0', () => {
		expect(facingAngle({ x: 0, z: 1 })).toBe(0);
	});
});
