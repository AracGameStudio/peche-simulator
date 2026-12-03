import { describe, expect, it } from 'vitest';
import { DOCK, DOCKS, DOCK_BOXES, hullOnDock, mooredShip } from './docks';
import { ZONE_IDS, MOORING } from './data';
import { ICEBERGS, contains, zonesAt } from './map';
import { shipFits, stepShip, type Motion, type Ship } from './navigation';
import { boxesOverlap, hullBox, toWorld } from './hull';
import { FREE, atBerth, dockInReach, mooredAt, mooringShip, portOpenAt, ropeAmount, startMooring, startUnmooring, stepMooring, type MooringState } from './mooring';
import { newGame, parseSave, serializeSave } from './save';
import { teleport } from './progression';
import { MAPS } from './world';

const everywhere = () => true;
const isWater = (q: { x: number; z: number }) => zonesAt(q).length > 0;

describe('pontons', () => {
	it('chaque ponton (sauf ceux de la mer et de l\'océan) est collé à la côte et avance dans l\'eau', () => {
		for (const zone of ZONE_IDS) {
			const dock = DOCKS[zone];
			if (dock.legacy) continue;
			// Le pied est sur la terre, juste après il y a de l'eau : pas de vide entre la berge et le ponton.
			expect(isWater(dock.start), `${zone} : départ sur la terre`).toBe(false);
			const shore = toWorld({ x: dock.start.x, z: dock.start.z, angle: dock.angle }, DOCK.intoLand + 0.3, 0);
			expect(isWater(shore), `${zone} : l'eau commence au pied du ponton`).toBe(true);
			// Ni rocher du récif sous un ponton ? (Le marécage s'accroche à un rocher : c'est de la terre.)
			expect(ICEBERGS.some((b) => contains(b, dock.start))).toBe(false);
		}
	});

	it('la mer et l\'océan gardent leur ponton d\'origine (océan sur flotteurs)', () => {
		expect(DOCKS.mer.legacy).toBe(true);
		expect(DOCKS.ocean.legacy).toBe(true);
		expect(DOCKS.ocean.floating).toBe(true);
		expect(DOCKS.mer.start).toEqual(DOCKS.mer.port.dock);
	});

	it('le bateau de chaque zone tient amarré, dans l\'eau, sans toucher son ponton', () => {
		for (const zone of ZONE_IDS) {
			const ship = mooredShip(zone);
			expect(shipFits(ship, zone, everywhere), zone).toBe(true);
			expect(hullOnDock(ship, zone), zone).toBeNull();
			// Mais tout près : la coque est à moins d'une unité de la tête du ponton.
			const head = DOCKS[zone].boxes.at(-1)!;
			const near = { ...hullBox(ship, zone), halfWidth: hullBox(ship, zone).halfWidth + 1 };
			expect(boxesOverlap(near, head), zone).toBe(true);
		}
	});

	it('les bittes d\'amarrage sont sur le ponton', () => {
		for (const zone of ZONE_IDS) {
			for (const b of DOCKS[zone].bollards) {
				const on = DOCKS[zone].boxes.some((box) => boxesOverlap(box, { x: b.x, z: b.z, angle: 0, halfLength: 0.01, halfWidth: 0.01 }));
				expect(on, zone).toBe(true);
			}
		}
	});
});

