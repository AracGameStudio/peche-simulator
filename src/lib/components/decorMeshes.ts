import {
	BoxGeometry,
	BufferAttribute,
	BufferGeometry,
	Color,
	ConeGeometry,
	CylinderGeometry,
	DodecahedronGeometry,
	DoubleSide,
	Euler,
	IcosahedronGeometry,
	Matrix4,
	MeshDepthMaterial,
	MeshStandardMaterial,
	Quaternion,
	RGBADepthPacking,
	SphereGeometry,
	Vector3
} from 'three';
import { DECOR_HEIGHT, type Decor, type DecorKind } from '$lib/game/decor';
import type { WebGLProgramParametersWithUniforms } from 'three';

/**
 * Le décor immobile est fusionné : tous les arbres, buissons, maisons... d'un
 * carré de carte ne forment qu'un seul maillage (couleurs portées par les
 * sommets, une seule matière partagée). Des milliers de plantes coûtent ainsi
 * une poignée d'appels de dessin au lieu de plusieurs milliers.
 *
 * Chaque type de décor est décrit par quelques formes simples (cylindres,
 * cônes, polyèdres), en low poly. Les éléments animés (bouées, phare, manchots)
 * restent des composants à part.
 */

/** Ces éléments bougent : ils ne sont pas fusionnés. */
export const ANIMATED_KINDS: DecorKind[] = ['buoy', 'lighthouse', 'penguin'];

/**
 * Vent : les plantes se balancent. Chaque sommet porte sa « souplesse » (attribut
 * `sway`, 0 pour les maisons et les rochers, plus fort en haut des tiges et des
 * palmes) ; le shader le déplace dans le sens du vent, par rafales.
 * `uWind` = (direction x, direction z, force) ; mis à jour par Weather.svelte.
 */
export const DECOR_WIND = {
	uTime: { value: 0 },
	uWind: { value: new Vector3(1, 0, 0) }
};

function withWind(shader: WebGLProgramParametersWithUniforms) {
	Object.assign(shader.uniforms, DECOR_WIND);
	shader.vertexShader =
		'attribute float sway;\nuniform float uTime;\nuniform vec3 uWind;\n' +
		shader.vertexShader.replace(
			'#include <begin_vertex>',
			`#include <begin_vertex>
			float swayPhase = position.x * 0.35 + position.z * 0.27;
			float gust = 0.55 + 0.45 * sin(uTime * 0.6 + position.x * 0.05 - position.z * 0.03);
			float bend = sway * uWind.z * gust * (0.4 + 0.6 * sin(uTime * 1.8 + swayPhase) + 0.3 * sin(uTime * 3.1 + swayPhase * 1.7));
			transformed.xz += uWind.xy * bend;
			transformed.y -= abs(bend) * 0.15;`
		);
}

/** Matière unique du décor fusionné ; vit aussi longtemps que le jeu. */
export const DECOR_MATERIAL = new MeshStandardMaterial({
	vertexColors: true,
	flatShading: true,
	roughness: 0.9,
	side: DoubleSide
});
DECOR_MATERIAL.onBeforeCompile = withWind;
/** Pour les ombres : le même balancement, sinon l'ombre resterait immobile sous l'arbre. */
export const DECOR_DEPTH_MATERIAL = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide });
DECOR_DEPTH_MATERIAL.onBeforeCompile = withWind;

/** Souplesse de chaque plante (0 = rigide). Le haut bouge, le pied reste en place. */
const FLEX: Partial<Record<DecorKind, number>> = {
	tree: 0.5,
	oak: 0.4,
	pine: 0.35,
	poplar: 0.55,
	birch: 0.55,
	willow: 0.6,
	palm: 0.8,
	coconut: 0.8,
	banana: 0.7,
	cypress: 0.35,
	deadtree: 0.12,
	reed: 1,
	dunegrass: 1,
	fern: 0.6,
	flower: 0.6,
	bush: 0.25,
	boxwood: 0.15
};

// --- Formes de base (positions seulement, sans index : les facettes suffisent) ---

