import { CATCH_ANIMATION } from './data';
import type { Look, Pattern, Shape, Species } from './species';

/**
 * Paramètres des modèles 3D low poly des poissons, calculés à partir de ce
 * que species.ts dit de chaque espèce (forme, couleurs, motif, barbillons) et
 * de ses mensurations de référence. Aucune dépendance à la 3D : la création
 * des maillages est dans src/lib/components/fish/.
 *
 * Repère du modèle : le poisson regarde vers +x, le dos vers +y, le flanc
 * gauche vers +z. Sa longueur totale (queue et rostre compris) vaut 1 ;
 * il est centré en x = 0.
 */

/** Familles de silhouettes 3D. Chaque espèce en a une, avec ses variations. */
export const BODY_ARCHETYPES = ['fuselé', 'élancé', 'disque', 'plat', 'raie', 'anguille', 'rostre', 'requin', 'trapu'] as const;
export type BodyArchetype = (typeof BODY_ARCHETYPES)[number];

/** Archétype par défaut selon la forme de l'espèce (species.ts). */
export const ARCHETYPE_OF_SHAPE: Record<Shape, BodyArchetype> = {
	classique: 'fuselé',
	long: 'élancé',
	rond: 'disque',
	plat: 'plat',
	serpent: 'anguille',
	rostre: 'rostre',
	requin: 'requin',
	'grosse-tete': 'trapu'
};

export type TailKind = 'fourche' | 'ronde' | 'croissant' | 'pointe' | 'fouet';

export interface Fin {
	/** Début et fin de la nageoire le long du corps (0 = queue, 1 = tête). */
	from: number;
	to: number;
	/** Hauteur, en fraction de la longueur totale. */
	height: number;
}

export interface FishModel {
	archetype: BodyArchetype;
	/** Abscisses de la base de la queue et du bout du museau (sans le rostre). */
	tailX: number;
	headX: number;
	/** Demi-hauteur et demi-épaisseur maximales du corps. */
	height: number;
	width: number;
	/** Rayon du corps (0 à 1) à chaque anneau, de la queue vers la tête. */
	profile: number[];
	/** Côtés de chaque anneau : peu de facettes pour le style low poly. */
	sides: number;
	tail: { kind: TailKind; length: number; span: number };
	dorsal: Fin | null;
	/** Nageoire anale (sous le corps, vers la queue). */
	anal: Fin | null;
	/** Nageoires pectorales (sur les flancs, derrière la tête). */
	pectoral: { length: number; spread: number };
	/** Longueur du rostre (espadon, marlin, voilier, lépisosté). */
	snout: number;
	eye: { along: number; up: number; radius: number };
	whiskers: boolean;
	colors: { body: string; belly: string; fin: string; pattern: string };
	pattern: Pattern;
	/** Graine pour placer les taches toujours au même endroit. */
	seed: number;
}

interface ArchetypeBase {
	height: number;
	width: number;
	profile: number[];
	sides: number;
	tail: { kind: TailKind; length: number; span: number };
	dorsal: Fin | null;
	anal: Fin | null;
	pectoral: { length: number; spread: number };
	snout: number;
	eye: { along: number; up: number; radius: number };
}

