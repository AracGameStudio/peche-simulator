import { DOCKS } from './docks';
import type { Vec2 } from './map';
import type { MoveInput } from './movement';
import { toLocal, type Box } from './hull';

/**
 * La ville des castors, au nord de la rivière, entre la ville de départ et le
 * lac. On y va à pied depuis le ponton de la ville de départ, par un chemin qui
 * longe la rive. Tout est en bois : maisons en rondins, palissades, souches.
 *
 * Le pingouin à pied ne peut marcher que sur le ponton, le chemin et la place
 * du village (pas dans les maisons ni dans le totem du milieu).
 */

export type HouseKind = 'pingouin' | 'aquarium' | 'boutique' | 'bateaux' | 'casino';

export interface House {
	kind: HouseKind;
	label: string;
	/** Ce qu'on lit en s'approchant de la porte. */
	note: string;
	x: number;
	z: number;
	/** Largeur (le long de la façade) et profondeur. */
	width: number;
	depth: number;
	/** Rotation Y : la porte regarde vers (sin, cos) de cet angle (0 = plein sud, vers la caméra). */
	angle: number;
}

/** Le centre de la place, où se dresse le totem. */
export const PLAZA = { x: 101, z: 30, rx: 15, rz: 9 };
export const TOTEM_RADIUS = 2;

/** Les cinq maisons, en arc au nord de la place, porte vers la place. */
export const HOUSES: House[] = [
	{ kind: 'bateaux', label: 'Chantier naval', note: 'Les bateaux se vendront ici bientôt.', x: 85, z: 30, width: 7, depth: 6, angle: 0.9 },
	{ kind: 'aquarium', label: 'Grand aquarium', note: 'Bientôt, tes plus belles prises nageront ici.', x: 90.5, z: 19.5, width: 9, depth: 6.5, angle: 0.4 },
	{ kind: 'pingouin', label: 'Maison du pingouin', note: 'Chez toi ! On pourra bientôt y entrer.', x: 101, z: 17.8, width: 8, depth: 6.5, angle: 0 },
	{ kind: 'boutique', label: 'Boutique', note: 'La boutique ouvrira bientôt ses portes.', x: 111.5, z: 19.5, width: 7, depth: 6, angle: -0.4 },
	{ kind: 'casino', label: 'Casino', note: 'Fermé pour l’instant… on verra plus tard !', x: 117, z: 30, width: 7, depth: 6, angle: -0.9 }
];

/**
 * Le chemin, du ponton de la ville de départ jusqu'à la place. Le premier point
 * est sur les planches du ponton (docks.ts n'est pas lu ici : decor.ts, qui
 * importe ce fichier, est lui-même lu par docks.ts ; un test vérifie le raccord).
 */
export const PATH: Vec2[] = [
	{ x: 35, z: 53.6 },
	{ x: 35, z: 49.5 },
	{ x: 50, z: 49 },
	{ x: 64, z: 49.5 },
	{ x: 77, z: 47 },
	{ x: 91, z: 42 },
	{ x: PLAZA.x, z: PLAZA.z + PLAZA.rz - 1 }
];
export const PATH_HALF_WIDTH = 1.5;

export const WALK = {
	/** Vitesse du pingouin à pied (unités par seconde). */
	speed: 4.5,
	/** Distance du point d'embarquement à laquelle on peut remonter à bord. */
	boardRange: 2.2,
	/** Distance à la porte d'une maison pour lire son panneau. */
	doorRange: 3.2
};

/** Où le pingouin pose le pied en descendant du bateau (tête du ponton), et où il remonte. */
export function boardingSpot(): Vec2 {
	const dock = DOCKS.riviere;
	// Sur la tête du ponton, côté terre de la coque.
	return { x: dock.start.x + dock.dir.x * (dock.length - 0.9), z: dock.start.z + dock.dir.z * (dock.length - 0.9) };
}

/** Rectangle d'une maison (pour les collisions), un peu plus grand que ses murs. */
export function houseBox(h: House, margin = 0.4): Box {
	// hull.ts : un Box est orienté par `angle` (axe x le long de halfLength).
	return { x: h.x, z: h.z, angle: h.angle, halfLength: h.width / 2 + margin, halfWidth: h.depth / 2 + margin };
}

