import {
	BufferGeometry,
	Color,
	DoubleSide,
	Float32BufferAttribute,
	IcosahedronGeometry,
	MeshBasicMaterial,
	MeshStandardMaterial
} from 'three';
import { fishModel, type Fin, type FishModel } from '$lib/game/fishModel';
import type { Species } from '$lib/game/species';

/**
 * Maillages low poly des poissons, construits à partir des paramètres de
 * fishModel.ts. Une espèce = deux géométries (le corps avec ses nageoires et
 * ses yeux, et la queue à part pour pouvoir l'agiter), couleurs portées par
 * les sommets, une seule matière partagée par tous les poissons.
 *
 * Les géométries sont mises en cache et comptées : chaque utilisateur appelle
 * acquireFishGeometry puis releaseFishGeometry, et la géométrie est libérée
 * (dispose) quand plus personne ne l'affiche.
 */

export interface FishGeometry {
	body: BufferGeometry;
	tail: BufferGeometry;
	/** Abscisse de la base de la queue : pivot de son ondulation. */
	tailX: number;
	model: FishModel;
}

/** Matière partagée : facettes visibles, couleurs par sommet, nageoires vues des deux côtés. */
export const FISH_MATERIAL = new MeshStandardMaterial({
	vertexColors: true,
	flatShading: true,
	side: DoubleSide,
	roughness: 0.55,
	metalness: 0.05
});
/** Ombre chinoise unie pour les poissons pas encore pêchés (même teinte que l'ancienne silhouette). */
export const SILHOUETTE_MATERIAL = new MeshBasicMaterial({ color: '#bdb5a5', side: DoubleSide });

type Vec3 = [number, number, number];

class Mesher {
	positions: number[] = [];
	colors: number[] = [];

	tri(a: Vec3, b: Vec3, c: Vec3, color: Color) {
		this.positions.push(...a, ...b, ...c);
		for (let i = 0; i < 3; i++) this.colors.push(color.r, color.g, color.b);
	}

	quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, color: Color) {
		this.tri(a, b, c, color);
		this.tri(a, c, d, color);
	}

	build(): BufferGeometry {
		const geometry = new BufferGeometry();
		geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
		geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
		geometry.computeVertexNormals();
		geometry.computeBoundingSphere();
		return geometry;
	}
}

/** Nombre pseudo-aléatoire fixe dans [0, 1[ (taches, nuances des facettes). */
function noise(seed: number, i: number): number {
	let h = Math.imul(seed ^ (i * 2654435761), 2246822519);
	h ^= h >>> 13;
	h = Math.imul(h, 3266489917);
	h ^= h >>> 16;
	return (h >>> 0) / 4294967296;
}

/** Rayon relatif du corps à la position t (0 = base de la queue, 1 = museau). */
function radiusAt(model: FishModel, t: number): number {
	const p = model.profile;
	const f = Math.min(Math.max(t, 0), 1) * (p.length - 1);
	const i = Math.min(Math.floor(f), p.length - 2);
	return p[i] + (p[i + 1] - p[i]) * (f - i);
}

const xAt = (m: FishModel, t: number) => m.tailX + (m.headX - m.tailX) * t;