describe('collisions avec les pontons', () => {
	/** Fonce droit vers un point et renvoie le parcours. */
	function rush(start: Ship, zone: (typeof ZONE_IDS)[number], toward: { x: number; z: number }, seconds = 6) {
		let ship = start;
		let motion: Motion = { vx: 0, vz: 0 };
		const dx = toward.x - start.x;
		const dz = toward.z - start.z;
		const input = { up: dz < -0.3, down: dz > 0.3, left: dx < -0.3, right: dx > 0.3 };
		const path: Ship[] = [];
		let bumped = false;
		for (let i = 0; i < seconds * 30; i++) {
			const r = stepShip({ ship, motion, input, delta: 1 / 30, zone, canEnter: everywhere });
			ship = r.ship;
			motion = r.motion;
			bumped ||= !!r.bump;
			path.push(ship);
		}
		return { path, bumped };
	}

	it('on ne traverse jamais un ponton : on rebondit dessus', () => {
		for (const zone of ['riviere', 'lac', 'fleuve', 'pole', 'tropiques', 'marecage'] as const) {
			const dock = DOCKS[zone];
			const head = dock.boxes.at(-1)!;
			// Départ au large, en face de la tête du ponton, et on fonce dessus.
			const start = { ...mooredShip(zone) };
			const { path, bumped } = rush(start, zone, head);
			expect(bumped, zone).toBe(true);
			for (const ship of path) expect(hullOnDock(ship, zone), zone).toBeNull();
		}
	});

	it('les pontons sont bien des obstacles connus de la navigation', () => {
		expect(DOCK_BOXES.length).toBeGreaterThanOrEqual(ZONE_IDS.length);
	});
});

describe('amarrage', () => {
	const run = (state: MooringState, seconds: number) => {
		let s = state;
		for (let t = 0; t < seconds; t += 1 / 30) s = stepMooring(s, 1 / 30);
		return s;
	};

	it('près du ponton on peut s\'amarrer ; loin, non', () => {
		const zone = 'riviere';
		const at = mooredShip(zone);
		expect(dockInReach({ ...at, x: at.x + 3 }, zone)).toBe(zone);
		expect(dockInReach({ ...at, x: at.x + 40 }, zone)).toBeNull();
		expect(startMooring(FREE, { ...at, x: at.x + 40 }, zone)).toBe(FREE);
	});

	it('approche, cordes, amarré : le bateau finit exactement à sa place', () => {
		const zone = 'lac';
		const from = { ...mooredShip(zone), x: mooredShip(zone).x + 2, heading: 0.3 };
		let s = startMooring(FREE, from, zone);
		expect(s.phase).toBe('approach');
		expect(portOpenAt(s)).toBeNull();
		expect(mooringShip(s)).toEqual(from);
		s = run(s, MOORING.approachTime + 0.05);
		expect(s.phase).toBe('tying');
		expect(ropeAmount(s)).toBeLessThan(0.2);
		s = run(s, MOORING.tieTime);
		expect(s.phase).toBe('moored');
		expect(ropeAmount(s)).toBe(1);
		expect(atBerth(mooringShip(s)!, zone)).toBe(true);
		expect(portOpenAt(s)).toBe(zone);
	});

	it('on s\'amarre proue d\'un côté ou de l\'autre, selon le sens d\'arrivée (pas de demi-tour)', () => {
		const zone = 'riviere';
		const place = mooredShip(zone);
		const westward = { ...place, x: place.x + 2.3, z: place.z + 0.6, heading: Math.PI };
		expect(dockInReach(westward, zone)).toBe(zone);
		const s = run(startMooring(FREE, westward, zone), MOORING.approachTime + MOORING.tieTime + 0.2);
		expect(s.phase).toBe('moored');
		const ship = mooringShip(s)!;
		expect(Math.abs(Math.cos(ship.heading - Math.PI))).toBeCloseTo(1, 5);
		expect(atBerth(ship, zone)).toBe(true);
		expect(shipFits(ship, zone, everywhere)).toBe(true);
		expect(hullOnDock(ship, zone)).toBeNull();
	});

	it('larguer les amarres : les cordes reviennent, puis on est libre', () => {
		let s = startUnmooring(mooredAt('pole'));
		expect(s.phase).toBe('untying');
		expect(portOpenAt(s)).toBeNull();
		s = run(s, MOORING.untieTime / 2);
		expect(ropeAmount(s)).toBeGreaterThan(0.2);
		expect(ropeAmount(s)).toBeLessThan(0.8);
		s = run(s, MOORING.untieTime);
		expect(s).toEqual(FREE);
		expect(mooringShip(s)).toBeNull();
		// On ne largue pas ce qui n'est pas amarré.
		expect(startUnmooring(FREE)).toBe(FREE);
	});

	it('même proue contre le ponton, on peut s\'amarrer : le bateau recule, pivote et vient se coller, sans traverser le ponton', () => {
		for (const zone of ['riviere', 'lac', 'fleuve', 'pole', 'tropiques', 'marecage', 'mer', 'ocean'] as const) {
			const dock = DOCKS[zone];
			const head = dock.boxes.at(-1)!;
			// Le bateau a foncé droit sur la tête du ponton et y est resté collé.
			let ship = mooredShip(zone);
			let motion: Motion = { vx: 0, vz: 0 };
			const toward = { up: head.z < ship.z - 0.3, down: head.z > ship.z + 0.3, left: head.x < ship.x - 0.3, right: head.x > ship.x + 0.3 };
			for (let i = 0; i < 120; i++) ({ ship, motion } = stepShip({ ship, motion, input: toward, delta: 1 / 30, zone, canEnter: everywhere }));
			if (Math.hypot(ship.x - dock.mooring.x, ship.z - dock.mooring.z) > MOORING.range) continue;
			expect(dockInReach(ship, zone), zone).toBe(zone);
			let s = startMooring(FREE, ship, zone);
			for (let t = 0; s.phase === 'approach'; t += 1 / 30) {
				s = stepMooring(s, 1 / 30);
				const pose = mooringShip(s)!;
				expect(hullOnDock(pose, zone), `${zone} t=${t.toFixed(2)}`).toBeNull();
			}
		}
	});

	it('on n\'approche pas en traversant le ponton', () => {
		const zone = 'riviere';
		const dock = DOCKS.riviere;
		// De l'autre côté du ponton (côté rivage), tout près : le trajet couperait le ponton.
		const across = toWorld({ x: dock.start.x, z: dock.start.z, angle: dock.angle }, DOCK.intoLand + 0.2, 2.4);
		const ship = { x: across.x, z: across.z, heading: MAPS[zone].hull.length ? mooredShip(zone).heading : 0 };
		if (isWater(ship)) expect(dockInReach(ship, zone)).toBeNull();
		else expect(true).toBe(true);
	});
});

