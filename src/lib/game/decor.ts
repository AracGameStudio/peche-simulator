import { WORLD_SCALE } from './data';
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
	| 'penguin';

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

/** Distance (approchée) jusqu'à l'eau la plus proche, ou Infinity au-delà de `max`. */
function waterWithin(q: Vec2, max: number): number {
	for (let r = 1.5; r <= max; r += 2.5) {
		for (let k = 0; k < 8; k++) {
			const a = (k / 8) * Math.PI * 2;
			if (isWater({ x: q.x + Math.cos(a) * r, z: q.z + Math.sin(a) * r })) return r;
		}
	}
	return Infinity;
}

export function buildDecor(): Decor[] {
	const rand = seeded(20261201);
	const list: Decor[] = [];
	const add = (kind: DecorKind, q: Vec2, s = 1, v = 0) => list.push({ kind, x: q.x, z: q.z, s, rot: rand() * Math.PI * 2, v });

	// Arbres le long des rives (pas partout : seulement près de l'eau, là où l'on navigue).
	const STEP = 5;
	for (let x = STEP / 2; x < WORLD_WIDTH; x += STEP) {
		for (let z = STEP / 2; z < WORLD_DEPTH; z += STEP) {
			const q = { x: x + (rand() - 0.5) * STEP, z: z + (rand() - 0.5) * STEP };
			if (!inBounds(q) || isWater(q) || inTown(q) || nearPort(q, 4)) continue;
			if (contains(ICE, q)) {
				if (rand() < 0.15 && waterWithin(q, 10) < Infinity) add('snow', q, 0.8 + rand() * 0.8);
				continue;
			}
			if (contains(ISLAND, q)) {
				if (rand() < 0.35) add('palm', q, 0.9 + rand() * 0.5);
				continue;
			}
			if (REEF.some((r) => contains(r, q)) || ICEBERGS.some((r) => contains(r, q))) continue;
			const distance = waterWithin(q, 14);
			if (distance === Infinity || distance < 2) continue;
			if (nearMarsh(q)) {
				if (rand() < 0.35) add(rand() < 0.5 ? 'deadtree' : 'reed', q, 0.8 + rand() * 0.6);
				continue;
			}
			if (rand() < 0.5) add(rand() < 0.25 ? 'pine' : 'tree', q, 0.8 + rand() * 0.7, Math.floor(rand() * 3));
		}
	}

	// Roseaux sur les deux rives de la rivière et autour du lac.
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
					if (!isWater(q) && !inTown(q)) add('reed', q, 0.6 + rand() * 0.6);
				}
			}
		}
	}

	// Nénuphars sur l'eau calme du marécage.
	for (let i = 0; i < 400 && list.filter((d) => d.kind === 'lily').length < 70; i++) {
		const q = { x: MARSH_SHORE.center.x + (rand() - 0.5) * 2 * 130 * WORLD_SCALE, z: MARSH_SHORE.center.z + (rand() - 0.3) * 2 * 60 * WORLD_SCALE };
		if (zonesAt(q).includes('marecage') && !nearPort(q, 10)) add('lily', q, 0.6 + rand() * 0.8, rand() < 0.3 ? 1 : 0);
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

	// Rochers du récif, icebergs, bouées en mer, phare au port de la mer.
	for (const rock of REEF) if (rock.kind === 'circle') add('rock', rock.center, rock.r);
	for (const berg of ICEBERGS) if (berg.kind === 'circle') add('iceberg', berg.center, berg.r);
	for (const [x, y] of [
		[300, 300],
		[520, 330],
		[150, 400],
		[860, 420]
	] as [number, number][])
		add('buoy', px(x, y), 1, list.length % 2);
	add('lighthouse', px(208, 222));

	// Montagnes : entre la ville et le lac, au sud-ouest, et sur les terres de l'est.
	const MOUNTAINS: [number, number, number][] = [
		[235, 28, 20],
		[28, 190, 20],
		[560, 40, 20],
		[650, 95, 24],
		[780, 45, 18],
		[870, 140, 20]
	];
	for (const [x, y, r] of MOUNTAINS) add('mountain', px(x, y), r * WORLD_SCALE);

	// Forêt clairsemée sur les terres de l'est (loin de l'eau, elles resteraient vides sinon).
	const nearMountain = (q: Vec2) => MOUNTAINS.some(([x, y, r]) => Math.hypot(q.x - x * WORLD_SCALE, q.z - y * WORLD_SCALE) < r * WORLD_SCALE + 3);
	for (let x = EAST_LANDS.min.x; x < EAST_LANDS.max.x; x += 7) {
		for (let z = EAST_LANDS.min.z; z < EAST_LANDS.max.z; z += 7) {
			const q = { x: x + (rand() - 0.5) * 6, z: z + (rand() - 0.5) * 6 };
			if (rand() > 0.3 || isWater(q) || nearMarsh(q) || nearMountain(q) || waterWithin(q, 14) < Infinity) continue;
			add(rand() < 0.45 ? 'pine' : 'tree', q, 0.8 + rand() * 0.7, Math.floor(rand() * 3));
		}
	}

	return list;
}

/** Taille des carrés de décor : on n'affiche que ceux proches du bateau. */
export const DECOR_CHUNK = 40;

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
export function chunksAround(x: number, z: number, radius = 2): string[] {
	const cx = Math.floor(x / DECOR_CHUNK);
	const cz = Math.floor(z / DECOR_CHUNK);
	const keys: string[] = [];
	for (let i = -radius; i <= radius; i++) for (let j = -radius; j <= radius; j++) keys.push(`${cx + i},${cz + j}`);
	return keys;
}