function buildBody(m: FishModel): BufferGeometry {
	const mesher = new Mesher();
	const body = new Color(m.colors.body);
	const belly = new Color(m.colors.belly);
	const fin = new Color(m.colors.fin);
	const accent = new Color(m.colors.pattern);
	const glossy = body.clone().lerp(accent, 0.7);
	const white = new Color('#f8f8f4');
	const dark = new Color('#1d1d28');
	const shade = new Color();

	// Couleur d'une facette du corps selon sa place : ventre, motif, ou robe.
	let face = 0;
	const faceColor = (t: number, up: number) => {
		face++;
		let c = body;
		if (up < -0.25) c = belly;
		else {
			switch (m.pattern) {
				case 'rayures':
					if (t > 0.12 && t < 0.86 && Math.floor(t * 9) % 2 === 1) c = accent;
					break;
				case 'taches':
					if (noise(m.seed, face) < 0.28) c = accent;
					break;
				case 'ligne':
					if (Math.abs(up) < 0.25) c = accent;
					break;
				case 'degrade':
					if (up > 0.4) c = glossy;
					break;
			}
		}
		// Légère nuance d'une facette à l'autre : le relief low poly ressort mieux.
		return shade.copy(c).multiplyScalar(0.93 + noise(m.seed + 7, face) * 0.12).clone();
	};

	// Anneaux du corps, de la base de la queue jusqu'au museau.
	const rings = m.profile.length + 2;
	const ring = (t: number): Vec3[] => {
		const r = radiusAt(m, t);
		const x = xAt(m, t);
		return Array.from({ length: m.sides }, (_, j) => {
			const a = (j / m.sides) * Math.PI * 2 + Math.PI / 2;
			return [x, Math.sin(a) * m.height * r, Math.cos(a) * m.width * r] as Vec3;
		});
	};
	let previous = ring(0);
	// Fermeture côté queue.
	const tailCenter: Vec3 = [m.tailX, 0, 0];
	for (let j = 0; j < m.sides; j++) {
		const k = (j + 1) % m.sides;
		mesher.tri(tailCenter, previous[k], previous[j], fin);
	}
	for (let i = 1; i < rings; i++) {
		const t0 = (i - 1) / rings;
		const t1 = i / rings;
		const current = ring(t1);
		for (let j = 0; j < m.sides; j++) {
			const k = (j + 1) % m.sides;
			const up = (previous[j][1] + current[k][1]) / 2 / (m.height * Math.max(radiusAt(m, (t0 + t1) / 2), 0.01));
			mesher.quad(previous[j], current[j], current[k], previous[k], faceColor((t0 + t1) / 2, up));
		}
		previous = current;
	}
	// Museau : pointe un peu basse pour donner une bouche.
	const tip: Vec3 = [m.headX, -m.height * 0.08, 0];
	for (let j = 0; j < m.sides; j++) {
		const k = (j + 1) % m.sides;
		const up = (previous[j][1] + previous[k][1]) / 2 / (m.height * radiusAt(m, 1 - 0.5 / rings));
		mesher.tri(previous[j], tip, previous[k], faceColor(0.97, up));
	}

	// Rostre : longue pointe devant le museau.
	if (m.snout > 0) {
		const r = m.height * 0.12;
		const base: Vec3[] = [
			[m.headX - 0.02, -m.height * 0.08 + r, 0],
			[m.headX - 0.02, -m.height * 0.08, r],
			[m.headX - 0.02, -m.height * 0.08 - r * 0.5, 0],
			[m.headX - 0.02, -m.height * 0.08, -r]
		];
		const point: Vec3 = [m.headX + m.snout, -m.height * 0.06, 0];
		for (let j = 0; j < 4; j++) mesher.tri(base[j], point, base[(j + 1) % 4], fin);
	}

	// Nageoires dorsale et anale : bandes de triangles qui suivent le dos ou le ventre.
	const finStrip = (spec: Fin, side: 1 | -1) => {
		const steps = m.archetype === 'anguille' || m.archetype === 'plat' ? 10 : 5;
		const pointy = m.archetype === 'requin' || m.archetype === 'rostre';
		const fringe = m.archetype === 'anguille' || m.archetype === 'plat';
		const sweep = pointy ? 0.6 : 0.3;
		const point = (u: number): [Vec3, Vec3] => {
			const t = spec.from + (spec.to - spec.from) * u;
			const x = xAt(m, t);
			const y = side * m.height * radiusAt(m, t) * 0.92;
			const h = fringe
				? spec.height * Math.min(1, u * 5, (1 - u) * 5)
				: pointy
					? spec.height * (u < 0.3 ? u / 0.3 : (1 - u) / 0.7)
					: spec.height * Math.pow(Math.sin(Math.PI * u), 0.7);
			return [
				[x, y, 0],
				[x - h * sweep, y + side * h, 0]
			];
		};
		let [b0, e0] = point(0);
		for (let s = 1; s <= steps; s++) {
			const [b1, e1] = point(s / steps);
			mesher.quad(b0, b1, e1, e0, fin);
			b0 = b1;
			e0 = e1;
		}
	};
	if (m.dorsal) finStrip(m.dorsal, 1);
	if (m.anal) finStrip(m.anal, -1);

	// Nageoires pectorales, de part et d'autre, derrière la tête.
	if (m.pectoral.length > 0) {
		const t = 0.72;
		const x = xAt(m, t);
		const r = radiusAt(m, t);
		const len = m.pectoral.length;
		for (const side of [1, -1]) {
			const z = side * m.width * r * 0.9;
			const y = -m.height * r * 0.25;
			mesher.tri([x, y + 0.012, z], [x - 0.035, y - 0.01, z], [x - len * 0.85, y - len * 0.35, z + side * len * m.pectoral.spread], fin);
		}
	}

	// Barbillons sous la bouche.
	if (m.whiskers) {
		for (const side of [1, -1]) {
			for (const k of [0, 1]) {
				const x = m.headX - 0.02 - k * 0.025;
				const z = side * m.width * (0.35 + k * 0.2);
				const y = -m.height * 0.3;
				mesher.tri([x, y, z], [x - 0.006, y, z], [x - 0.03, y - 0.07, z + side * 0.02], dark);
			}
		}
	}

	// Yeux : petites boules à facettes, blanc et pupille, cuites dans le même maillage.
	const eyes: { at: Vec3; out: Vec3 }[] = [];
	const er = m.eye.radius;
	if (m.archetype === 'raie') {
		const x = xAt(m, m.eye.along);
		for (const side of [1, -1]) eyes.push({ at: [x, m.height * 0.9, side * 0.035], out: [0, 1, side * 0.3] });
	} else if (m.archetype === 'plat') {
		// Poissons plats : les deux yeux sur le même flanc.
		for (const [along, up] of [
			[m.eye.along, m.eye.up],
			[m.eye.along - 0.05, m.eye.up * 0.25]
		]) {
			const x = xAt(m, along);
			const r = radiusAt(m, along);
			eyes.push({ at: [x, up * m.height * r, m.width * r + er * 0.3], out: [0, 0, 1] });
		}
	} else {
		const x = xAt(m, m.eye.along);
		const r = radiusAt(m, m.eye.along);
		const y = m.eye.up * m.height * r;
		const z = m.width * r * Math.sqrt(1 - m.eye.up * m.eye.up) * 0.95;
		for (const side of [1, -1]) eyes.push({ at: [x, y, side * z], out: [0.25, 0, side] });
	}
	for (const { at, out } of eyes) {
		const length = Math.hypot(...out);
		const n: Vec3 = [out[0] / length, out[1] / length, out[2] / length];
		addBall(mesher, at, er, white);
		addBall(mesher, [at[0] + n[0] * er * 0.55, at[1] + n[1] * er * 0.55, at[2] + n[2] * er * 0.55], er * 0.6, dark);
	}

	return mesher.build();
}

