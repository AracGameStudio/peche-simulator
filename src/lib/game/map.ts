import { WORLD_SCALE, type ZoneId } from './data';

/**
 * La carte du monde ouvert, tracée d'après le dessin d'origine
 * docs/carte-monde-v1.png (910 × 685 pixels). docs/carte-monde.png est
 * l'image de la carte actuelle, générée à partir de ce fichier. Les coordonnées sont écrites en pixels du dessin puis
 * converties en unités de jeu (× WORLD_SCALE). x va vers la droite (est),
 * z vers le bas du dessin (sud) : c'est la vue de dessus de la caméra.
 *
 * Chaque zone est faite de formes d'eau. Deux zones se chevauchent un peu à
 * leurs frontières : tant qu'on reste dans le chevauchement, on garde sa zone
 * (et son bateau), ce qui évite de changer de bateau sans arrêt sur une limite.
 * Le chemin suit l'ordre de progression : la rivière part de la ville de départ
 * (tout à l'ouest) et se jette dans le lac ; le lac, au nord, est la source du
 * fleuve, qui descend jusqu'à la mer.
 */

export interface Vec2 {
	x: number;
	z: number;
}

export type Shape =
	| { kind: 'polygon'; points: Vec2[] }
	| { kind: 'ellipse'; center: Vec2; rx: number; rz: number }
	| { kind: 'river'; points: Vec2[]; width: number }
	| { kind: 'circle'; center: Vec2; r: number };

export interface Region {
	zone: ZoneId;
	shape: Shape;
	/** Parties de la forme qui n'appartiennent pas à cette zone (le cœur d'une zone voisine). */
	except?: Shape[];
}

const S = WORLD_SCALE;
const p = (x: number, y: number): Vec2 => ({ x: x * S, z: y * S });
const pts = (list: [number, number][]) => list.map(([x, y]) => p(x, y));
const polygon = (list: [number, number][]): Shape => ({ kind: 'polygon', points: pts(list) });
const ellipse = (x: number, y: number, rx: number, ry: number): Shape => ({
	kind: 'ellipse',
	center: p(x, y),
	rx: rx * S,
	rz: ry * S
});
const circle = (x: number, y: number, r: number): Shape => ({ kind: 'circle', center: p(x, y), r: r * S });

export const WORLD_WIDTH = 910 * S;
export const WORLD_DEPTH = 685 * S;

/** Rétrécit un polygone vers son centre (pour en faire le « cœur »). */
function shrink(shape: Shape, factor: number): Shape {
	if (shape.kind !== 'polygon') return shape;
	const cx = shape.points.reduce((s, q) => s + q.x, 0) / shape.points.length;
	const cz = shape.points.reduce((s, q) => s + q.z, 0) / shape.points.length;
	return { kind: 'polygon', points: shape.points.map((q) => ({ x: cx + (q.x - cx) * factor, z: cz + (q.z - cz) * factor })) };
}

// --- Les formes, d'après le dessin -------------------------------------------

/** La rivière part de la ville de départ, à l'ouest, et se jette dans le lac. */
const RIVER: Shape = {
	kind: 'river',
	width: 16 * S,
	points: pts([
		[8, 121],
		[90, 114],
		[160, 118],
		[230, 110],
		[290, 96],
		[335, 78]
	])
};
/** Le lac, au nord : il reçoit la rivière et donne naissance au fleuve. */
const LAKE = ellipse(395, 60, 85, 48);
/** Le fleuve sort du lac (il le chevauche un peu) et descend jusqu'à la mer. */
const FLEUVE = polygon([
	[352, 95],
	[448, 95],
	[450, 120],
	[447, 240],
	[438, 258],
	[415, 272],
	[385, 272],
	[360, 258],
	[352, 240],
	[348, 120]
]);
const SEA = polygon([
	[-5, 236],
	[120, 233],
	[240, 240],
	[300, 236],
	[352, 238],
	[450, 242],
	[530, 246],
	[600, 250],
	[700, 258],
	[850, 262],
	[915, 266],
	[915, 455],
	[-5, 455]
]);
const MARSH = ellipse(720, 252, 130, 48);
/** Eau abritée par le récif (les pointillés du dessin), ouverte à l'ouest. */
const MARSH_LAGOON = polygon([
	[596, 262],
	[592, 292],
	[598, 315],
	[612, 338],
	[637, 355],
	[665, 368],
	[710, 373],
	[740, 370],
	[775, 358],
	[800, 340],
	[815, 318],
	[822, 298],
	[840, 275]
]);
const OCEAN = polygon([
	[-5, 440],
	[915, 440],
	[915, 662],
	[-5, 662]
]);
const TROPICS = ellipse(585, 522, 270, 62);
const POLE = polygon([
	[-5, 595],
	[915, 595],
	[915, 665],
	[-5, 665]
]);

