import { describe, expect, it } from 'vitest';
import { WORLD_SCALE, boatCanEnter, type ZoneId } from './data';
import { zonesAt, type Vec2 } from './map';
import { shipAtPort, shipFits, stepShip, type Motion, type Ship } from './navigation';
import type { MoveInput } from './movement';

const px = (x: number, y: number): Vec2 => ({ x: x * WORLD_SCALE, z: y * WORLD_SCALE });
const none: MoveInput = { up: false, down: false, left: false, right: false };

/** Navigue pendant `seconds` secondes avec les touches données (60 images par seconde). */
function sail(start: Ship, zone: ZoneId, input: Partial<MoveInput>, seconds: number, boat: number) {
	let ship = start;
	let motion: Motion = { vx: 0, vz: 0 };
	const zones: ZoneId[] = [zone];
	const blocked: ZoneId[] = [];
	for (let i = 0; i < seconds * 60; i++) {
		const r = stepShip({ ship, motion, input: { ...none, ...input }, delta: 1 / 60, zone, canEnter: (z) => boatCanEnter(boat, z) });
		ship = r.ship;
		motion = r.motion;
		zone = r.zone;
		zones.push(zone);
		if (r.blocked) blocked.push(r.blocked);
	}
	return { ship, motion, zone, zones, blocked };
}

describe('stepShip', () => {
	it('accelerates toward the keys and turns the bow that way', () => {
		const start = { ...px(400, 350), heading: Math.PI / 2 };
		const { ship, motion } = sail(start, 'mer', { right: true }, 3, 3);
		expect(ship.x).toBeGreaterThan(start.x + 10);
		expect(Math.abs(ship.heading)).toBeLessThan(0.05);
		expect(motion.vx).toBeGreaterThan(10);
	});

	it('slows down and stops without keys', () => {
		const moving = sail({ ...px(400, 350), heading: 0 }, 'mer', { right: true }, 2, 3);
		let ship = moving.ship;
		let motion = moving.motion;
		for (let i = 0; i < 180; i++) ({ ship, motion } = stepShip({ ship, motion, input: none, delta: 1 / 60, zone: 'mer', canEnter: () => true }));
		expect(Math.hypot(motion.vx, motion.vz)).toBe(0);
	});

	it('never sails onto land', () => {
		const { ship } = sail(shipAtPort('mer'), 'mer', { up: true }, 6, 3);
		expect(shipFits(ship, 'mer', () => true)).toBe(true);
	});

	it('stops at a zone you do not have the boat for, and says which one', () => {
		const start = { ...px(232, 104), heading: Math.PI };
		const { ship, zone, blocked } = sail(start, 'riviere', { left: true }, 4, 0);
		expect(zone).toBe('riviere');
		expect(blocked).toContain('lac');
		expect(zonesAt(ship)).toContain('riviere');
	});

	it('turns into the lake boat when entering the lake with it', () => {
		const start = { ...px(232, 104), heading: Math.PI };
		const { zone } = sail(start, 'riviere', { left: true }, 4, 1);
		expect(zone).toBe('lac');
	});

	it('a barge going down the fleuve stays a barge when crossing the river', () => {
		const start = { ...px(400, 60), heading: -Math.PI / 2 };
		const { ship, zones } = sail(start, 'fleuve', { down: true }, 5, 2);
		expect(ship.z).toBeGreaterThan(px(0, 120).z);
		expect(new Set(zones)).toEqual(new Set(['fleuve']));
	});

	it('a rowing boat crosses the fleuve through the lock without entering it', () => {
		const start = { ...px(300, 104), heading: 0 };
		const { ship, zones } = sail(start, 'riviere', { right: true }, 18, 0);
		expect(ship.x).toBeGreaterThan(px(460, 0).x);
		expect(new Set(zones)).toEqual(new Set(['riviere']));
	});
});