function positions(geometry: BufferGeometry): Float32Array {
	const flat = geometry.index ? geometry.toNonIndexed() : geometry;
	const array = new Float32Array(flat.getAttribute('position').array);
	if (flat !== geometry) flat.dispose();
	geometry.dispose();
	return array;
}

const SHAPES = {
	trunk5: positions(new CylinderGeometry(1, 1.4, 1, 5)),
	trunk6: positions(new CylinderGeometry(1, 1.4, 1, 6)),
	stem4: positions(new CylinderGeometry(0.6, 1, 1, 4)),
	stem3: positions(new CylinderGeometry(0.5, 1, 1, 3)),
	column8: positions(new CylinderGeometry(1, 1, 1, 8)),
	disc9: positions(new CylinderGeometry(1, 1, 1, 9, 1, false, 0.4, Math.PI * 2 - 0.4)),
	curtain8: positions(new CylinderGeometry(0.9, 1, 1, 8, 1, true)),
	cone4: positions(new ConeGeometry(1, 1, 4)),
	cone6: positions(new ConeGeometry(1, 1, 6)),
	cone7: positions(new ConeGeometry(1, 1, 7)),
	cone8: positions(new ConeGeometry(1, 1, 8)),
	dodeca: positions(new DodecahedronGeometry(1, 0)),
	ico: positions(new IcosahedronGeometry(1, 0)),
	dome: positions(new SphereGeometry(1, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2)),
	box: positions(new BoxGeometry(1, 1, 1))
};
type ShapeName = keyof typeof SHAPES;

interface Part {
	shape: ShapeName;
	matrix: Matrix4;
	color: string;
}

const tmpQ = new Quaternion();
const tmpE = new Euler();
/** Position, rotation (Euler XYZ) et échelle d'une forme dans le repère de l'élément. */
function at(pos: [number, number, number], scale: [number, number, number] | number, rot: [number, number, number] = [0, 0, 0]): Matrix4 {
	const s = typeof scale === 'number' ? [scale, scale, scale] : scale;
	return new Matrix4().compose(new Vector3(...pos), tmpQ.setFromEuler(tmpE.set(...rot)), new Vector3(...s));
}
/** Feuille ou fronde : déportée de `reach` le long de x, inclinée de `tilt`, tournée de `turn` autour du pied. */
function leaf(top: [number, number, number], size: [number, number, number], turn: number, tilt: number, reach: number): Matrix4 {
	return new Matrix4()
		.makeTranslation(...top)
		.multiply(new Matrix4().makeRotationY(turn))
		.multiply(new Matrix4().makeRotationZ(tilt))
		.multiply(at([reach, 0, 0], size));
}
const TREE_COLORS = ['#3f8f3a', '#57a843', '#4c9a3c', '#3f8f3a'];
const OAK_COLORS = ['#4d8a34', '#5e9a3c', '#3f7d30', '#56923a'];
const BUSH_COLORS = ['#5aa04a', '#6bb352', '#4f9440', '#7cb85a'];
const FLOWER_COLORS = ['#f4a8c8', '#ffd54a', '#ff7a59', '#b48cf0'];
const HOUSE_COLORS = ['#e8d8b8', '#d9b99b', '#f0e6d2', '#c9a27e'];
const ROOF_COLORS = ['#b5523b', '#7a4e3a', '#4f6d8a', '#b5523b'];