/** Dans l'ordre de priorité : en entrant, la première zone accessible l'emporte. */
export const REGIONS: Region[] = [
	{ zone: 'riviere', shape: RIVER },
	{ zone: 'lac', shape: LAKE },
	{ zone: 'fleuve', shape: FLEUVE },
	{ zone: 'marecage', shape: MARSH },
	{ zone: 'marecage', shape: MARSH_LAGOON },
	{ zone: 'tropiques', shape: TROPICS },
	{ zone: 'pole', shape: POLE },
	{ zone: 'mer', shape: SEA, except: [ellipse(720, 252, 115, 36), shrink(MARSH_LAGOON, 0.8)] },
	{
		zone: 'ocean',
		shape: OCEAN,
		except: [
			ellipse(585, 522, 252, 52),
			polygon([
				[-5, 612],
				[915, 612],
				[915, 665],
				[-5, 665]
			])
		]
	}
];

/** Terres au milieu de l'eau : île des tropiques, rochers du récif, banquise, icebergs. */
export const ISLAND = ellipse(585, 522, 215, 33);
export const ICE = polygon([
	[-5, 650],
	[60, 640],
	[120, 648],
	[180, 636],
	[240, 645],
	[300, 636],
	[360, 646],
	[420, 636],
	[480, 646],
	[540, 636],
	[600, 646],
	[660, 634],
	[720, 644],
	[780, 632],
	[840, 642],
	[915, 630],
	[915, 690],
	[-5, 690]
]);
export const REEF: Shape[] = (
	[
		[612, 338],
		[637, 355],
		[665, 368],
		[690, 372],
		[715, 374],
		[740, 370],
		[765, 362],
		[788, 350],
		[805, 334],
		[817, 316],
		[824, 298]
	] as [number, number][]
).map(([x, y]) => circle(x, y, 13));
export const ICEBERGS: Shape[] = [
	circle(60, 604, 7),
	circle(140, 612, 9),
	circle(420, 610, 8),
	circle(520, 606, 11),
	circle(640, 603, 9),
	circle(770, 614, 8),
	circle(860, 606, 7)
];
export const OBSTACLES: Shape[] = [ISLAND, ICE, ...REEF, ...ICEBERGS];

/** La ville de départ, tout à l'ouest, au nord du début de la rivière. */
export const TOWN = { min: p(8, 18), max: p(150, 92) };

/** Grandes terres à l'est du fleuve, plantées d'une forêt et de montagnes. */
export const EAST_LANDS = { min: p(475, 10), max: p(905, 205) };

// --- Ports ------------------------------------------------------------------

export interface Port {
	zone: ZoneId;
	label: string;
	/** Le ponton, sur la rive (les carrés marron du dessin). */
	dock: Vec2;
	/** Où le bateau attend, dans l'eau de la zone. */
	berth: Vec2;
	/** Cap du bateau à quai (rotation Y : 0 = proue vers l'est). */
	heading: number;
}

const EAST = 0;
const NORTH = Math.PI / 2;
const WEST = Math.PI;
const SOUTH = -Math.PI / 2;

