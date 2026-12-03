import { describe, expect, it } from 'vitest';
import { SHIP_BOUNCE, WORLD_SCALE, boatCanEnter, type ZoneId } from './data';
import { zonesAt, type Vec2 } from './map';
import { bounce, shipAtPort, shipFits, stepShip, type Bump, type Motion, type Ship } from './navigation';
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

describe('bounce', () => {
	it('sends the boat back away from the shore, slower than it hit', () => {
		const after = bounce({ vx: -10, vz: 0 }, { x: 1, z: 0 });
		expect(after.vx).toBeGreaterThan(0);
		expect(after.vx).toBeCloseTo(10 * SHIP_BOUNCE.restitution, 5);
		expect(Math.hypot(after.vx, after.vz)).toBeLessThan(10);
	});

	it('keeps sliding along the shore, a little slowed', () => {
		const after = bounce({ vx: -4, vz: 6 }, { x: 1, z: 0 });
		expect(after.vz).toBeCloseTo(6 * SHIP_BOUNCE.friction, 5);
		expect(after.vx).toBeGreaterThan(0);
	});

	it('always backs off at least a little, even after a soft touch', () => {
		const after = bounce({ vx: -0.2, vz: 0 }, { x: 1, z: 0 });
		expect(after.vx).toBeGreaterThanOrEqual(SHIP_BOUNCE.minSpeed);
	});
});

const KEYS: Partial<MoveInput>[] = [
	{ up: true },
	{ up: true, right: true },
	{ right: true },
	{ down: true, right: true },
	{ down: true },
	{ down: true, left: true },
	{ left: true },
	{ up: true, left: true }
];
const opposite = (k: Partial<MoveInput>): Partial<MoveInput> => ({ up: !!k.down, down: !!k.up, left: !!k.right, right: !!k.left });

/** Rives variées, chacune avec le bateau de sa zone (en pixels du dessin). */
const SHORES: { name: string; zone: ZoneId; at: [number, number]; boat: number }[] = [
	{ name: 'berge de la rivière', zone: 'riviere', at: [160, 118], boat: 0 },
	{ name: 'rive du lac', zone: 'lac', at: [395, 45], boat: 1 },
	{ name: 'côte de la mer', zone: 'mer', at: [240, 268], boat: 3 },
	{ name: 'île des tropiques', zone: 'tropiques', at: [585, 476], boat: 4 },
	{ name: 'récif du marécage', zone: 'mer', at: [690, 400], boat: 4 },
	{ name: 'banquise du pôle', zone: 'pole', at: [300, 617], boat: 4 }
];

describe('never stuck against the land', () => {
	it('bounces off the shore and reports the bump', () => {
		const bumps: Bump[] = [];
		let ship: Ship = { ...px(160, 118), heading: Math.PI / 2 };
		let motion: Motion = { vx: 0, vz: 0 };
		let zone: ZoneId = 'riviere';
		for (let i = 0; i < 180; i++) {
			const r = stepShip({ ship, motion, input: { ...none, up: true }, delta: 1 / 60, zone, canEnter: () => true });
			({ ship, motion, zone } = r);
			if (r.bump) bumps.push(r.bump);
		}
		expect(bumps.length).toBeGreaterThan(0);
		// La rive nord repousse vers le sud (+z).
		expect(bumps[0].normal.z).toBeGreaterThan(0.5);
		expect(bumps[0].strength).toBeGreaterThan(0);
	});

	it('does not bounce on a closed zone: it stops and says which boat is needed', () => {
		const { blocked, ship } = sail({ ...px(312, 87), heading: 0 }, 'riviere', { right: true }, 4, 0);
		expect(blocked).toContain('lac');
		expect(zonesAt(ship)).toContain('riviere');
	});

	for (const shore of SHORES) {
		it(`always gets away from the ${shore.name}, whatever the keys`, () => {
			const canEnter = (z: ZoneId) => boatCanEnter(shore.boat, z);
			for (const push of KEYS) {
				// On fonce dans une direction pendant 4 s (contre la rive si elle est de ce côté)…
				let ship: Ship = { ...px(...shore.at), heading: 0 };
				let motion: Motion = { vx: 0, vz: 0 };
				let zone = shore.zone;
				/** Distance parcourue (et non le déplacement net : en pleine eau, on freine puis on revient). */
				const run = (input: Partial<MoveInput>, seconds: number) => {
					let travelled = 0;
					for (let i = 0; i < seconds * 60; i++) {
						const r = stepShip({ ship, motion, input: { ...none, ...input }, delta: 1 / 60, zone, canEnter });
						travelled += Math.hypot(r.ship.x - ship.x, r.ship.z - ship.z);
						({ ship, motion, zone } = r);
						expect(zonesAt(ship).length).toBeGreaterThan(0);
					}
					return travelled;
				};
				run(push, 4);
				// … puis on repart dans l'autre sens : le bateau doit réellement avancer.
				const travelled = run(opposite(push), 3);
				if (travelled < 2) throw new Error(`${shore.name} : coincé après avoir poussé ${JSON.stringify(push)} (${travelled.toFixed(2)} u)`);
				// Et il est toujours entièrement dans l'eau.
				expect(shipFits(ship, zone, () => true)).toBe(true);
			}
		});
	}
});
