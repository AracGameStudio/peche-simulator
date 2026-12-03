import type { ZoneId } from './data';
import { ICE, ICEBERGS, contains, isObstacle, isWater, zonesAt, type Vec2 } from './map';
import { LAND_Y, getDecor, nearestWater, shorePalette, type Decor } from './decor';

/**
 * Les animaux qui vivent dans le monde : crabes sur les plages, écureuils au
 * pied des arbres, martins-pêcheurs qui plongent, baleines et dauphins au large,
 * ours polaires sur la glace, lézards rouges au marais.
 *
 * Tout est déterministe : chaque animal a une maison et un trajet fixés une
 * fois pour toutes, et sa pose à l'instant `t` est une fonction pure
 * (animalPose). La scène n'a qu'à l'appliquer, et seulement près du bateau.
 */

export type AnimalKind = 'crab' | 'squirrel' | 'kingfisher' | 'whale' | 'dolphin' | 'polarbear' | 'lizard';

export interface Animal {
	kind: AnimalKind;
	/** Zone (eau voisine) de l'animal. */
	zone: ZoneId;
	/** Points de passage (le premier est la « maison »). */
	path: Vec2[];
	/** Centre et rayon pour ceux qui tournent en rond (baleines, dauphins, ours sur un iceberg). */
	center?: Vec2;
	radius?: number;
	/** Sens de rotation (1 ou -1) et décalage de rythme, pour que deux voisins ne soient jamais synchrones. */
	turn: number;
	phase: number;
	/** Hauteur du sol (terre, sommet d'iceberg) ou de l'eau. */
	ground: number;
	/** Taille (1 = taille normale de l'espèce). */
	size: number;
}

export interface AnimalPose {
	x: number;
	y: number;
	z: number;
	/** Cap (rotation Y : 0 = vers +x). */
	heading: number;
	/** Inclinaison avant/arrière (plongeon, saut, montée au tronc). */
	pitch: number;
	/** 0 = immobile, 1 = en marche/en vol : sert aux pattes et aux ailes. */
	gait: number;
	/** Secondes depuis le dernier contact avec l'eau (plongeon, saut) ; Infinity s'il n'y en a pas. */
	splash: number;
	/** Baleine : jet d'eau (0 à 1) et queue hors de l'eau (0 à 1). */
	spout: number;
	tail: number;
	/** Hors de l'eau (pour les animaux marins) : on ne dessine pas ce qui est sous l'eau. */
	visible: boolean;
}

/** Nombre d'animaux de chaque espèce (réglages). */
export const WILDLIFE = {
	crab: 46,
	squirrel: 34,
	kingfisher: 22,
	whale: 4,
	dolphinPods: 7,
	dolphinsPerPod: 3,
	polarbear: 8,
	lizard: 30,
	/** Distance au bateau au-delà de laquelle on n'anime ni ne dessine un animal (les petites bêtes ne se voient pas de loin). */
	viewDistance: { crab: 35, lizard: 35, squirrel: 35, kingfisher: 40, whale: 80, dolphin: 60, polarbear: 60 } satisfies Record<AnimalKind, number>
};

function seeded(seed: number) {
	return () => {
		seed = (seed * 16807) % 2147483647;
		return (seed - 1) / 2147483646;
	};
}

const TAU = Math.PI * 2;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => x * x * (3 - 2 * x);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const at = (a: Vec2, b: Vec2, k: number): Vec2 => ({ x: lerp(a.x, b.x, k), z: lerp(a.z, b.z, k) });
const headingOf = (a: Vec2, b: Vec2) => Math.atan2(-(b.z - a.z), b.x - a.x);

/** Le point est-il de la terre « ordinaire » (pas l'eau, pas un rocher, pas un iceberg) ? */
const isLand = (q: Vec2) => !isWater(q) && !ICEBERGS.some((s) => contains(s, q));

