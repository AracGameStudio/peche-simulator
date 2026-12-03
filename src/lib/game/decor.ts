import { inVillageArea, PLAZA } from './village';

const PLAZA_Z = PLAZA.z;
import { WORLD_SCALE, ZONE_IDS, type ZoneId } from './data';
import { MAPS } from './world';
import {
	ICE,
	ICEBERGS,
	EAST_LANDS,
	ISLAND,
	PORTS,
	REEF,
	REGIONS,
	TOWN,
	WORLD_DEPTH,
	WORLD_WIDTH,
	contains,
	inBounds,
	isWater,
	zonesAt,
	type Vec2
} from './map';

/**
 * Décor du monde, placé une fois pour toutes avec un générateur
 * pseudo-aléatoire fixe : le monde est le même à chaque partie.
 */

export type DecorKind =
	| 'tree'
	| 'pine'
	| 'palm'
	| 'reed'
	| 'house'
	| 'rock'
	| 'iceberg'
	| 'snow'
	| 'buoy'
	| 'lighthouse'
	| 'mountain'
	| 'deadtree'
	| 'lily'
	| 'hut'
	| 'penguin'
	// Végétation des rives
	| 'oak'
	| 'boxwood'
	| 'bush'
	| 'poplar'
	| 'birch'
	| 'willow'
	| 'coconut'
	| 'banana'
	| 'fern'
	| 'flower'
	| 'cypress'
	| 'stump'
	| 'dunegrass'
	| 'iceblock';

export interface Decor {
	kind: DecorKind;
	x: number;
	z: number;
	/** Échelle (ou rayon pour les rochers, icebergs et montagnes). */
	s: number;
	/** Rotation Y. */
	rot: number;
	/** Variante de couleur (index dans une palette). */
	v: number;
}

/** Hauteur du terrain au-dessus de l'eau (le sol où se posent le décor et les animaux). */
export const LAND_Y = 0.45;

function seeded(seed: number) {
	return () => {
		seed = (seed * 16807) % 2147483647;
		return (seed - 1) / 2147483646;
	};
}

const px = (x: number, y: number): Vec2 => ({ x: x * WORLD_SCALE, z: y * WORLD_SCALE });
const inTown = (q: Vec2) => q.x >= TOWN.min.x && q.x <= TOWN.max.x && q.z >= TOWN.min.z && q.z <= TOWN.max.z;
/** Les abords du marécage : arbres morts plutôt que feuillus. */
const MARSH_SHORE = { center: px(720, 252), rx: 190 * WORLD_SCALE, rz: 95 * WORLD_SCALE };
const nearMarsh = (q: Vec2) =>
	((q.x - MARSH_SHORE.center.x) / MARSH_SHORE.rx) ** 2 + ((q.z - MARSH_SHORE.center.z) / MARSH_SHORE.rz) ** 2 <= 1;
const nearPort = (q: Vec2, r: number) => Object.values(PORTS).some((p) => Math.hypot(q.x - p.dock.x, q.z - p.dock.z) < r);

/** Hauteur d'un élément de décor à l'échelle 1 (unités de jeu), pour la règle de la caméra. */
export const DECOR_HEIGHT: Partial<Record<DecorKind, number>> = {
	tree: 2.5,
	pine: 2.5,
	palm: 2.3,
	oak: 2.9,
	poplar: 4.6,
	birch: 3.2,
	willow: 2.7,
	coconut: 3,
	banana: 2.1,
	cypress: 3.6,
	deadtree: 1.9,
	reed: 0.9,
	bush: 0.8,
	boxwood: 0.9,
	flower: 0.35,
	fern: 0.6,
	stump: 0.45,
	dunegrass: 0.6,
	iceblock: 0.8,
	snow: 0.5
};

/** Les plantes (ce que règle VEGETATION et que contrôle la règle de la caméra). */
export const VEGETATION_KINDS = Object.keys(DECOR_HEIGHT) as DecorKind[];

type Weighted = [DecorKind, number][];

interface ShorePalette {
	/** Grands arbres : seulement là où ils ne cachent pas le bateau (pas sur la berge côté caméra). */
	tall: Weighted;
	/** Plantes basses : partout, et seules sur la berge côté caméra. */
	low: Weighted;
	/** Au bord de l'eau (moins de VEGETATION.edge unités) : roseaux, herbes, glace... */
	edge: Weighted;
	/** Chances par case de la grille : grand arbre, plante basse, plante du bord. */
	tallChance: number;
	lowChance: number;
	edgeChance: number;
}

