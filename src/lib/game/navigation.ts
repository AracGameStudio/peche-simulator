import { SHIP_ACCELERATION, SHIP_BOUNCE, SHIP_TURN_RATE, ZONE_BOATS, type ZoneId } from './data';
import { PORTS, pickZone, zonesAt, type Vec2 } from './map';
import { inputDirection, type MoveInput } from './movement';
import { MAPS } from './world';

/**
 * Navigation du bateau dans le monde ouvert : accélération vers la direction
 * des touches, virage progressif, rebond contre la terre, blocage à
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
	/** Points de la coque qui touchent la terre (ou sortent de la carte). */
	land: Vec2[];
}

/** Le bateau peut-il se trouver là ? Chaque point doit être dans une eau autorisée. */
export function placement(points: Vec2[], current: ZoneId, canEnter: CanEnter): Placement {
	let blocked: ZoneId | null = null;
	let ok = true;
	const land: Vec2[] = [];
	for (const point of points) {
		const zones = zonesAt(point);
		if (zones.length === 0) {
			ok = false;
			land.push(point);
			continue;
		}
		if (zones.includes(current) || zones.some(canEnter)) continue;
		ok = false;
		blocked ??= zones[0];
	}
	return { ok, blocked, land };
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

/** Un choc contre la terre : force (vitesse d'impact) et direction du large. */
export interface Bump {
	strength: number;
	/** Direction vers laquelle le bateau est repoussé (normalisée). */
	normal: Vec2;
	/** Point de contact approximatif (pour la gerbe d'écume). */
	at: Vec2;
}

export interface StepResult {
	ship: Ship;
	motion: Motion;
	/** Zone après le déplacement : si elle change, le bateau se transforme. */
	zone: ZoneId;
	/** Zone fermée contre laquelle on vient de buter. */
	blocked: ZoneId | null;
	/** Choc contre la terre pendant ce pas (null s'il n'y en a pas). */
	bump: Bump | null;
}

/**
 * Rebond : renvoie la vitesse vers le large. La partie de la vitesse qui va
 * dans la rive est inversée (et réduite), celle le long de la rive est
 * freinée ; on garde au moins une petite vitesse de recul pour se décoller.
 */
export function bounce(motion: Motion, normal: Vec2): Motion {
	const into = motion.vx * normal.x + motion.vz * normal.z;
	// Composante le long de la rive, freinée par le frottement.
	let vx = (motion.vx - into * normal.x) * SHIP_BOUNCE.friction;
	let vz = (motion.vz - into * normal.z) * SHIP_BOUNCE.friction;
	// Composante vers le large : l'impact renvoyé, ou au moins la vitesse minimale de recul.
	const away = Math.max(into < 0 ? -into * SHIP_BOUNCE.restitution : into, SHIP_BOUNCE.minSpeed);
	vx += normal.x * away;
	vz += normal.z * away;
	return { vx, vz };
}

/** Direction du large : moyenne des directions qui vont des points touchant la terre vers le centre du bateau. */
export function awayFromLand(center: Vec2, land: Vec2[], fallback: Vec2): Vec2 {
	let x = 0;
	let z = 0;
	for (const p of land) {
		const d = Math.hypot(center.x - p.x, center.z - p.z) || 1;
		x += (center.x - p.x) / d;
		z += (center.z - p.z) / d;
	}
	let length = Math.hypot(x, z);
	if (length < 1e-6) {
		x = fallback.x;
		z = fallback.z;
		length = Math.hypot(x, z);
	}
	return length < 1e-6 ? { x: 1, z: 0 } : { x: x / length, z: z / length };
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

	// Tentatives, de la meilleure à la plus prudente. Pour chaque déplacement, on essaie
	// aussi sans tourner : si le virage ferait toucher la terre à la coque, on avance
	// quand même (sinon le bateau restait coincé, incapable de tourner comme d'avancer).
	const attemptsFor = (vx: number, vz: number): Ship[] => {
		const nx = ship.x + vx * delta;
		const nz = ship.z + vz * delta;
		return [
			{ x: nx, z: nz, heading },
			{ x: nx, z: nz, heading: ship.heading },
			{ x: nx, z: ship.z, heading },
			{ x: nx, z: ship.z, heading: ship.heading },
			{ x: ship.x, z: nz, heading },
			{ x: ship.x, z: nz, heading: ship.heading },
			{ x: ship.x, z: ship.z, heading },
			{ x: ship.x, z: ship.z, heading: ship.heading }
		];
	};

	let blocked: ZoneId | null = null;
	let bump: Bump | null = null;
	const first = test(attemptsFor(vx, vz)[0]);
	blocked = first.blocked;

	// Choc contre la terre (pas contre une zone fermée) : rebond vers le large.
	if (!first.ok && first.land.length > 0 && !first.blocked) {
		const candidate = { x: ship.x + vx * delta, z: ship.z + vz * delta };
		const speed = Math.hypot(vx, vz);
		const normal = awayFromLand(candidate, first.land, speed > 0 ? { x: -vx / speed, z: -vz / speed } : { x: 0, z: 0 });
		const strength = Math.max(0, -(vx * normal.x + vz * normal.z));
		if (strength > 0) {
			const contact = first.land.reduce((s, p) => ({ x: s.x + p.x / first.land.length, z: s.z + p.z / first.land.length }), { x: 0, z: 0 });
			bump = { strength, normal, at: contact };
			({ vx, vz } = bounce({ vx, vz }, normal));
		}
	}

	let next: Ship = ship;
	for (const attempt of attemptsFor(vx, vz)) {
		if (test(attempt).ok) {
			next = attempt;
			break;
		}
	}

	// Sans rebond, on perd la vitesse dans la direction où l'on a buté.
	if (!bump) {
		if (next.x === ship.x) vx = 0;
		if (next.z === ship.z) vz = 0;
	}

	const nextZone = pickZone(zone, zonesAt(next), canEnter) ?? zone;
	return { ship: next, motion: { vx, vz }, zone: nextZone, blocked, bump };
}