/** Eau libre tout autour (pas de terre à moins de `r`). */
function openWater(q: Vec2, r: number): boolean {
	for (const k of [0.35, 0.7, 1]) {
		for (let i = 0; i < 12; i++) {
			const a = (i / 12) * TAU;
			const p = { x: q.x + Math.cos(a) * r * k, z: q.z + Math.sin(a) * r * k };
			if (!isWater(p) || isObstacle(p)) return false;
		}
	}
	return isWater(q);
}

/** Cherche un point près de `from` (à `min`–`max` unités) qui vérifie `ok`. */
function near(from: Vec2, min: number, max: number, rand: () => number, ok: (q: Vec2) => boolean): Vec2 | null {
	for (let i = 0; i < 24; i++) {
		const a = rand() * TAU;
		const d = min + rand() * (max - min);
		const q = { x: from.x + Math.cos(a) * d, z: from.z + Math.sin(a) * d };
		if (ok(q)) return q;
	}
	return null;
}

/** Le segment reste-t-il du bon côté (terre ou eau) d'un bout à l'autre ? */
function along(a: Vec2, b: Vec2, ok: (q: Vec2) => boolean): boolean {
	for (let k = 0; k <= 1.0001; k += 0.125) if (!ok(at(a, b, k))) return false;
	return true;
}

/** Sommet d'un iceberg (le polyèdre est aplati : 0,45 de hauteur pour 1 de rayon, posé à 0,4). */
export function icebergTop(r: number): number {
	return 0.4 + 0.45 * r * 0.72;
}