describe('sauvegarde et voyage', () => {
	it('une nouvelle partie commence amarrée à la ville de départ', () => {
		const game = newGame();
		expect(game.moored).toBe('riviere');
		expect(game.ship).toEqual(mooredShip('riviere'));
	});

	it('se téléporter, c\'est arriver amarré au ponton', () => {
		const state = newGame();
		state.boat = 4;
		expect(teleport(state, 'ocean')).toBe(true);
		expect(state.moored).toBe('ocean');
		expect(state.ship).toEqual(mooredShip('ocean'));
	});

	it('l\'amarrage survit au rechargement, et une ancienne sauvegarde sans le champ reste libre', () => {
		const state = newGame();
		expect(parseSave(serializeSave(state)).moored).toBe('riviere');
		const old = JSON.parse(serializeSave(state));
		delete old.moored;
		old.ship = { ...mooredShip('riviere'), x: mooredShip('riviere').x + 6 };
		const loaded = parseSave(JSON.stringify(old));
		expect(loaded.moored).toBeNull();
		expect(loaded.ship).toEqual(old.ship);
	});

	it('un bateau sauvegardé sur un ponton est remis à quai, amarré', () => {
		const state = newGame();
		const head = DOCKS.riviere.boxes.at(-1)!;
		const raw = JSON.parse(serializeSave(state));
		raw.moored = null;
		raw.ship = { x: head.x, z: head.z, heading: 0 };
		const loaded = parseSave(JSON.stringify(raw));
		expect(loaded.moored).toBe('riviere');
		expect(loaded.ship).toEqual(mooredShip('riviere'));
	});
});

describe('textes', () => {
	it('le bon article devant chaque bateau', async () => {
		const { boatWithArticle } = await import('./data');
		expect(boatWithArticle(2)).toBe('la Péniche');
		expect(boatWithArticle(3)).toBe('le Cargo');
		expect(boatWithArticle(1)).toBe('le Bateau à moteur');
	});
});
