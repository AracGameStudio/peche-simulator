import { SHIP_ACCELERATION, SHIP_TURN_RATE, ZONE_BOATS, type ZoneId } from './data';
import { PORTS, pickZone, zonesAt, type Vec2 } from './map';
import { inputDirection, type MoveInput } from './movement';
import { MAPS } from './world';

/**
 * Navigation du bateau dans le monde ouvert : accélération vers la direction
 * des touches, virage progressif, collisions avec la terre, blocage à
 * l'entrée d'une zone dont on n'a pas le bateau, et changement de zone.
 */

export interface Ship {
	x: number;
	z: number;
	/** Rotation Y : 0 = proue vers l'est (+x), π/2 = vers le nord (-z). */
	heading: number;
}

export interface Motion {
	vx: number;
	vz: number;
}

export type CanEnter = (zone: ZoneId) => boolean;

/** Le bateau à quai dans le port d'une zone. */
export function shipAtPort(zone: ZoneId): Ship {
	const port = PORTS[zone];
	return { x: port.berth.x, z: port.berth.z, heading: port.heading };
}

/** Points de la coque à tester : centre, proue, poupe et quatre points sur les flancs. */
export function hullPoints(ship: Ship, zone: ZoneId): Vec2[] {
	const { length, width } = MAPS[zone].hull;
	const hl = length / 2;
	const hw = width / 2;
	const cos = Math.cos(ship.heading);
	const sin = Math.sin(ship.heading);
	// Repère du bateau (x vers la proue, z vers tribord) → monde.
	const toWorld = (lx: number, lz: number): Vec2 => ({
		x: ship.x + lx * cos + lz * sin,
		z: ship.z - lx * sin + lz * cos
	});
	return [
		toWorld(0, 0),
		toWorld(hl, 0),
		toWorld(-hl, 0),
		toWorld(hl * 0.5, hw),
		toWorld(hl * 0.5, -hw),
		toWorld(-hl * 0.5, hw),
		toWorld(-hl * 0.5, -hw)
	];
}

export interface Placement {
	ok: boolean;
	/** Zone fermée qui empêche de passer (null si c'est la terre, ou si tout va bien). */
	blocked: ZoneId | null;
}

/** Le bateau peut-il se trouver là ? Chaque point doit être dans une eau autorisée. */
export function placement(points: Vec2[], current: ZoneId, canEnter: CanEnter): Placement {
	let blocked: ZoneId | null = null;
	let ok = true;
	for (const point of points) {
		const zones = zonesAt(point);
		if (zones.length === 0) {
			ok = false;
			continue;
		}
		if (zones.includes(current) || zones.some(canEnter)) continue;
		ok = false;
		blocked ??= zones[0];
	}
	return { ok, blocked };
}

/** Le bateau rentre-t-il entièrement dans l'eau de sa zone, à cet endroit ? */
export function shipFits(ship: Ship, zone: ZoneId, canEnter: CanEnter): boolean {
	return zonesAt(ship).includes(zone) && placement(hullPoints(ship, zone), zone, canEnter).ok;
}

const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export interface StepInput {
	ship: Ship;
	motion: Motion;
	input: MoveInput;
	delta: number;
	zone: ZoneId;
	canEnter: CanEnter;
}

export interface StepResult {
	ship: Ship;
	motion: Motion;
	/** Zone après le déplacement : si elle change, le bateau se transforme. */
	zone: ZoneId;
	/** Zone fermée contre laquelle on vient de buter. */
	blocked: ZoneId | null;
}

export function stepShip({ ship, motion, input, delta, zone, canEnter }: StepInput): StepResult {
	const direction = inputDirection(input);
	const steering = direction.x !== 0 || direction.z !== 0;
	const maxSpeed = ZONE_BOATS[zone].maxSpeed;

	// La vitesse rejoint la vitesse voulue ; on freine un peu plus fort qu'on accélère.
	const target = { x: direction.x * maxSpeed, z: direction.z * maxSpeed };
	const dvx = target.x - motion.vx;
	const dvz = target.z - motion.vz;
	const change = Math.hypot(dvx, dvz);
	const maxChange = SHIP_ACCELERATION * (steering ? 1 : 1.5) * delta;
	let vx = target.x;
	let vz = target.z;
	if (change > maxChange) {
		vx = motion.vx + (dvx / change) * maxChange;
		vz = motion.vz + (dvz / change) * maxChange;
	}

	// La proue tourne peu à peu vers la direction du mouvement.
	let heading = ship.heading;
	if (Math.hypot(vx, vz) > 0.2) {
		const turn = wrapAngle(Math.atan2(-vz, vx) - heading);
		const maxTurn = SHIP_TURN_RATE * delta;
		heading = wrapAngle(heading + Math.max(-maxTurn, Math.min(maxTurn, turn)));
	}

	// Si le bateau déborde déjà (il vient de se transformer en plus gros), on ne teste que son centre.
	const fitsNow = placement(hullPoints(ship, zone), zone, canEnter).ok;
	const test = (candidate: Ship) =>
		placement(fitsNow ? hullPoints(candidate, zone) : [candidate], zone, canEnter);

	const nx = ship.x + vx * delta;
	const nz = ship.z + vz * delta;
	const attempts: Ship[] = [
		{ x: nx, z: nz, heading },
		{ x: nx, z: ship.z, heading },
		{ x: ship.x, z: nz, heading },
		{ x: ship.x, z: ship.z, heading },
		{ x: ship.x, z: ship.z, heading: ship.heading }
	];

	let blocked: ZoneId | null = null;
	let next: Ship = ship;
	for (let i = 0; i < attempts.length; i++) {
		const result = test(attempts[i]);
		if (i === 0) blocked = result.blocked;
		if (result.ok) {
			next = attempts[i];
			break;
		}
	}

	// On perd la vitesse dans la direction où l'on a buté.
	if (next.x === ship.x) vx = 0;
	if (next.z === ship.z) vz = 0;

	const nextZone = pickZone(zone, zonesAt(next), canEnter) ?? zone;
	return { ship: next, motion: { vx, vz }, zone: nextZone, blocked };
}