const BALL = new IcosahedronGeometry(1, 0).getAttribute('position');

function addBall(mesher: Mesher, at: Vec3, radius: number, color: Color) {
	for (let i = 0; i < BALL.count; i += 3) {
		const v = (k: number): Vec3 => [at[0] + BALL.getX(i + k) * radius, at[1] + BALL.getY(i + k) * radius, at[2] + BALL.getZ(i + k) * radius];
		mesher.tri(v(0), v(1), v(2), color);
	}
}

/** Queue, dessinée avec sa base en x = 0 pour pivoter autour. */
function buildTail(m: FishModel): BufferGeometry {
	const mesher = new Mesher();
	const fin = new Color(m.colors.fin);
	const L = m.tail.length;
	const S = m.tail.span;
	const b = Math.max(m.height * m.profile[0] * 0.9, 0.01);
	const flat = m.archetype === 'raie';
	// La queue de la raie est un fouet à plat ; les autres sont verticales.
	const p = (x: number, y: number): Vec3 => (flat ? [x, 0, y] : [x, y, 0]);
	switch (m.tail.kind) {
		case 'fourche':
		case 'croissant': {
			const shark = m.archetype === 'requin';
			const notch = m.tail.kind === 'croissant' ? 0.3 : 0.55;
			const top = p(-L, S * (shark ? 1.2 : 1));
			const bottom = p(shark ? -L * 0.75 : -L, -S * (shark ? 0.6 : 1));
			const mid = p(-L * notch, 0);
			mesher.tri(p(0.005, b), top, mid, fin);
			mesher.tri(p(0.005, -b), mid, bottom, fin);
			mesher.tri(p(0.005, b), mid, p(0.005, -b), fin);
			break;
		}
		case 'ronde': {
			const steps = 6;
			for (let i = 0; i < steps; i++) {
				const a0 = -1.1 + (2.2 * i) / steps;
				const a1 = -1.1 + (2.2 * (i + 1)) / steps;
				mesher.tri(p(0.005, 0), p(-L * Math.cos(a0), S * Math.sin(a0)), p(-L * Math.cos(a1), S * Math.sin(a1)), fin);
			}
			mesher.tri(p(0.005, b), p(0.005, -b), p(-L * 0.3, 0), fin);
			break;
		}
		case 'pointe':
		case 'fouet':
			mesher.tri(p(0.005, Math.max(b, S)), p(-L, 0), p(0.005, -Math.max(b, S)), fin);
			break;
	}
	return mesher.build();
}

export function buildFishGeometry(species: Pick<Species, 'id' | 'look' | 'reference'>): FishGeometry {
	const model = fishModel(species);
	return { body: buildBody(model), tail: buildTail(model), tailX: model.tailX, model };
}

const cache = new Map<string, { geometry: FishGeometry; users: number }>();

/** Géométrie d'une espèce, construite au premier usage puis partagée. */
export function acquireFishGeometry(species: Pick<Species, 'id' | 'look' | 'reference'>): FishGeometry {
	let entry = cache.get(species.id);
	if (!entry) {
		entry = { geometry: buildFishGeometry(species), users: 0 };
		cache.set(species.id, entry);
	}
	entry.users++;
	return entry.geometry;
}

/** À appeler quand on n'affiche plus le poisson : libère la géométrie si plus personne ne l'utilise. */
export function releaseFishGeometry(id: string): void {
	const entry = cache.get(id);
	if (!entry) return;
	entry.users--;
	if (entry.users <= 0) {
		entry.geometry.body.dispose();
		entry.geometry.tail.dispose();
		cache.delete(id);
	}
}

/** Pour les tests et le débogage : espèces dont la géométrie est en mémoire. */
export function cachedFishGeometries(): string[] {
	return [...cache.keys()];
}

// En mode dev, la console peut vérifier ce qui reste en mémoire : __fishGeometries()
if (import.meta.env?.DEV) (globalThis as { __fishGeometries?: () => string[] }).__fishGeometries = cachedFishGeometries;