/** Devant la porte d'une maison (sur la place). */
export function doorOf(h: House): Vec2 {
	const d = h.depth / 2 + 1;
	return { x: h.x + Math.sin(h.angle) * d, z: h.z + Math.cos(h.angle) * d };
}

function distanceToSegment(q: Vec2, a: Vec2, b: Vec2): number {
	const dx = b.x - a.x;
	const dz = b.z - a.z;
	const t = Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.z - a.z) * dz) / (dx * dx + dz * dz)));
	return Math.hypot(q.x - (a.x + t * dx), q.z - (a.z + t * dz));
}

export function distanceToPath(q: Vec2): number {
	let best = Infinity;
	for (let i = 1; i < PATH.length; i++) best = Math.min(best, distanceToSegment(q, PATH[i - 1], PATH[i]));
	return best;
}

export function inPlaza(q: Vec2, grow = 0): boolean {
	const dx = (q.x - PLAZA.x) / (PLAZA.rx + grow);
	const dz = (q.z - PLAZA.z) / (PLAZA.rz + grow);
	return dx * dx + dz * dz <= 1;
}

function inBox(q: Vec2, box: Box): boolean {
	const l = toLocal(box, q);
	return Math.abs(l.x) <= box.halfLength && Math.abs(l.z) <= box.halfWidth;
}

/** Sur les planches du ponton de la ville de départ. */
export function onDock(q: Vec2): boolean {
	return DOCKS.riviere.boxes.some((b) => inBox(q, { ...b, halfLength: b.halfLength - 0.25, halfWidth: b.halfWidth - 0.25 }));
}

export function blockedByBuilding(q: Vec2): boolean {
	if (Math.hypot(q.x - PLAZA.x, q.z - PLAZA.z) < TOTEM_RADIUS) return true;
	return HOUSES.some((h) => inBox(q, houseBox(h)));
}

/** Le pingouin peut-il se tenir ici ? */
export function walkable(q: Vec2): boolean {
	if (blockedByBuilding(q)) return false;
	return onDock(q) || distanceToPath(q) <= PATH_HALF_WIDTH || inPlaza(q);
}

/** Tout le village (place, maisons et un peu autour) : le décor naturel s'en écarte. */
export function inVillageArea(q: Vec2, margin = 0): boolean {
	if (inPlaza(q, 3 + margin)) return true;
	if (HOUSES.some((h) => inBox(q, houseBox(h, 2 + margin)))) return true;
	return distanceToPath(q) < PATH_HALF_WIDTH + 1.2 + margin;
}

export interface Walker {
	x: number;
	z: number;
	/** Direction du regard (rotation Y du pingouin, qui regarde vers +z à 0). */
	heading: number;
	moving: boolean;
}

/**
 * Un pas du pingouin à pied. Les touches donnent la direction (le haut de
 * l'écran est le nord, -z). S'il bute, il glisse le long de l'obstacle.
 */
export function stepWalker(walker: Walker, input: MoveInput, dt: number): Walker {
	let dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
	let dz = (input.down ? 1 : 0) - (input.up ? 1 : 0);
	const len = Math.hypot(dx, dz);
	if (len === 0) return walker.moving ? { ...walker, moving: false } : walker;
	dx /= len;
	dz /= len;
	const heading = Math.atan2(dx, dz);
	const step = WALK.speed * Math.min(dt, 0.1);
	const tries: Vec2[] = [
		{ x: walker.x + dx * step, z: walker.z + dz * step },
		{ x: walker.x + dx * step, z: walker.z },
		{ x: walker.x, z: walker.z + dz * step }
	];
	for (const q of tries) {
		if ((q.x !== walker.x || q.z !== walker.z) && walkable(q)) return { x: q.x, z: q.z, heading, moving: true };
	}
	return { ...walker, heading, moving: false };
}

/** La maison dont on est devant la porte. */
export function houseNear(q: Vec2): House | null {
	return HOUSES.find((h) => {
		const door = doorOf(h);
		return Math.hypot(door.x - q.x, door.z - q.z) < WALK.doorRange;
	}) ?? null;
}

export function nearBoat(q: Vec2): boolean {
	const spot = boardingSpot();
	return Math.hypot(spot.x - q.x, spot.z - q.z) < WALK.boardRange;
}

