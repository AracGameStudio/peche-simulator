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
		const start = { ...px(312, 87), heading: 0 };
		const { ship, zone, blocked } = sail(start, 'riviere', { right: true }, 4, 0);
		expect(zone).toBe('riviere');
		expect(blocked).toContain('lac');
		expect(zonesAt(ship)).toContain('riviere');
	});

	it('turns into the lake boat when entering the lake with it', () => {
		const start = { ...px(312, 87), heading: 0 };
		const { zone } = sail(start, 'riviere', { right: true }, 4, 1);
		expect(zone).toBe('lac');
	});

	it('a motor boat on the lake is stopped at the fleuve without the barge', () => {
		const start = { ...px(400, 80), heading: -Math.PI / 2 };
		const { ship, zone, blocked } = sail(start, 'lac', { down: true }, 4, 1);
		expect(zone).toBe('lac');
		expect(blocked).toContain('fleuve');
		expect(zonesAt(ship)).toContain('lac');
	});

	it('goes down from the lake into the fleuve with the barge, and back up', () => {
		const down = sail({ ...px(400, 80), heading: -Math.PI / 2 }, 'lac', { down: true }, 5, 2);
		expect(down.zone).toBe('fleuve');
		const up = sail(down.ship, 'fleuve', { up: true }, 6, 2);
		expect(up.zone).toBe('lac');
	});

	it('the river never leads into the fleuve directly', () => {
		const { zones } = sail({ ...px(160, 118), heading: 0 }, 'riviere', { right: true }, 20, 4);
		expect(zones).not.toContain('fleuve');
	});
});