export function buildWildlife(decor: Decor[] = getDecor()): Animal[] {
	const rand = seeded(20261203);
	const list: Animal[] = [];
	const add = (a: Omit<Animal, 'turn' | 'phase'>) => list.push({ ...a, turn: rand() < 0.5 ? -1 : 1, phase: rand() * 1000 });

	/** Candidats de départ : des plantes du décor, triées une fois pour toutes. */
	const plants = (kinds: string[]) => decor.filter((d) => kinds.includes(d.kind));
	const pickFrom = <T>(items: T[], count: number) => {
		const chosen: T[] = [];
		const pool = [...items];
		while (chosen.length < count && pool.length) chosen.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
		return chosen;
	};

	// Crabes : sur le sable, à 1–3 unités de la mer, de l'océan ou des tropiques. Ils marchent de côté le long du rivage.
	const beach = (q: Vec2) => {
		if (!isLand(q)) return false;
		const w = nearestWater(q, 3.2);
		return !!w && w.distance >= 1 && ['mer', 'ocean', 'tropiques'].includes(shorePalette(q, w.zone));
	};
	const beachStarts = plants(['dunegrass', 'coconut', 'palm', 'fern', 'flower', 'bush']).filter((d) => beach(d));
	for (const d of pickFrom(beachStarts, WILDLIFE.crab * 2)) {
		if (list.filter((a) => a.kind === 'crab').length >= WILDLIFE.crab) break;
		const home = near(d, 0.6, 1.6, rand, beach);
		if (!home) continue;
		const end = near(home, 1.5, 3, rand, (q) => beach(q) && along(home, q, beach));
		if (!end) continue;
		const w = nearestWater(home, 4)!;
		add({ kind: 'crab', zone: w.zone, path: [home, end], ground: LAND_Y, size: 0.9 + rand() * 0.4 });
	}

	// Lézards rouges : sur la vase et l'herbe du marais, ils filent d'un point à l'autre puis s'arrêtent net.
	const marsh = (q: Vec2) => {
		if (!isLand(q)) return false;
		const w = nearestWater(q, 6);
		return !!w && w.distance >= 1 && shorePalette(q, w.zone) === 'marecage';
	};
	for (const d of pickFrom(plants(['reed', 'stump', 'cypress', 'deadtree', 'bush']).filter((d) => marsh(d)), WILDLIFE.lizard * 2)) {
		if (list.filter((a) => a.kind === 'lizard').length >= WILDLIFE.lizard) break;
		const home = near(d, 0.8, 1.8, rand, marsh);
		if (!home) continue;
		const b = near(home, 1.5, 3, rand, (q) => marsh(q) && along(home, q, marsh));
		const c = b && near(b, 1.5, 3, rand, (q) => marsh(q) && along(b, q, marsh) && along(q, home, marsh));
		if (!b || !c) continue;
		add({ kind: 'lizard', zone: 'marecage', path: [home, b, c], ground: LAND_Y, size: 0.9 + rand() * 0.3 });
	}

	// Écureuils : au pied des arbres de la rivière, du lac et du fleuve. Ils sautillent puis grimpent au tronc.
	const woods = (q: Vec2) => {
		if (!isLand(q)) return false;
		const w = nearestWater(q, 14);
		return !!w && w.distance >= 1.5 && ['riviere', 'lac', 'fleuve'].includes(w.zone);
	};
	for (const tree of pickFrom(plants(['oak', 'tree', 'birch', 'poplar', 'pine', 'willow']).filter((d) => woods(d)), WILDLIFE.squirrel * 2)) {
		if (list.filter((a) => a.kind === 'squirrel').length >= WILDLIFE.squirrel) break;
		// Le pied du tronc, un peu décalé pour que l'écureuil soit contre l'écorce.
		const a = rand() * TAU;
		const trunk = { x: tree.x + Math.cos(a) * 0.25 * tree.s, z: tree.z + Math.sin(a) * 0.25 * tree.s };
		const g1 = near(trunk, 2.4, 3.8, rand, (q) => woods(q) && along(trunk, q, woods));
		const g2 = g1 && near(g1, 1.5, 3, rand, (q) => woods(q) && along(g1, q, woods) && along(q, trunk, woods));
		if (!g1 || !g2) continue;
		add({ kind: 'squirrel', zone: nearestWater(tree, 14)!.zone, path: [trunk, g1, g2], ground: LAND_Y, size: 1, radius: 1.1 * tree.s });
	}

	// Martins-pêcheurs : perchés en haut d'un roseau ou d'un buisson au bord de l'eau, ils plongent régulièrement.
	const perches = plants(['reed', 'bush', 'boxwood']).filter((d) => {
		const w = nearestWater(d, 3);
		return !!w && ['riviere', 'lac', 'fleuve'].includes(w.zone);
	});
	for (const perch of pickFrom(perches, WILDLIFE.kingfisher * 3)) {
		if (list.filter((a) => a.kind === 'kingfisher').length >= WILDLIFE.kingfisher) break;
		const dive = near(perch, 1.8, 3.5, rand, (q) => zonesAt(q).some((z) => ['riviere', 'lac', 'fleuve'].includes(z)));
		if (!dive) continue;
		const height = perch.kind === 'reed' ? 0.9 * perch.s : 0.8 * perch.s;
		add({ kind: 'kingfisher', zone: zonesAt(dive)[0], path: [{ x: perch.x, z: perch.z }, dive], ground: LAND_Y + height, size: 1 });
	}

	// Baleines : au large de l'océan, sur un grand cercle d'eau libre.
	for (let i = 0; i < 400 && list.filter((a) => a.kind === 'whale').length < WILDLIFE.whale; i++) {
		const c = { x: 20 + rand() * 420, z: 225 + rand() * 70 };
		const radius = 16 + rand() * 12;
		if (!zonesAt(c).includes('ocean') || !openWater(c, radius + 8)) continue;
		if (list.some((a) => a.kind === 'whale' && Math.hypot(a.center!.x - c.x, a.center!.z - c.z) < 60)) continue;
		add({ kind: 'whale', zone: 'ocean', path: [c], center: c, radius, ground: 0, size: 0.9 + rand() * 0.3 });
	}

	// Dauphins : des bandes de trois qui tournent et sautent, en mer, dans l'océan et aux tropiques.
	for (let i = 0; i < 600 && list.filter((a) => a.kind === 'dolphin').length < WILDLIFE.dolphinPods * WILDLIFE.dolphinsPerPod; i++) {
		const c = { x: 10 + rand() * 440, z: 125 + rand() * 175 };
		const zone = zonesAt(c)[0];
		const radius = 7 + rand() * 6;
		if (!zone || !['mer', 'ocean', 'tropiques'].includes(zone) || !openWater(c, radius + 3)) continue;
		if (list.some((a) => (a.kind === 'dolphin' || a.kind === 'whale') && Math.hypot(a.center!.x - c.x, a.center!.z - c.z) < 40)) continue;
		const turn = rand() < 0.5 ? -1 : 1;
		const phase = rand() * 1000;
		for (let k = 0; k < WILDLIFE.dolphinsPerPod; k++) {
			list.push({ kind: 'dolphin', zone, path: [c], center: c, radius: radius + (k - 1) * 1.2, ground: 0, size: 0.9 + rand() * 0.2, turn, phase: phase + k * 0.45 });
		}
	}

	// Ours polaires : sur la plupart des icebergs (bien visibles), et quelques-uns sur la banquise.
	for (const berg of ICEBERGS) {
		if (berg.kind !== 'circle' || list.filter((a) => a.kind === 'polarbear').length >= WILDLIFE.polarbear - 2) break;
		add({ kind: 'polarbear', zone: 'pole', path: [berg.center], center: berg.center, radius: berg.r * 0.38, ground: icebergTop(berg.r), size: 0.9 + rand() * 0.2 });
	}
	const ice = (q: Vec2) => contains(ICE, q) && (nearestWater(q, 6)?.distance ?? Infinity) >= 1.5;
	for (let i = 0; i < 400 && list.filter((a) => a.kind === 'polarbear').length < WILDLIFE.polarbear; i++) {
		const q = { x: rand() * 455, z: 318 + rand() * 8 };
		if (!ice(q)) continue;
		const end = near(q, 4, 7, rand, (p) => ice(p) && along(q, p, ice));
		if (end) add({ kind: 'polarbear', zone: 'pole', path: [q, end], ground: LAND_Y, size: 1 });
	}

	return list;
}