/**
 * Réglages de la végétation des rives : densités et essences par zone.
 * La grille fait une case tous les `step` unités ; chaque case reçoit au plus une plante.
 */
export const VEGETATION = {
	step: 2.1,
	/** On ne plante qu'à moins de `shore` unités de l'eau (les terres lointaines restent dégagées). */
	shore: 14,
	/** Bande du bord de l'eau, pour les roseaux, les herbes, les cocotiers, les blocs de glace. */
	edge: 4,
	/** Distance minimale à l'eau : rien ne déborde sur l'eau. */
	minWater: 1,
	/**
	 * La densité baisse en s'éloignant de l'eau : [distance, facteur], entre deux
	 * points on interpole. Les plantes se serrent au bord, la terre derrière reste aérée.
	 */
	falloff: [
		[5, 1],
		[8, 0.22],
		[14, 0.04]
	] as [number, number][],
	/** Hauteur maximale sur une berge côté caméra (la berge sud, entre la caméra et le bateau). */
	lowMax: 1.2,
	/** Marge ajoutée au recul de la caméra de la zone pour définir cette berge. */
	cameraMargin: 3,
	/** Dégagement autour des ports (pontons et accès) et des constructions. */
	portClearance: 5,
	buildingClearance: 2.6,
	palettes: {
		riviere: {
			tall: [['oak', 6], ['tree', 1]],
			low: [['boxwood', 4], ['bush', 4], ['flower', 1]],
			edge: [['reed', 3], ['bush', 1]],
			tallChance: 0.5,
			lowChance: 0.45,
			edgeChance: 0.85
		},
		lac: {
			tall: [['poplar', 4], ['birch', 4], ['tree', 1]],
			low: [['bush', 5], ['flower', 1]],
			edge: [['reed', 5], ['bush', 1]],
			tallChance: 0.5,
			lowChance: 0.45,
			edgeChance: 0.85
		},
		fleuve: {
			tall: [['willow', 4], ['tree', 3], ['poplar', 1]],
			low: [['bush', 5], ['flower', 1]],
			edge: [['reed', 3], ['bush', 1]],
			tallChance: 0.5,
			lowChance: 0.45,
			edgeChance: 0.8
		},
		mer: {
			tall: [['coconut', 5], ['pine', 1]],
			low: [['bush', 2], ['dunegrass', 3]],
			edge: [['coconut', 2], ['dunegrass', 3]],
			tallChance: 0.45,
			lowChance: 0.45,
			edgeChance: 0.75
		},
		marecage: {
			tall: [['cypress', 4], ['deadtree', 3]],
			low: [['reed', 4], ['stump', 2], ['bush', 2]],
			edge: [['reed', 4], ['bush', 2], ['cypress', 2], ['stump', 1], ['deadtree', 1]],
			tallChance: 0.45,
			lowChance: 0.5,
			edgeChance: 0.9
		},
		ocean: {
			tall: [['pine', 3], ['coconut', 1]],
			low: [['dunegrass', 4], ['bush', 2]],
			edge: [['dunegrass', 1]],
			tallChance: 0.4,
			lowChance: 0.45,
			edgeChance: 0.7
		},
		tropiques: {
			tall: [['palm', 3], ['coconut', 3], ['banana', 3]],
			low: [['fern', 4], ['flower', 3], ['bush', 2]],
			edge: [['coconut', 2], ['fern', 2], ['flower', 1]],
			tallChance: 0.45,
			lowChance: 0.55,
			edgeChance: 0.8
		},
		pole: {
			tall: [],
			low: [['iceblock', 3], ['snow', 2]],
			edge: [['iceblock', 1]],
			tallChance: 0,
			lowChance: 0.8,
			edgeChance: 0.85
		}
	} satisfies Record<ZoneId, ShorePalette>,
	/** Prairies loin de l'eau (à l'ouest du fleuve ; l'est a sa forêt) : quelques arbres et buissons épars. */
	meadow: { chance: 0.045, kinds: [['tree', 3], ['oak', 2], ['bush', 3], ['flower', 2]] as Weighted },
	/** Ville de départ : massifs de fleurs et buissons entre les maisons. */
	town: { chance: 0.35, kinds: [['bush', 2], ['flower', 3], ['boxwood', 1]] as Weighted }
};