/** Les formes de chaque type (dans son repère : pied en 0, échelle 1). */
function parts(d: Decor): Part[] {
	const v = d.v % 4;
	switch (d.kind) {
		case 'tree':
			return [
				{ shape: 'trunk5', matrix: at([0, 0.6, 0], [0.15, 1.2, 0.15]), color: '#7a5230' },
				{ shape: 'dodeca', matrix: at([0, 1.6, 0], 0.9), color: TREE_COLORS[v] }
			];
		case 'pine':
			return [
				{ shape: 'trunk5', matrix: at([0, 0.3, 0], [0.12, 0.6, 0.12]), color: '#6b4a2b' },
				{ shape: 'cone6', matrix: at([0, 1.4, 0], [0.75, 2.2, 0.75]), color: '#2f6f3a' }
			];
		case 'palm':
			return [
				{ shape: 'trunk5', matrix: at([0.15, 0.9, 0], [0.1, 1.8, 0.1], [0, 0, -0.2]), color: '#9a7448' },
				...[0, 1, 2, 3, 4].map((i) => ({ shape: 'box' as const, matrix: at([0.32, 1.8, 0], [1.3, 0.04, 0.3], [0, (i / 5) * Math.PI * 2, 0.5]), color: '#3e9a3a' }))
			];
		case 'reed':
			// Touffe de roseaux : sept tiges de hauteurs variées et trois massettes brunes,
			// assez fournie pour se voir d'en haut.
			return [
				...[0, 1, 2, 3, 4, 5, 6].map((i) => {
					const a = i * 2.4 + v;
					const r = i === 0 ? 0 : 0.12 + (i % 3) * 0.06;
					const h = 0.55 + ((i * 7) % 5) * 0.06;
					return {
						shape: 'stem4' as const,
						matrix: at([Math.cos(a) * r, h / 2 - 0.05, Math.sin(a) * r], [0.035, h, 0.035], [Math.sin(a) * 0.18, 0, Math.cos(a) * 0.18]),
						color: i % 2 ? '#6b8e23' : '#7f9f32'
					};
				}),
				...[0, 1, 2].map((i) => ({
					shape: 'ico' as const,
					matrix: at([Math.cos(i * 2.1 + v) * 0.1, 0.72 + i * 0.04, Math.sin(i * 2.1 + v) * 0.1], [0.045, 0.11, 0.045]),
					color: '#7a5030'
				}))
			];
		case 'house':
			return [
				{ shape: 'box', matrix: at([0, 0.8, 0], [3, 1.6, 2.4]), color: HOUSE_COLORS[v] },
				{ shape: 'cone4', matrix: at([0, 2, 0], [2.2, 1.2, 2.2], [0, Math.PI / 4, 0]), color: ROOF_COLORS[v] },
				{ shape: 'box', matrix: at([0, 0.5, 1.21], [0.6, 1, 0.02]), color: '#6e4a26' }
			];
		case 'deadtree':
			return [
				{ shape: 'trunk5', matrix: at([0, 0.9, 0], [0.12, 1.8, 0.12], [0, 0, 0.08]), color: '#7a7266' },
				...[-1, 1].map((side) => ({ shape: 'stem4' as const, matrix: at([side * 0.25, 1.35 + side * 0.15, 0], [0.06, 0.7, 0.06], [0, 0, side * -0.8]), color: '#6a6258' }))
			];
		case 'lily':
			return [
				{ shape: 'disc9', matrix: at([0, 0, 0], [0.45, 0.03, 0.45]), color: '#4f8f3a' },
				...(d.v ? [{ shape: 'dodeca' as const, matrix: at([0.1, 0.1, 0.05], 0.13), color: '#f4a8c8' }] : [])
			];
		case 'hut':
			return [
				{ shape: 'column8', matrix: at([0, 0.6, 0], [0.9, 1.2, 0.9]), color: '#c9a46a' },
				{ shape: 'cone8', matrix: at([0, 1.6, 0], [1.5, 1.2, 1.5]), color: '#d8b860' },
				{ shape: 'box', matrix: at([0, 0.45, 0.89], [0.5, 0.9, 0.04]), color: '#6e4a26' }
			];
		case 'snow':
			return [{ shape: 'dome', matrix: at([0, 0, 0], [1, 0.5, 1]), color: '#ffffff' }];

		// --- Végétation des rives ---
		case 'oak':
			return [
				{ shape: 'trunk6', matrix: at([0, 0.65, 0], [0.2, 1.3, 0.2]), color: '#6b4628' },
				{ shape: 'ico', matrix: at([0, 2.0, 0], 1.0), color: OAK_COLORS[v] },
				{ shape: 'ico', matrix: at([0.62, 1.75, 0.3], 0.72), color: OAK_COLORS[(v + 1) % 4] },
				{ shape: 'ico', matrix: at([-0.55, 1.8, -0.28], 0.78), color: OAK_COLORS[(v + 2) % 4] }
			];
		case 'boxwood':
			return [
				{ shape: 'ico', matrix: at([0, 0.36, 0], 0.4), color: '#2f6b2e' },
				{ shape: 'ico', matrix: at([0.3, 0.3, 0.15], 0.3), color: '#357433' },
				{ shape: 'ico', matrix: at([-0.26, 0.3, -0.18], 0.3), color: '#2b6229' },
				{ shape: 'ico', matrix: at([0, 0.62, 0], 0.27), color: '#3a7a34' }
			];
		case 'bush':
			return [
				{ shape: 'dodeca', matrix: at([0, 0.38, 0], 0.45), color: BUSH_COLORS[v] },
				{ shape: 'dodeca', matrix: at([0.36, 0.28, 0.1], 0.32), color: BUSH_COLORS[(v + 1) % 4] },
				{ shape: 'dodeca', matrix: at([-0.32, 0.26, -0.1], 0.3), color: BUSH_COLORS[(v + 2) % 4] }
			];
		case 'poplar':
			return [
				{ shape: 'trunk5', matrix: at([0, 0.5, 0], [0.12, 1, 0.12]), color: '#6e5638' },
				{ shape: 'ico', matrix: at([0, 2.7, 0], [0.6, 1.8, 0.6]), color: v % 2 ? '#6aa845' : '#5c9a3a' }
			];
		case 'birch':
			return [
				{ shape: 'trunk5', matrix: at([0, 1, 0], [0.09, 2, 0.09]), color: '#ece8dc' },
				{ shape: 'column8', matrix: at([0, 0.6, 0], [0.105, 0.08, 0.105]), color: '#3a3530' },
				{ shape: 'column8', matrix: at([0, 1.3, 0], [0.095, 0.08, 0.095]), color: '#3a3530' },
				{ shape: 'dodeca', matrix: at([0, 2.45, 0], 0.72), color: v % 2 ? '#9ccc4f' : '#8cc04a' },
				{ shape: 'dodeca', matrix: at([0.32, 2.0, 0.2], 0.5), color: '#a8d45a' }
			];
		case 'willow':
			return [
				{ shape: 'trunk6', matrix: at([0, 0.7, 0], [0.18, 1.4, 0.18]), color: '#6e5a3a' },
				{ shape: 'ico', matrix: at([0, 1.95, 0], [1.1, 0.75, 1.1]), color: '#8fb85a' },
				{ shape: 'curtain8', matrix: at([0, 1.35, 0], [1.15, 1.1, 1.15]), color: '#7fae4e' }
			];
		case 'coconut':
			return [
				{ shape: 'trunk5', matrix: at([0, 0.5, 0], [0.12, 1.05, 0.12], [0, 0, -0.1]), color: '#a07a4c' },
				{ shape: 'trunk5', matrix: at([0.15, 1.45, 0], [0.1, 1.05, 0.1], [0, 0, -0.25]), color: '#94704a' },
				{ shape: 'trunk5', matrix: at([0.42, 2.35, 0], [0.09, 1.0, 0.09], [0, 0, -0.4]), color: '#a07a4c' },
				...[0, 1, 2, 3, 4, 5].map((i) => ({ shape: 'box' as const, matrix: leaf([0.62, 2.85, 0], [1.4, 0.04, 0.32], (i / 6) * Math.PI * 2 + v, -0.35, 0.65), color: i % 2 ? '#3e9a3a' : '#4aab42' })),
				...[0, 1, 2].map((i) => ({ shape: 'ico' as const, matrix: at([0.62 + Math.cos(i * 2.1) * 0.15, 2.72, Math.sin(i * 2.1) * 0.15], 0.11), color: '#6b4a2b' }))
			];
		case 'banana':
			return [
				{ shape: 'trunk5', matrix: at([0, 0.6, 0], [0.13, 1.2, 0.13]), color: '#7a9a3a' },
				...[0, 1, 2, 3, 4].map((i) => ({ shape: 'box' as const, matrix: leaf([0, 1.25, 0], [1.1, 0.03, 0.42], (i / 5) * Math.PI * 2 + v, 0.45, 0.5), color: i % 2 ? '#4caf3c' : '#5cc04a' }))
			];
		case 'fern':
			return [0, 1, 2, 3, 4, 5].map((i) => ({ shape: 'box' as const, matrix: leaf([0, 0.1, 0], [0.75, 0.02, 0.2], (i / 6) * Math.PI * 2, 0.55, 0.36), color: i % 2 ? '#3f9a46' : '#4aa851' }));
		case 'flower':
			return [
				{ shape: 'dodeca', matrix: at([0, 0.1, 0], [0.2, 0.13, 0.2]), color: '#4f9440' },
				...[0, 1, 2, 3].map((i) => ({ shape: 'ico' as const, matrix: at([Math.cos(i * 1.7) * 0.13, 0.22 + (i % 2) * 0.08, Math.sin(i * 1.7) * 0.12], 0.08), color: FLOWER_COLORS[(v + (i === 3 ? 1 : 0)) % 4] }))
			];
		case 'cypress':
			return [
				{ shape: 'trunk6', matrix: at([0, 0.8, 0], [0.2, 1.6, 0.2]), color: '#7a6a52' },
				{ shape: 'cone6', matrix: at([0, 0.2, 0], [0.42, 0.4, 0.42]), color: '#7a6a52' },
				{ shape: 'dodeca', matrix: at([0, 2.2, 0], [0.85, 0.5, 0.85]), color: '#5d7a3a' },
				{ shape: 'dodeca', matrix: at([0, 2.85, 0], [0.55, 0.45, 0.55]), color: '#6b8a42' }
			];
		case 'stump':
			return [
				{ shape: 'trunk6', matrix: at([0, 0.2, 0], [0.3, 0.4, 0.3]), color: '#7a5a3a' },
				{ shape: 'column8', matrix: at([0, 0.41, 0], [0.29, 0.02, 0.29]), color: '#c8a878' }
			];
		case 'dunegrass':
			return [0, 1, 2, 3, 4].map((i) => ({
				shape: 'stem3' as const,
				matrix: at([Math.cos(i * 1.3) * 0.12, 0.25, Math.sin(i * 1.3) * 0.12], [0.025, 0.55, 0.025], [Math.sin(i * 2.1) * 0.3, 0, Math.cos(i * 2.1) * 0.3]),
				color: i % 2 ? '#b8b070' : '#9fae5c'
			}));
		case 'iceblock':
			return [
				{ shape: 'box', matrix: at([0, 0.27, 0], [0.9, 0.55, 0.7], [0.08, 0, 0.06]), color: '#dff1fb' },
				{ shape: 'box', matrix: at([0.15, 0.6, 0.05], [0.5, 0.35, 0.45], [0, 0.4, 0.1]), color: '#cfe9f7' }
			];
		default:
			return [];
	}
}