const POSE: AnimalPose = { x: 0, y: 0, z: 0, heading: 0, pitch: 0, gait: 0, splash: Infinity, spout: 0, tail: 0, visible: true };

/** Aller-retour entre deux points avec des pauses : [aller, pause, retour, pause] en secondes. */
function shuttle(a: Animal, t: number, walk: number, pause: number) {
	const [p, q] = a.path;
	const cycle = 2 * (walk + pause);
	const s = (((t + a.phase) % cycle) + cycle) % cycle;
	if (s < walk) return { pos: at(p, q, smooth(s / walk)), heading: headingOf(p, q), gait: 1 };
	if (s < walk + pause) return { pos: q, heading: headingOf(p, q), gait: 0 };
	if (s < 2 * walk + pause) return { pos: at(q, p, smooth((s - walk - pause) / walk)), heading: headingOf(q, p), gait: 1 };
	return { pos: p, heading: headingOf(q, p), gait: 0 };
}

/** Pose d'un animal à l'instant `t` (secondes). */
export function animalPose(a: Animal, t: number): AnimalPose {
	switch (a.kind) {
		case 'crab': {
			// Marche de côté : il regarde perpendiculairement à son trajet.
			const m = shuttle(a, t, 2.6, 1.8);
			return { ...POSE, x: m.pos.x, y: a.ground, z: m.pos.z, heading: m.heading + Math.PI / 2, gait: m.gait };
		}
		case 'polarbear': {
			if (a.center) {
				// Tour lent de l'iceberg, avec des arrêts pour regarder autour.
				const cycle = 14;
				const s = (((t + a.phase) % cycle) + cycle) % cycle;
				const walking = s < 9;
				const angle = a.turn * ((Math.floor((t + a.phase) / cycle) * 9 + Math.min(s, 9)) * 0.16);
				const x = a.center.x + Math.cos(angle) * a.radius!;
				const z = a.center.z - Math.sin(angle) * a.radius!;
				return { ...POSE, x, y: a.ground, z, heading: angle + (a.turn * Math.PI) / 2, gait: walking ? 1 : 0 };
			}
			const m = shuttle(a, t, 9, 4);
			return { ...POSE, x: m.pos.x, y: a.ground, z: m.pos.z, heading: m.heading, gait: m.gait };
		}
		case 'lizard': {
			// Trois sprints rapides, chacun suivi d'un arrêt net.
			const legs = a.path.map((p, i) => [p, a.path[(i + 1) % a.path.length]] as const);
			const dash = 0.45;
			const pauses = [1.6, 1.1, 2.2];
			const cycle = legs.length * dash + pauses.reduce((s, p) => s + p, 0);
			let s = (((t + a.phase) % cycle) + cycle) % cycle;
			for (let i = 0; i < legs.length; i++) {
				const [p, q] = legs[i];
				if (s < dash) {
					const pos = at(p, q, s / dash);
					return { ...POSE, x: pos.x, y: a.ground, z: pos.z, heading: headingOf(p, q), gait: 1 };
				}
				s -= dash;
				if (s < pauses[i]) return { ...POSE, x: q.x, y: a.ground, z: q.z, heading: headingOf(p, q), gait: 0 };
				s -= pauses[i];
			}
			return { ...POSE, x: a.path[0].x, y: a.ground, z: a.path[0].z };
		}
		case 'squirrel': {
			// Tronc → herbe → herbe → tronc en bonds, puis il grimpe, attend, redescend.
			const [trunk, g1, g2] = a.path;
			const steps: [string, number, Vec2, Vec2][] = [
				['hop', 1.4, trunk, g1],
				['pause', 2.6, g1, g1],
				['hop', 1.2, g1, g2],
				['pause', 2.2, g2, g2],
				['hop', 1.4, g2, trunk],
				['climb', 1.1, trunk, trunk],
				['pause', 1.2, trunk, trunk],
				['down', 1, trunk, trunk]
			];
			const cycle = steps.reduce((s, [, d]) => s + d, 0);
			let s = (((t + a.phase) % cycle) + cycle) % cycle;
			let climbed = 0;
			for (let i = 0; i < steps.length; i++) {
				const [type, d, p, q] = steps[i];
				if (s >= d) {
					s -= d;
					if (type === 'climb') climbed = 1;
					if (type === 'down') climbed = 0;
					continue;
				}
				const k = s / d;
				const height = 1.5 * a.radius!;
				if (type === 'hop') {
					const pos = at(p, q, k);
					const hop = Math.abs(Math.sin(k * Math.PI * 3)) * 0.28;
					return { ...POSE, x: pos.x, y: a.ground + hop, z: pos.z, heading: headingOf(p, q), gait: 1 };
				}
				const prev = steps[(i + steps.length - 1) % steps.length];
				const face = headingOf(prev[2], prev[3]);
				if (type === 'climb') return { ...POSE, x: p.x, y: a.ground + smooth(k) * height, z: p.z, heading: face, pitch: Math.PI / 2, gait: 1 };
				if (type === 'down') return { ...POSE, x: p.x, y: a.ground + (1 - smooth(k)) * height, z: p.z, heading: face, pitch: -Math.PI / 2, gait: 1 };
				const up = climbed ? height : 0;
				return { ...POSE, x: p.x, y: a.ground + up, z: p.z, heading: face, pitch: climbed ? Math.PI / 2 : 0, gait: 0 };
			}
			return { ...POSE, x: trunk.x, y: a.ground, z: trunk.z };
		}
		case 'kingfisher': {
			// Perché 5 s, plongeon en piqué, une demi-seconde sous l'eau, retour au perchoir.
			const [perch, dive] = a.path;
			const cycle = 8;
			const s = (((t + a.phase) % cycle) + cycle) % cycle;
			const out = headingOf(perch, dive);
			if (s < 5) return { ...POSE, x: perch.x, y: a.ground, z: perch.z, heading: out + Math.sin(s * 1.3) * 0.4, gait: 0 };
			if (s < 5.7) {
				const k = (s - 5) / 0.7;
				const pos = at(perch, dive, k);
				return { ...POSE, x: pos.x, y: lerp(a.ground + 0.4, -0.2, k * k) + Math.sin(k * Math.PI) * 0.6, z: pos.z, heading: out, pitch: -0.4 - k * 0.9, gait: 0.3 };
			}
			if (s < 6.2) return { ...POSE, x: dive.x, y: -0.3, z: dive.z, heading: out, splash: s - 5.7, visible: false };
			const k = clamp01((s - 6.2) / 1.6);
			const pos = at(dive, perch, k);
			return { ...POSE, x: pos.x, y: lerp(0, a.ground, smooth(k)) + Math.sin(k * Math.PI) * 0.8, z: pos.z, heading: out + Math.PI, pitch: 0.3 * (1 - k), gait: 1, splash: s - 5.7 };
		}
		case 'whale': {
			// Grand cercle lent ; toutes les 26 s elle remonte, souffle, nage en surface puis sonde en montrant la queue.
			const angle = a.turn * (t + a.phase) * (2.2 / a.radius!);
			const x = a.center!.x + Math.cos(angle) * a.radius!;
			const z = a.center!.z - Math.sin(angle) * a.radius!;
			const heading = angle + (a.turn * Math.PI) / 2;
			const cycle = 26;
			const s = (((t + a.phase * 0.37) % cycle) + cycle) % cycle;
			// Remontée (12–14 s), souffle (14–16,5 s), nage en surface, puis elle sonde :
			// le nez plonge et la queue se dresse hors de l'eau (20,5–24 s) avant de disparaître.
			const rise = smooth(clamp01((s - 12) / 2)) * (1 - smooth(clamp01((s - 23) / 2)));
			const spout = s > 14 && s < 16.5 ? Math.sin(((s - 14) / 2.5) * Math.PI) : 0;
			const tail = s > 20.5 && s < 24.5 ? Math.sin(((s - 20.5) / 4) * Math.PI) : 0;
			const y = lerp(-4, -0.35, rise) - tail * 0.6;
			return { ...POSE, x, y, z, heading, pitch: -0.45 * tail + 0.05 * rise, gait: 1, spout, tail, visible: rise > 0.01 || tail > 0.01, splash: s > 14 ? s - 14 : Infinity };
		}
		case 'dolphin': {
			// Ronde à vive allure ; un bond hors de l'eau toutes les 3,2 s, en décalé dans la bande.
			const angle = a.turn * (t + a.phase * 0.1) * (5 / a.radius!);
			const x = a.center!.x + Math.cos(angle) * a.radius!;
			const z = a.center!.z - Math.sin(angle) * a.radius!;
			const heading = angle + (a.turn * Math.PI) / 2;
			const cycle = 3.2;
			const s = (((t + a.phase) % cycle) + cycle) % cycle;
			const air = 1.1;
			if (s < air) {
				const k = s / air;
				const y = Math.sin(k * Math.PI) * 1.9 - 0.25;
				return { ...POSE, x, y, z, heading, pitch: Math.cos(k * Math.PI) * 0.9, gait: 1, splash: s, visible: true };
			}
			return { ...POSE, x, y: -0.9, z, heading, gait: 1, splash: s - air, visible: false };
		}
	}
}
