import { describe, expect, it } from 'vitest';
import { TRAIL_POINTS, WakeTrail } from './wakeTrail';

const settings = { spacing: 0.5, maxLength: 7, lifetime: 2, teleport: 5 };

/** Fait avancer la poupe de `distance` unités dans la direction donnée, à 60 images/s. */
function sail(trail: WakeTrail, from: [number, number], dir: [number, number], speed: number, seconds: number, t0 = 0) {
	let [x, z] = from;
	let t = t0;
	for (let i = 0; i < seconds * 60; i++) {
		x += dir[0] * speed / 60;
		z += dir[1] * speed / 60;
		t += 1 / 60;
		trail.update(x, z, t);
	}
	return { x, z, t };
}

describe('WakeTrail', () => {
	it('starts at the stern and lays points behind it as the boat moves', () => {
		const trail = new WakeTrail(settings);
		const end = sail(trail, [0, 0], [1, 0], 5, 1);
		expect(trail.points[0]).toMatchObject({ x: end.x, z: end.z });
		for (let i = 1; i < trail.points.length; i++) expect(trail.points[i].x).toBeLessThan(trail.points[i - 1].x);
		expect(trail.points.length).toBeGreaterThan(5);
	});

	it('follows the real path in a turn instead of staying straight behind the boat', () => {
		const trail = new WakeTrail(settings);
		const a = sail(trail, [0, 0], [1, 0], 5, 1);
		sail(trail, [a.x, a.z], [0, 1], 5, 0.6, a.t);
		// Les points anciens sont restés sur la première ligne droite (z = 0).
		expect(trail.points.some((p) => p.z === 0 && p.x < a.x - 0.5)).toBe(true);
		expect(trail.points[0].z).toBeGreaterThan(2);
	});

	it('is at most about half as long as the old fixed wake (14 units)', () => {
		const trail = new WakeTrail(settings);
		sail(trail, [0, 0], [1, 0], 12, 3);
		const tail = trail.points[trail.points.length - 2];
		expect(trail.odometer - tail.odometer).toBeLessThanOrEqual(settings.maxLength);
		expect(trail.points.length).toBeLessThanOrEqual(TRAIL_POINTS);
	});

	it('anchors each point in the world: a laid point never moves afterwards', () => {
		const trail = new WakeTrail(settings);
		const a = sail(trail, [0, 0], [1, 0], 5, 0.5);
		const laid = { ...trail.points[2] };
		sail(trail, [a.x, a.z], [1, 0], 5, 0.3, a.t);
		expect(trail.points.find((p) => p.odometer === laid.odometer)).toEqual(laid);
	});

	it('lets the points age when the boat stops, and drops them after their lifetime', () => {
		const trail = new WakeTrail(settings);
		const a = sail(trail, [0, 0], [1, 0], 5, 1);
		const count = trail.points.length;
		trail.trim(a.t + 0.5);
		expect(trail.points.length).toBe(count);
		trail.trim(a.t + settings.lifetime + 0.1);
		expect(trail.points.length).toBeLessThanOrEqual(2);
	});

	it('starts afresh after a teleport (port) instead of drawing a line across the map', () => {
		const trail = new WakeTrail(settings);
		sail(trail, [0, 0], [1, 0], 5, 1);
		trail.update(200, 100, 2);
		expect(trail.points).toEqual([{ x: 200, z: 100, odometer: trail.odometer, born: 2 }]);
	});

	it('writes its points for the shader', () => {
		const trail = new WakeTrail(settings);
		sail(trail, [0, 0], [1, 0], 5, 0.5);
		const buffer = new Float32Array(TRAIL_POINTS * 4);
		const count = trail.write(buffer);
		expect(count).toBe(trail.points.length);
		expect(buffer[0]).toBeCloseTo(trail.points[0].x, 4);
		expect(buffer[2]).toBeCloseTo(trail.points[0].odometer, 4);
	});
});