/** Proportions de chaque archétype (avant les variations propres à l'espèce). */
export const ARCHETYPES: Record<BodyArchetype, ArchetypeBase> = {
	fuselé: {
		height: 0.13,
		width: 0.065,
		profile: [0.25, 0.55, 0.85, 1, 0.95, 0.75, 0.4],
		sides: 7,
		tail: { kind: 'fourche', length: 0.2, span: 0.16 },
		dorsal: { from: 0.4, to: 0.72, height: 0.08 },
		anal: { from: 0.25, to: 0.4, height: 0.05 },
		pectoral: { length: 0.08, spread: 0.6 },
		snout: 0,
		eye: { along: 0.86, up: 0.3, radius: 0.028 }
	},
	élancé: {
		height: 0.085,
		width: 0.055,
		profile: [0.35, 0.65, 0.9, 1, 1, 0.85, 0.5],
		sides: 7,
		tail: { kind: 'fourche', length: 0.15, span: 0.11 },
		dorsal: { from: 0.3, to: 0.48, height: 0.06 },
		anal: { from: 0.18, to: 0.32, height: 0.04 },
		pectoral: { length: 0.06, spread: 0.5 },
		snout: 0,
		eye: { along: 0.9, up: 0.3, radius: 0.022 }
	},
	disque: {
		height: 0.24,
		width: 0.06,
		profile: [0.3, 0.7, 0.95, 1, 0.95, 0.7, 0.35],
		sides: 7,
		tail: { kind: 'fourche', length: 0.16, span: 0.17 },
		dorsal: { from: 0.25, to: 0.65, height: 0.12 },
		anal: { from: 0.2, to: 0.5, height: 0.1 },
		pectoral: { length: 0.07, spread: 0.6 },
		snout: 0,
		eye: { along: 0.82, up: 0.3, radius: 0.035 }
	},
	plat: {
		height: 0.22,
		width: 0.03,
		profile: [0.3, 0.75, 0.95, 1, 0.95, 0.75, 0.4],
		sides: 6,
		tail: { kind: 'ronde', length: 0.14, span: 0.12 },
		dorsal: { from: 0.12, to: 0.9, height: 0.05 },
		anal: { from: 0.12, to: 0.75, height: 0.05 },
		pectoral: { length: 0.05, spread: 0.4 },
		snout: 0,
		eye: { along: 0.85, up: 0.45, radius: 0.026 }
	},
	raie: {
		height: 0.035,
		width: 0.32,
		profile: [0.15, 0.55, 0.9, 1, 0.9, 0.6, 0.25],
		sides: 6,
		tail: { kind: 'fouet', length: 0.32, span: 0.015 },
		dorsal: null,
		anal: null,
		pectoral: { length: 0, spread: 0 },
		snout: 0,
		eye: { along: 0.85, up: 0.6, radius: 0.02 }
	},
	anguille: {
		height: 0.04,
		width: 0.035,
		profile: [0.45, 0.7, 0.85, 0.95, 1, 1, 1, 0.95, 0.85, 0.55],
		sides: 6,
		tail: { kind: 'pointe', length: 0.06, span: 0.05 },
		dorsal: { from: 0.05, to: 0.7, height: 0.025 },
		anal: { from: 0.05, to: 0.5, height: 0.02 },
		pectoral: { length: 0.03, spread: 0.5 },
		snout: 0,
		eye: { along: 0.93, up: 0.35, radius: 0.012 }
	},
	rostre: {
		height: 0.11,
		width: 0.06,
		profile: [0.25, 0.55, 0.85, 1, 0.95, 0.75, 0.45],
		sides: 7,
		tail: { kind: 'croissant', length: 0.16, span: 0.2 },
		dorsal: { from: 0.45, to: 0.85, height: 0.12 },
		anal: { from: 0.25, to: 0.35, height: 0.04 },
		pectoral: { length: 0.08, spread: 0.5 },
		snout: 0.22,
		eye: { along: 0.86, up: 0.3, radius: 0.022 }
	},
	requin: {
		height: 0.1,
		width: 0.075,
		profile: [0.25, 0.5, 0.8, 1, 1, 0.85, 0.5],
		sides: 7,
		tail: { kind: 'croissant', length: 0.2, span: 0.22 },
		dorsal: { from: 0.55, to: 0.7, height: 0.12 },
		anal: { from: 0.22, to: 0.3, height: 0.04 },
		pectoral: { length: 0.13, spread: 0.35 },
		snout: 0,
		eye: { along: 0.88, up: 0.25, radius: 0.016 }
	},
	trapu: {
		height: 0.15,
		width: 0.09,
		profile: [0.25, 0.5, 0.75, 0.9, 1, 1, 0.75],
		sides: 7,
		tail: { kind: 'ronde', length: 0.16, span: 0.13 },
		dorsal: { from: 0.35, to: 0.75, height: 0.07 },
		anal: { from: 0.25, to: 0.42, height: 0.05 },
		pectoral: { length: 0.09, spread: 0.65 },
		snout: 0,
		eye: { along: 0.8, up: 0.35, radius: 0.04 }
	}
};