/** Repère d'un élément dans le monde (certains types gardent leurs propres règles de placement). */
function base(d: Decor, landY: number): Matrix4 {
	const q = new Quaternion();
	switch (d.kind) {
		case 'rock':
			return new Matrix4().compose(new Vector3(d.x, 0.2, d.z), q.setFromAxisAngle(UP, d.rot), new Vector3(d.s * 0.9, d.s * 0.35, d.s * 0.9));
		case 'iceberg':
			return new Matrix4().compose(new Vector3(d.x, 0.4, d.z), q.setFromAxisAngle(UP, d.rot), new Vector3(d.s, d.s * 0.45, d.s * 0.85));
		case 'mountain':
			return new Matrix4().compose(new Vector3(d.x, landY, d.z), q.setFromAxisAngle(UP, d.rot), new Vector3(d.s, d.s, d.s));
		case 'lily':
			return new Matrix4().compose(new Vector3(d.x, 0.05, d.z), q.setFromAxisAngle(UP, d.rot), new Vector3(d.s, d.s, d.s));
		case 'reed':
			return new Matrix4().compose(new Vector3(d.x, landY - 0.1, d.z), q.setFromAxisAngle(UP, d.rot), new Vector3(d.s, d.s, d.s));
		case 'house':
		case 'pine':
		case 'snow':
			// Comme avant : ces éléments ne tournent pas (les maisons font face à la rivière).
			return new Matrix4().compose(new Vector3(d.x, landY, d.z), q, new Vector3(d.s, d.s, d.s));
		default:
			return new Matrix4().compose(new Vector3(d.x, landY, d.z), q.setFromAxisAngle(UP, d.rot), new Vector3(d.s, d.s, d.s));
	}
}
const UP = new Vector3(0, 1, 0);