/**
 * Le point est-il sur une berge côté caméra ? La caméra est au sud du bateau
 * (elle recule de `camera.back` vers le sud) et regarde vers le nord : une terre
 * qui a de l'eau juste au nord se retrouve entre la caméra et le bateau.
 */
export function cameraSide(q: Vec2): boolean {
	for (let t = 0.5; t <= 16; t += 0.75) {
		for (const dx of [0, -1.5, 1.5]) {
			const w = nearestWater({ x: q.x + dx, z: q.z - t }, 0.5);
			if (w) return t <= MAPS[w.zone].camera.back + VEGETATION.cameraMargin;
		}
	}
	return false;
}

/** Hauteur maximale d'un élément de décor à cet endroit. */
export function maxHeightAt(q: Vec2): number {
	return cameraSide(q) ? VEGETATION.lowMax : Infinity;
}

/** Hauteur réelle d'un élément de décor (0 pour ce qui n'est pas une plante). */
export function decorHeight(d: Pick<Decor, 'kind' | 's'>): number {
	return (DECOR_HEIGHT[d.kind] ?? 0) * d.s;
}

/**
 * Carte des distances à l'eau, calculée une fois (une case par unité de jeu) :
 * pour chaque case, la distance à l'eau la plus proche et la zone de cette eau.
 * Bien plus rapide que de sonder la carte autour de chaque plante.
 */
const FIELD_CELL = 1;
let field: { w: number; h: number; dist: Float32Array; zone: Int8Array } | null = null;

function waterField() {
	if (field) return field;
	const w = Math.ceil(WORLD_WIDTH / FIELD_CELL) + 1;
	const h = Math.ceil(WORLD_DEPTH / FIELD_CELL) + 1;
	const dist = new Float32Array(w * h).fill(Infinity);
	const zone = new Int8Array(w * h).fill(-1);
	for (let j = 0; j < h; j++) {
		for (let i = 0; i < w; i++) {
			const z = zonesAt({ x: i * FIELD_CELL, z: j * FIELD_CELL })[0];
			if (z) {
				dist[j * w + i] = 0;
				zone[j * w + i] = ZONE_IDS.indexOf(z);
			}
		}
	}
	// Transformée de distance en deux passes (voisins à 1 et √2), qui propage aussi la zone.
	const D = Math.SQRT2 * FIELD_CELL;
	const relax = (k: number, n: number, cost: number) => {
		if (dist[n] + cost < dist[k]) {
			dist[k] = dist[n] + cost;
			zone[k] = zone[n];
		}
	};
	for (let j = 0; j < h; j++) {
		for (let i = 0; i < w; i++) {
			const k = j * w + i;
			if (i > 0) relax(k, k - 1, FIELD_CELL);
			if (j > 0) {
				relax(k, k - w, FIELD_CELL);
				if (i > 0) relax(k, k - w - 1, D);
				if (i < w - 1) relax(k, k - w + 1, D);
			}
		}
	}
	for (let j = h - 1; j >= 0; j--) {
		for (let i = w - 1; i >= 0; i--) {
			const k = j * w + i;
			if (i < w - 1) relax(k, k + 1, FIELD_CELL);
			if (j < h - 1) {
				relax(k, k + w, FIELD_CELL);
				if (i < w - 1) relax(k, k + w + 1, D);
				if (i > 0) relax(k, k + w - 1, D);
			}
		}
	}
	field = { w, h, dist, zone };
	return field;
}

/** L'eau la plus proche (distance approchée à une unité près, et zone), ou null au-delà de `max`. */
export function nearestWater(q: Vec2, max: number): { distance: number; zone: ZoneId } | null {
	const f = waterField();
	const i = Math.round(q.x / FIELD_CELL);
	const j = Math.round(q.z / FIELD_CELL);
	if (i < 0 || j < 0 || i >= f.w || j >= f.h) return null;
	const k = j * f.w + i;
	if (f.zone[k] < 0 || f.dist[k] > max) return null;
	return { distance: f.dist[k], zone: ZONE_IDS[f.zone[k]] };
}

/** Palette d'une rive : la terre décide parfois (île, banquise, marécage), sinon l'eau la plus proche. */
export function shorePalette(q: Vec2, waterZone: ZoneId): ZoneId {
	if (contains(ISLAND, q)) return 'tropiques';
	if (contains(ICE, q)) return 'pole';
	if (nearMarsh(q)) return 'marecage';
	return waterZone;
}