function hashString(text: string): number {
	let h = 2166136261;
	for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
	return h >>> 0;
}

/** Petite variation fixe et propre à l'espèce, entre 1 - amount et 1 + amount. */
function jitter(seed: number, slot: number, amount: number): number {
	const v = ((seed >>> (slot * 4)) & 15) / 15;
	return 1 + (v * 2 - 1) * amount;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Archétype d'une espèce : celui de sa forme, sauf exception notée dans species.ts. */
export function archetypeOf(look: Look): BodyArchetype {
	return look.archetype ?? ARCHETYPE_OF_SHAPE[look.shape];
}

/**
 * Paramètres 3D d'une espèce. L'embonpoint (poids rapporté au cube de la
 * longueur de référence) rend les poissons lourds plus ronds et les fins plus
 * minces, sans changer d'archétype.
 */
export function fishModel(species: Pick<Species, 'id' | 'look' | 'reference'>): FishModel {
	const { look, reference } = species;
	const archetype = archetypeOf(look);
	const base = ARCHETYPES[archetype];
	const seed = hashString(species.id);

	const meters = reference.length / 100;
	const bulk = reference.weight / (meters * meters * meters);
	// Un poisson « moyen » pèse environ 12 kg pour 1 m³ de longueur au cube.
	const plump = clamp(Math.sqrt(bulk / 12), 0.8, 1.25);

	const tailLength = base.tail.length * jitter(seed, 0, 0.1);
	const snout = base.snout * jitter(seed, 1, 0.12);
	const tailX = -0.5 + tailLength;
	const headX = 0.5 - snout;

	return {
		archetype,
		tailX,
		headX,
		height: base.height * plump * jitter(seed, 2, 0.08),
		width: base.width * plump * jitter(seed, 3, 0.08),
		profile: base.profile,
		sides: base.sides,
		tail: { kind: base.tail.kind, length: tailLength, span: base.tail.span * jitter(seed, 4, 0.12) },
		dorsal: base.dorsal ? { ...base.dorsal, height: base.dorsal.height * jitter(seed, 5, 0.15) } : null,
		anal: base.anal,
		pectoral: base.pectoral,
		snout,
		eye: base.eye,
		whiskers: !!look.whiskers,
		colors: { body: look.body, belly: look.belly, fin: look.fin, pattern: look.patternColor },
		pattern: look.pattern,
		seed
	};
}

/**
 * Longueur affichée dans la scène (en unités de jeu) pour une longueur mesurée
 * en cm. Croissante : un poisson plus long paraît toujours plus long ; la
 * courbe est tassée pour qu'un gobie de 5 cm se voie et qu'un requin de 5 m
 * tienne au-dessus de la tête du pingouin.
 */
export const DISPLAY_MIN = 0.2;
export const DISPLAY_MAX = 2.6;
export function displayLength(lengthCm: number): number {
	return clamp(0.45 * Math.sqrt(Math.max(lengthCm, 1) / 30), DISPLAY_MIN, DISPLAY_MAX);
}

/**
 * Taille dans les vignettes et la fiche, où le poisson remplit le cadre :
 * on garde l'écart entre ce poisson-ci et l'adulte typique de son espèce.
 */
export function relativeSize(lengthCm: number, referenceCm: number): number {
	return clamp(lengthCm / referenceCm, 0.6, 1.4);
}

/**
 * Longueur du poisson présenté au-dessus du pingouin : celle de la scène,
 * bornée pour qu'un très grand poisson ne sorte pas de l'écran et qu'un très
 * petit reste visible.
 */
export function catchLength(lengthCm: number): number {
	return clamp(displayLength(lengthCm) * CATCH_ANIMATION.sizeFactor, CATCH_ANIMATION.minLength, CATCH_ANIMATION.maxLength);
}