/** Formes des types qui ne passent pas par `parts` (rochers, icebergs, montagnes : un seul polyèdre). */
function ownParts(d: Decor): Part[] {
	switch (d.kind) {
		case 'rock':
			return [{ shape: 'dodeca', matrix: new Matrix4(), color: '#7d8288' }];
		case 'iceberg':
			return [{ shape: 'dodeca', matrix: new Matrix4(), color: '#f2f8fc' }];
		case 'mountain':
			return [
				{ shape: 'cone7', matrix: at([0, 0.6, 0], [1, 1.2, 1]), color: '#7d8a7a' },
				{ shape: 'cone7', matrix: at([0, 1.02, 0], [0.3, 0.36, 0.3]), color: '#f4f6f7' }
			];
		default:
			return parts(d);
	}
}

/** Petite variation de teinte propre à chaque élément, pour que deux voisins ne soient jamais identiques. */
function shade(d: Decor): number {
	const h = Math.sin(d.x * 12.9898 + d.z * 78.233) * 43758.5453;
	return 0.92 + (h - Math.floor(h)) * 0.16;
}

/** Octets par sommet : position (12), couleur (12), souplesse (4). */
export const BYTES_PER_VERTEX = 28;

/** Nombre de sommets que prendra cette liste d'éléments une fois fusionnée. */
export function vertexCount(decor: Decor[]): number {
	let n = 0;
	for (const d of decor) for (const p of ownParts(d)) n += SHAPES[p.shape].length / 3;
	return n;
}

