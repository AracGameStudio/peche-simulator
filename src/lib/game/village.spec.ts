import { describe, expect, it } from 'vitest';
import { getDecor, VEGETATION_KINDS } from './decor';
import { isWater, zonesAt } from './map';
import {
	BEAVERS,
	HOUSES,
	PATH,
	PLAZA,
	beaverPose,
	blockedByBuilding,
	boardingSpot,
	doorOf,
	houseBox,
	houseNear,
	inPlaza,
	nearBoat,
	stepWalker,
	walkable,
	type Walker
} from './village';

const still = { up: false, down: false, left: false, right: false };

describe('ville des castors', () => {
	it('has five houses with the penguin house in the middle, all on dry land', () => {
		expect(HOUSES.map((h) => h.kind)).toEqual(['bateaux', 'aquarium', 'pingouin', 'boutique', 'casino']);
		const middle = HOUSES[2];
		expect(Math.abs(middle.x - PLAZA.x)).toBeLessThan(1);
		for (const h of HOUSES) {
			const box = houseBox(h, 0);
			for (const [lx, lz] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) {
				const q = { x: h.x, z: h.z };
				const c = Math.cos(box.angle), s = Math.sin(box.angle);
				const x = lx * box.halfLength, z = lz * box.halfWidth;
				q.x += x * c + z * s;
				q.z += -x * s + z * c;
				expect(isWater(q), `${h.kind} dans l'eau`).toBe(false);
			}
		}
	});

	it('can be reached on foot from the starting pier, in one piece', () => {
		// On peut marcher, pas à pas, de la tête du ponton jusqu'à chaque porte.
		const targets = [...PATH, ...HOUSES.map(doorOf)];
		expect(walkable(boardingSpot())).toBe(true);
		for (let i = 1; i < PATH.length; i++) {
			const a = PATH[i - 1], b = PATH[i];
			for (let t = 0; t <= 1; t += 0.02) {
				const q = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
				expect(walkable(q), `chemin coupé en ${q.x.toFixed(1)}, ${q.z.toFixed(1)}`).toBe(true);
				expect(zonesAt(q)).toEqual([]);
			}
		}
		const spot = boardingSpot();
		for (let t = 0; t <= 1; t += 0.05) {
			const q = { x: spot.x + (PATH[0].x - spot.x) * t, z: spot.z + (PATH[0].z - spot.z) * t };
			expect(walkable(q)).toBe(true);
		}
		for (const door of targets.slice(PATH.length)) expect(walkable(door)).toBe(true);
	});

	it('walks with the keys, slides along walls and stops at the edge', () => {
		let w: Walker = { ...PATH[2], heading: 0, moving: false };
		w = stepWalker(w, { ...still, right: true }, 0.1);
		expect(w.x).toBeGreaterThan(PATH[2].x);
		expect(w.moving).toBe(true);
		expect(w.heading).toBeCloseTo(Math.PI / 2);
		// Vers l'ouest, hors du chemin : il ne peut pas aller loin.
		let n: Walker = { ...PATH[1], heading: 0, moving: false };
		for (let i = 0; i < 100; i++) n = stepWalker(n, { ...still, left: true }, 0.1);
		expect(walkable(n)).toBe(true);
		expect(n.x).toBeGreaterThan(PATH[1].x - 2);
		// Contre une maison, on longe le mur au lieu de rester collé.
		let s: Walker = { x: PLAZA.x + 2, z: PLAZA.z - 7, heading: 0, moving: false };
		for (let i = 0; i < 60; i++) s = stepWalker(s, { ...still, up: true, right: true }, 0.1);
		expect(blockedByBuilding(s)).toBe(false);
		expect(s.x).toBeGreaterThan(PLAZA.x + 4);
	});

	it('finds the door we stand at and the way back to the boat', () => {
		expect(houseNear(doorOf(HOUSES[2]))?.kind).toBe('pingouin');
		expect(houseNear({ x: PLAZA.x, z: PLAZA.z + 8 })).toBeNull();
		expect(nearBoat(boardingSpot())).toBe(true);
		expect(nearBoat(PATH[3])).toBe(false);
	});

	it('lets the beavers stroll on the square, never through a house', () => {
		for (const beaver of BEAVERS) {
			let moved = false;
			const first = beaverPose(beaver, 0);
			for (let t = 0; t < 120; t += 0.37) {
				const p = beaverPose(beaver, t);
				expect(inPlaza(p), `castor hors de la place en ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBe(true);
				expect(blockedByBuilding(p)).toBe(false);
				if (Math.hypot(p.x - first.x, p.z - first.z) > 1) moved = true;
			}
			expect(moved).toBe(true);
		}
	});

	it('keeps trees and plants off the path and the square', () => {
		const plants = getDecor().filter((d) => VEGETATION_KINDS.includes(d.kind) || d.kind === 'tree' || d.kind === 'pine');
		for (const d of plants) {
			expect(walkable(d), `${d.kind} sur le chemin en ${d.x.toFixed(1)}, ${d.z.toFixed(1)}`).toBe(false);
		}
	});
});