export const PORTS: Record<ZoneId, Port> = {
	riviere: { zone: 'riviere', label: 'Ville de départ', dock: p(70, 100), berth: p(70, 116), heading: EAST },
	lac: { zone: 'lac', label: 'Port du Lac', dock: p(340, 40), berth: p(365, 52), heading: EAST },
	fleuve: { zone: 'fleuve', label: 'Port du Fleuve', dock: p(340, 175), berth: p(398, 180), heading: SOUTH },
	mer: { zone: 'mer', label: 'Port de la Mer', dock: p(234, 240), berth: p(234, 272), heading: EAST },
	marecage: { zone: 'marecage', label: 'Port du Marécage', dock: p(812, 282), berth: p(740, 300), heading: WEST },
	ocean: { zone: 'ocean', label: "Ponton de l'Océan", dock: p(40, 466), berth: p(60, 478), heading: EAST },
	tropiques: { zone: 'tropiques', label: 'Port des Tropiques', dock: p(785, 518), berth: p(830, 522), heading: NORTH },
	pole: { zone: 'pole', label: 'Port du Pôle', dock: p(302, 645), berth: p(302, 618), heading: EAST }
};

// --- Géométrie --------------------------------------------------------------

function inPolygon(q: Vec2, points: Vec2[]): boolean {
	let inside = false;
	for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
		const a = points[i];
		const b = points[j];
		if (a.z > q.z !== b.z > q.z && q.x < ((b.x - a.x) * (q.z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
	}
	return inside;
}

function distanceToSegment(q: Vec2, a: Vec2, b: Vec2): number {
	const dx = b.x - a.x;
	const dz = b.z - a.z;
	const t = Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.z - a.z) * dz) / (dx * dx + dz * dz)));
	return Math.hypot(q.x - (a.x + t * dx), q.z - (a.z + t * dz));
}

export function contains(shape: Shape, q: Vec2): boolean {
	switch (shape.kind) {
		case 'polygon':
			return inPolygon(q, shape.points);
		case 'ellipse': {
			const u = (q.x - shape.center.x) / shape.rx;
			const v = (q.z - shape.center.z) / shape.rz;
			return u * u + v * v <= 1;
		}
		case 'circle':
			return Math.hypot(q.x - shape.center.x, q.z - shape.center.z) <= shape.r;
		case 'river': {
			for (let i = 1; i < shape.points.length; i++) {
				if (distanceToSegment(q, shape.points[i - 1], shape.points[i]) <= shape.width / 2) return true;
			}
			return false;
		}
	}
}

export function inBounds(q: Vec2): boolean {
	return q.x >= 0 && q.x <= WORLD_WIDTH && q.z >= 0 && q.z <= WORLD_DEPTH;
}

export function isObstacle(q: Vec2): boolean {
	return OBSTACLES.some((shape) => contains(shape, q));
}

/** Zones dont l'eau couvre ce point, dans l'ordre de priorité. Vide sur la terre. */
export function zonesAt(q: Vec2): ZoneId[] {
	if (!inBounds(q) || isObstacle(q)) return [];
	const zones: ZoneId[] = [];
	for (const region of REGIONS) {
		if (zones.includes(region.zone)) continue;
		if (!contains(region.shape, q)) continue;
		if (region.except?.some((shape) => contains(shape, q))) continue;
		zones.push(region.zone);
	}
	return zones;
}

export function isWater(q: Vec2): boolean {
	return zonesAt(q).length > 0;
}

/**
 * Zone où l'on se trouve après un déplacement : on garde la sienne tant
 * qu'on est dans son eau, sinon on prend la première zone où l'on a le droit d'entrer.
 */
export function pickZone(current: ZoneId, candidates: ZoneId[], canEnter: (zone: ZoneId) => boolean): ZoneId | null {
	if (candidates.includes(current)) return current;
	return candidates.find(canEnter) ?? null;
}

/** Port le plus proche du bateau, s'il est à portée. */
export function portNear(q: Vec2, radius: number): Port | null {
	let best: Port | null = null;
	let bestDistance = radius;
	for (const port of Object.values(PORTS)) {
		const d = Math.hypot(q.x - port.berth.x, q.z - port.berth.z);
		if (d <= bestDistance) {
			best = port;
			bestDistance = d;
		}
	}
	return best;
}