/** Fusionne des éléments immobiles en un seul maillage (positions + couleurs). */
export function buildDecorGeometry(decor: Decor[], landY: number): BufferGeometry {
	const count = vertexCount(decor);
	const position = new Float32Array(count * 3);
	const color = new Float32Array(count * 3);
	const sway = new Float32Array(count);
	const v = new Vector3();
	const local = new Vector3();
	const c = new Color();
	const m = new Matrix4();
	let o = 0;
	for (const d of decor) {
		const root = base(d, landY);
		const k = shade(d);
		const flex = FLEX[d.kind] ?? 0;
		const height = DECOR_HEIGHT[d.kind] ?? 1;
		for (const part of ownParts(d)) {
			m.multiplyMatrices(root, part.matrix);
			c.set(part.color).multiplyScalar(k);
			const src = SHAPES[part.shape];
			for (let i = 0; i < src.length; i += 3) {
				v.set(src[i], src[i + 1], src[i + 2]).applyMatrix4(m);
				if (flex) {
					local.set(src[i], src[i + 1], src[i + 2]).applyMatrix4(part.matrix);
					sway[o / 3] = flex * Math.pow(Math.min(1.2, Math.max(0, local.y / height)), 1.5);
				}
				position[o] = v.x;
				position[o + 1] = v.y;
				position[o + 2] = v.z;
				color[o] = c.r;
				color[o + 1] = c.g;
				color[o + 2] = c.b;
				o += 3;
			}
		}
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new BufferAttribute(position, 3));
	geometry.setAttribute('color', new BufferAttribute(color, 3));
	geometry.setAttribute('sway', new BufferAttribute(sway, 1));
	// Pas de normales : la matière en facettes (flatShading) les calcule elle-même, un tiers de mémoire en moins.
	geometry.computeBoundingSphere();
	return geometry;
}