/** Facteur de densité selon la distance à l'eau (VEGETATION.falloff). */
export function densityAt(distance: number): number {
	const points = VEGETATION.falloff;
	if (distance <= points[0][0]) return points[0][1];
	for (let i = 1; i < points.length; i++) {
		const [d1, f1] = points[i];
		if (distance <= d1) {
			const [d0, f0] = points[i - 1];
			return f0 + ((f1 - f0) * (distance - d0)) / (d1 - d0);
		}
	}
	return points[points.length - 1][1];
}

function pick(list: Weighted, rand: () => number): DecorKind | null {
	const total = list.reduce((sum, [, w]) => sum + w, 0);
	if (total === 0) return null;
	let r = rand() * total;
	for (const [kind, w] of list) {
		r -= w;
		if (r < 0) return kind;
	}
	return list[list.length - 1][0];
}

/** Taille d'une plante : variée, et bornée par la hauteur permise à cet endroit. */
function plantScale(kind: DecorKind, rand: () => number, maxHeight: number): number {
	const tall = (DECOR_HEIGHT[kind] ?? 0) > VEGETATION.lowMax;
	const s = tall ? 0.8 + rand() * 0.6 : 0.7 + rand() * 0.6;
	const h = DECOR_HEIGHT[kind] ?? 0;
	return h > 0 ? Math.min(s, maxHeight / h) : s;
}

