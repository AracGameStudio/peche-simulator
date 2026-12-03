import type { ZoneId } from './data';
import type { Vec2 } from './map';
import { MAPS } from './world';

/**
 * Géométrie de la coque et des rectangles orientés (coque, pontons), commune
 * à la navigation et aux pontons.
 */

export interface Ship {
	x: number;
	z: number;
	/** Rotation Y : 0 = proue vers l'est (+x), π/2 = vers le nord (-z). */
	heading: number;
}

/** Rectangle orienté : centre, demi-longueur (selon `angle`), demi-largeur. */
export interface Box {
	x: number;
	z: number;
	/** Rotation Y (même convention que le cap du bateau). */
	angle: number;
	halfLength: number;
	halfWidth: number;
}

/** Repère local (x vers l'avant, z vers tribord) → monde. */
export function toWorld(origin: { x: number; z: number; angle: number }, lx: number, lz: number): Vec2 {
	const cos = Math.cos(origin.angle);
	const sin = Math.sin(origin.angle);
	return { x: origin.x + lx * cos + lz * sin, z: origin.z - lx * sin + lz * cos };
}

/** Monde → repère local d'un rectangle. */
export function toLocal(box: { x: number; z: number; angle: number }, q: Vec2): Vec2 {
	const dx = q.x - box.x;
	const dz = q.z - box.z;
	const cos = Math.cos(box.angle);
	const sin = Math.sin(box.angle);
	return { x: dx * cos - dz * sin, z: dx * sin + dz * cos };
}

/** Points de la coque à tester : centre, proue, poupe et quatre points sur les flancs. */
export function hullPoints(ship: Ship, zone: ZoneId): Vec2[] {
	const { length, width } = MAPS[zone].hull;
	const hl = length / 2;
	const hw = width / 2;
	const o = { x: ship.x, z: ship.z, angle: ship.heading };
	return [toWorld(o, 0, 0), toWorld(o, hl, 0), toWorld(o, -hl, 0), toWorld(o, hl * 0.5, hw), toWorld(o, hl * 0.5, -hw), toWorld(o, -hl * 0.5, hw), toWorld(o, -hl * 0.5, -hw)];
}

/** La coque sous forme de rectangle. */
export function hullBox(ship: Ship, zone: ZoneId): Box {
	const { length, width } = MAPS[zone].hull;
	return { x: ship.x, z: ship.z, angle: ship.heading, halfLength: length / 2, halfWidth: width / 2 };
}

function corners(b: Box): Vec2[] {
	return [
		toWorld(b, b.halfLength, b.halfWidth),
		toWorld(b, b.halfLength, -b.halfWidth),
		toWorld(b, -b.halfLength, -b.halfWidth),
		toWorld(b, -b.halfLength, b.halfWidth)
	];
}

/** Les deux rectangles se chevauchent-ils ? (théorème de l'axe séparateur) */
export function boxesOverlap(a: Box, b: Box): boolean {
	const ca = corners(a);
	const cb = corners(b);
	for (const box of [a, b]) {
		for (const axis of [
			{ x: Math.cos(box.angle), z: -Math.sin(box.angle) },
			{ x: Math.sin(box.angle), z: Math.cos(box.angle) }
		]) {
			const project = (ps: Vec2[]) => ps.map((p) => p.x * axis.x + p.z * axis.z);
			const pa = project(ca);
			const pb = project(cb);
			if (Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa)) return false;
		}
	}
	return true;
}

/** Point du rectangle le plus proche de `q` (pour savoir de quel côté on l'a heurté). */
export function closestOnBox(b: Box, q: Vec2): Vec2 {
	const local = toLocal(b, q);
	const lx = Math.max(-b.halfLength, Math.min(b.halfLength, local.x));
	const lz = Math.max(-b.halfWidth, Math.min(b.halfWidth, local.z));
	return toWorld(b, lx, lz);
}