// --- Les castors ------------------------------------------------------------

export interface Beaver {
	/** Le tour qu'il fait sur la place, en boucle. */
	route: Vec2[];
	/** Pause à chaque étape (secondes) : il ronge, regarde autour de lui. */
	pause: number;
	speed: number;
	/** Il porte une bûche sur l'épaule. */
	log: boolean;
	/** Taille (les petits sont des enfants). */
	size: number;
	/** Décalage dans le temps, pour qu'ils ne marchent pas tous ensemble. */
	offset: number;
}

const around = (a: number, rx: number, rz: number): Vec2 => ({ x: PLAZA.x + Math.cos(a) * rx, z: PLAZA.z + Math.sin(a) * rz });

export const BEAVERS: Beaver[] = [
	// Un grand tour de la place.
	{ route: [0, 1, 2, 3, 4, 5].map((i) => around((i / 6) * Math.PI * 2, 10.5, 5.6)), pause: 1.2, speed: 1.6, log: false, size: 1, offset: 0 },
	{ route: [0, 1, 2, 3, 4, 5].map((i) => around(-(i / 6) * Math.PI * 2 + 1, 7.5, 4.2)), pause: 2, speed: 1.3, log: true, size: 1.05, offset: 7 },
	// Du chantier naval à la boutique, avec une bûche.
	{ route: [{ x: 90, z: 32 }, { x: 96, z: 25.5 }, { x: 106, z: 25.5 }, { x: 112, z: 32 }, { x: 101, z: 35.5 }], pause: 1.6, speed: 1.5, log: true, size: 1, offset: 3 },
	// Devant l'aquarium, il regarde les poissons.
	{ route: [{ x: 93, z: 25.5 }, { x: 96, z: 25 }, { x: 94.5, z: 27 }], pause: 3, speed: 1, log: false, size: 0.95, offset: 1.5 },
	// Deux petits qui jouent près du totem.
	{ route: [0, 1, 2, 3].map((i) => around((i / 4) * Math.PI * 2 + 0.4, 4, 3)), pause: 0.3, speed: 2.2, log: false, size: 0.65, offset: 0 },
	{ route: [0, 1, 2, 3].map((i) => around((i / 4) * Math.PI * 2 + 0.4 + Math.PI, 4, 3)), pause: 0.3, speed: 2.2, log: false, size: 0.6, offset: 0.4 },
	// Un castor qui accueille les visiteurs à l'entrée du village.
	{ route: [{ x: 97.5, z: 36 }, { x: 104.5, z: 36 }], pause: 2.5, speed: 1.1, log: false, size: 1.1, offset: 5 }
];

export interface BeaverPose {
	x: number;
	z: number;
	/** Rotation Y (le castor regarde vers +z à 0). */
	heading: number;
	walking: boolean;
	/** Phase de la marche (pour le dandinement). */
	stride: number;
}

/** Où est le castor à l'instant `time` (secondes) : fonction pure, testée. */
export function beaverPose(beaver: Beaver, time: number): BeaverPose {
	const legs = beaver.route.map((a, i) => {
		const b = beaver.route[(i + 1) % beaver.route.length];
		return { a, b, length: Math.hypot(b.x - a.x, b.z - a.z) };
	});
	const cycle = legs.reduce((s, l) => s + l.length / beaver.speed + beaver.pause, 0);
	let t = (((time + beaver.offset) % cycle) + cycle) % cycle;
	for (const leg of legs) {
		const walk = leg.length / beaver.speed;
		const heading = Math.atan2(leg.b.x - leg.a.x, leg.b.z - leg.a.z);
		if (t < walk) {
			const k = t / walk;
			return { x: leg.a.x + (leg.b.x - leg.a.x) * k, z: leg.a.z + (leg.b.z - leg.a.z) * k, heading, walking: true, stride: t * beaver.speed * 3 };
		}
		t -= walk;
		if (t < beaver.pause) return { x: leg.b.x, z: leg.b.z, heading, walking: false, stride: 0 };
		t -= beaver.pause;
	}
	const last = legs[legs.length - 1];
	return { x: last.b.x, z: last.b.z, heading: 0, walking: false, stride: 0 };
}