export function buildDecor(): Decor[] {
	const rand = seeded(20261201);
	const list: Decor[] = [];
	const add = (kind: DecorKind, q: Vec2, s = 1, v = 0) => list.push({ kind, x: q.x, z: q.z, s, rot: rand() * Math.PI * 2, v });

	// --- Constructions d'abord : la végétation les contourne. ---

	// La ville de départ : deux rangées de maisons.
	for (let i = 0; i < 12; i++) {
		const col = i % 6;
		const row = Math.floor(i / 6);
		const q = {
			x: TOWN.min.x + 8 + col * ((TOWN.max.x - TOWN.min.x - 16) / 5) + (rand() - 0.5) * 3,
			z: TOWN.min.z + 10 + row * 16 + (rand() - 0.5) * 3
		};
		add('house', q, 1 + rand() * 0.6, i % 4);
	}

	// Paillotes sur l'île des tropiques, près du port.
	for (const [x, y] of [
		[745, 505],
		[725, 530],
		[700, 512]
	] as [number, number][])
		add('hut', px(x, y), 1 + rand() * 0.3);

	// Une colonie de manchots sur la banquise, près du port du pôle.
	for (let i = 0; i < 9; i++) add('penguin', px(250 + (i % 5) * 10 + rand() * 4, 655 + Math.floor(i / 5) * 8 + rand() * 3), 0.9 + rand() * 0.3);

	// Phare au port de la mer, montagnes entre la ville et le lac, au sud-ouest et à l'est.
	add('lighthouse', px(208, 222));
	const MOUNTAINS: [number, number, number][] = [
		// Poussée à l'est pour laisser la place à la ville des castors.
		[292, 18, 20],
		[28, 190, 20],
		[560, 40, 20],
		[650, 95, 24],
		[780, 45, 18],
		[870, 140, 20]
	];
	for (const [x, y, r] of MOUNTAINS) add('mountain', px(x, y), r * WORLD_SCALE);
	const nearMountain = (q: Vec2) => MOUNTAINS.some(([x, y, r]) => Math.hypot(q.x - x * WORLD_SCALE, q.z - y * WORLD_SCALE) < r * WORLD_SCALE + 3);

	const buildings = list.filter((d) => d.kind === 'house' || d.kind === 'hut' || d.kind === 'lighthouse' || d.kind === 'penguin');
	const nearBuilding = (q: Vec2, extra = 0) =>
		buildings.some((b) => Math.hypot(q.x - b.x, q.z - b.z) < VEGETATION.buildingClearance * (b.kind === 'penguin' ? 0.6 : b.s) + extra);
	/** Ports : le ponton, son accès côté terre et l'eau jusqu'au bateau. */
	const nearDock = (q: Vec2) =>
		Object.values(PORTS).some((p) => {
			if (Math.hypot(q.x - p.dock.x, q.z - p.dock.z) < VEGETATION.portClearance) return true;
			const dx = p.berth.x - p.dock.x;
			const dz = p.berth.z - p.dock.z;
			const t = Math.max(0, Math.min(1, ((q.x - p.dock.x) * dx + (q.z - p.dock.z) * dz) / (dx * dx + dz * dz)));
			return Math.hypot(q.x - (p.dock.x + t * dx), q.z - (p.dock.z + t * dz)) < 2.5;
		});

	// --- Végétation des rives ---
	const step = VEGETATION.step;
	for (let x = step / 2; x < WORLD_WIDTH; x += step) {
		for (let z = step / 2; z < WORLD_DEPTH; z += step) {
			const q = { x: x + (rand() - 0.5) * step * 0.9, z: z + (rand() - 0.5) * step * 0.9 };
			const roll = rand();
			const variant = rand();
			if (!inBounds(q) || isWater(q) || nearDock(q) || nearMountain(q)) continue;
			// La ville des castors et son chemin ont leur propre décor (Village.svelte).
			if (inVillageArea(q)) continue;
			if (REEF.some((r) => contains(r, q)) || ICEBERGS.some((r) => contains(r, q))) continue;

			if (inTown(q)) {
				// Massifs entre les maisons, sans toucher les maisons.
				if (roll < VEGETATION.town.chance && !nearBuilding(q, 0.8)) {
					const kind = pick(VEGETATION.town.kinds, rand)!;
					add(kind, q, plantScale(kind, rand, VEGETATION.lowMax), Math.floor(variant * 4));
				}
				continue;
			}
			if (nearBuilding(q)) continue;

			const water = nearestWater(q, VEGETATION.shore);
			if (!water) {
				// Loin de l'eau : prairie clairsemée (la forêt de l'est est placée plus bas).
				const east = q.x >= EAST_LANDS.min.x && q.z <= EAST_LANDS.max.z;
				if (!east && roll < VEGETATION.meadow.chance && !contains(ICE, q) && !contains(ISLAND, q)) {
					// Autour de la ville des castors, rien de haut qui cache la place à la caméra.
					const limit = inVillageArea(q, 9) ? VEGETATION.lowMax : maxHeightAt(q);
					let kind = pick(VEGETATION.meadow.kinds, rand)!;
					if ((DECOR_HEIGHT[kind] ?? 0) > limit) kind = 'bush';
					add(kind, q, plantScale(kind, rand, limit), Math.floor(variant * 4));
				}
				continue;
			}
			if (water.distance < VEGETATION.minWater) continue;
			const palette: ShorePalette = VEGETATION.palettes[shorePalette(q, water.zone)];
			const limit = inVillageArea(q, 9) && q.z > PLAZA_Z ? VEGETATION.lowMax : maxHeightAt(q);
			const lowOnly = limit < Infinity;

			let kind: DecorKind | null = null;
			if (water.distance < VEGETATION.edge && roll < palette.edgeChance) {
				kind = pick(palette.edge, rand);
				// Un cocotier du bord de l'eau, côté caméra, devient une herbe basse.
				if (kind && lowOnly && (DECOR_HEIGHT[kind] ?? 0) > limit) kind = pick(palette.low, rand);
			} else {
				const density = densityAt(water.distance);
				if (!lowOnly && roll < palette.tallChance * density) kind = pick(palette.tall, rand);
				else if (roll < (palette.tallChance + palette.lowChance) * density) kind = pick(palette.low, rand);
			}
			if (kind) add(kind, q, plantScale(kind, rand, limit), Math.floor(variant * 4));
		}
	}

	// Roseaux serrés sur les deux rives de la rivière.
	const river = REGIONS.find((r) => r.zone === 'riviere')!.shape;
	if (river.kind === 'river') {
		for (let i = 1; i < river.points.length; i++) {
			const a = river.points[i - 1];
			const b = river.points[i];
			const length = Math.hypot(b.x - a.x, b.z - a.z);
			const nx = -(b.z - a.z) / length;
			const nz = (b.x - a.x) / length;
			for (let t = 0; t < length; t += 2.2) {
				for (const side of [-1, 1]) {
					if (rand() < 0.45) continue;
					const offset = river.width / 2 + 0.4 + rand() * 0.6;
					const q = { x: a.x + ((b.x - a.x) * t) / length + nx * offset * side, z: a.z + ((b.z - a.z) * t) / length + nz * offset * side };
					if (!isWater(q) && !inTown(q) && !nearDock(q)) add('reed', q, 0.6 + rand() * 0.6);
				}
			}
		}
	}

	// Nénuphars sur l'eau calme du marécage.
	for (let i = 0; i < 400 && list.filter((d) => d.kind === 'lily').length < 70; i++) {
		const q = { x: MARSH_SHORE.center.x + (rand() - 0.5) * 2 * 130 * WORLD_SCALE, z: MARSH_SHORE.center.z + (rand() - 0.3) * 2 * 60 * WORLD_SCALE };
		if (zonesAt(q).includes('marecage') && !nearPort(q, 10)) add('lily', q, 0.6 + rand() * 0.8, rand() < 0.3 ? 1 : 0);
	}

	// Rochers du récif, icebergs, bouées en mer.
	for (const rock of REEF) if (rock.kind === 'circle') add('rock', rock.center, rock.r);
	for (const berg of ICEBERGS) if (berg.kind === 'circle') add('iceberg', berg.center, berg.r);
	for (const [x, y] of [
		[300, 300],
		[520, 330],
		[150, 400],
		[860, 420]
	] as [number, number][])
		add('buoy', px(x, y), 1, list.length % 2);

	// Un bois derrière la ville des castors (au nord des maisons, il ne cache pas la place).
	for (let x = 78; x < 134; x += 3.2) {
		for (let z = 1.5; z < 16; z += 3.2) {
			const q = { x: x + (rand() - 0.5) * 2.4, z: z + (rand() - 0.5) * 2.4 };
			if (rand() > 0.55 || inVillageArea(q, 1.5) || nearMountain(q) || isWater(q)) continue;
			const kind: DecorKind = rand() < 0.35 ? 'pine' : rand() < 0.5 ? 'oak' : 'tree';
			add(kind, q, 0.8 + rand() * 0.5, Math.floor(rand() * 3));
		}
	}

	// Forêt clairsemée sur les terres de l'est (loin de l'eau, elles resteraient vides sinon).
	for (let x = EAST_LANDS.min.x; x < EAST_LANDS.max.x; x += 7) {
		for (let z = EAST_LANDS.min.z; z < EAST_LANDS.max.z; z += 7) {
			const q = { x: x + (rand() - 0.5) * 6, z: z + (rand() - 0.5) * 6 };
			if (rand() > 0.3 || isWater(q) || nearMarsh(q) || nearMountain(q) || nearestWater(q, VEGETATION.shore) || cameraSide(q)) continue;
			add(rand() < 0.45 ? 'pine' : 'tree', q, 0.8 + rand() * 0.7, Math.floor(rand() * 3));
		}
	}

	return list;
}

let cached: Decor[] | null = null;
/** Le décor du monde, calculé une seule fois et partagé (terrain, animaux...). Ne pas le modifier. */
export function getDecor(): Decor[] {
	cached ??= buildDecor();
	return cached;
}

/** Taille des carrés de décor : on n'affiche que ceux proches du bateau. */
export const DECOR_CHUNK = 20;

export function chunkKey(x: number, z: number): string {
	return `${Math.floor(x / DECOR_CHUNK)},${Math.floor(z / DECOR_CHUNK)}`;
}

/** Range le décor par carré (les montagnes, visibles de loin, à part). */
export function chunkDecor(decor: Decor[]): { chunks: Map<string, Decor[]>; always: Decor[] } {
	const chunks = new Map<string, Decor[]>();
	const always: Decor[] = [];
	for (const d of decor) {
		if (d.kind === 'mountain' || d.kind === 'lighthouse') {
			always.push(d);
			continue;
		}
		const key = chunkKey(d.x, d.z);
		if (!chunks.has(key)) chunks.set(key, []);
		chunks.get(key)!.push(d);
	}
	return { chunks, always };
}

/** Carrés autour d'un point (le carré du bateau et ses voisins). */
export function chunksAround(x: number, z: number, radius = 3): string[] {
	const cx = Math.floor(x / DECOR_CHUNK);
	const cz = Math.floor(z / DECOR_CHUNK);
	const keys: string[] = [];
	for (let i = -radius; i <= radius; i++) for (let j = -radius; j <= radius; j++) keys.push(`${cx + i},${cz + j}`);
	return keys;
}
