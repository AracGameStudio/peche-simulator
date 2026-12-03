import { MOORING, type ZoneId } from './data';
import { DOCKS } from './docks';
import { hullBox, type Ship } from './hull';
import { boxesOverlap } from './hull';
import { MAPS } from './world';

/**
 * Amarrage : un petit automate.
 *
 *   libre ──(s'amarrer)──▶ approche ──▶ attache ──▶ amarré ──(larguer)──▶ largage ──▶ libre
 *
 * - approche : le bateau glisse jusqu'à sa place le long du ponton ;
 * - attache : les cordes volent jusqu'aux bittes et se tendent ;
 * - amarré : le bateau ne bouge plus ; c'est le seul état où le port est utilisable ;
 * - largage : les cordes reviennent à bord, puis on est libre.
 *
 * Tout est pur : `stepMooring` avance le temps, `mooringShip` et `ropeAmount`
 * disent où est le bateau et où en sont les cordes. Téléporté, on arrive déjà amarré.
 */

export type MooringPhase = 'free' | 'approach' | 'tying' | 'moored' | 'untying';

export interface MooringState {
	phase: MooringPhase;
	/** Ponton (zone du port) auquel on est, ou va être, amarré. */
	dock: ZoneId | null;
	/** Secondes depuis le début de la phase. */
	t: number;
	/** Position du bateau au moment de lancer l'approche. */
	from: Ship | null;
	/** Place du bateau amarré (le long de la tête du ponton, proue d'un côté ou de l'autre). */
	at: Ship | null;
	/** Point de passage au large (approche en deux temps : on recule, on pivote, on vient se coller). */
	via: Ship | null;
}

export const FREE: MooringState = { phase: 'free', dock: null, t: 0, from: null, at: null, via: null };

/** Déjà amarré à un ponton (après une téléportation ou au chargement), à sa place ou à `ship`. */
export function mooredAt(dock: ZoneId, ship?: Ship): MooringState {
	return { phase: 'moored', dock, t: 0, from: null, at: ship ? { ...ship } : { ...DOCKS[dock].mooring }, via: null };
}

/**
 * Place d'amarrage pour un bateau qui arrive avec ce cap : on s'amarre proue d'un
 * côté ou de l'autre, selon ce qui demande le moins de virage.
 */
export function berthFor(dock: ZoneId, heading: number): Ship {
	const place = DOCKS[dock].mooring;
	const flipped = place.heading + Math.PI;
	const turn = (h: number) => Math.abs(wrap(h - heading));
	return { ...place, heading: wrap(turn(flipped) < turn(place.heading) ? flipped : place.heading) };
}

/** Le bateau est-il à sa place d'amarrage (dans un sens ou dans l'autre) ? */
export function atBerth(ship: Ship, dock: ZoneId): boolean {
	const place = DOCKS[dock].mooring;
	const sameLine = Math.abs(Math.sin(ship.heading - place.heading)) < 1e-3;
	return Math.hypot(ship.x - place.x, ship.z - place.z) < 1e-3 && sameLine;
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (x: number) => x * x * (3 - 2 * x);

/** Trajet d'approche : direct si possible, sinon en passant par un point au large. */
interface Approach {
	at: Ship;
	via: Ship | null;
}

/** Position le long du trajet d'approche, `k` de 0 (départ) à 1 (amarré). */
function along(from: Ship, plan: Approach, k: number): Ship {
	if (!plan.via) return interpolate(from, plan.at, k);
	// Premier temps : on s'écarte du ponton, et on ne pivote qu'une fois un peu dégagé.
	if (k < 0.55) {
		const s = k / 0.55;
		const p = interpolate(from, plan.via, s);
		return { ...p, heading: from.heading + wrap(plan.via.heading - from.heading) * Math.max(0, (s - 0.35) / 0.65) };
	}
	// Second temps : on glisse de côté jusqu'à la tête du ponton.
	return interpolate(plan.via, plan.at, (k - 0.55) / 0.45);
}

function planApproach(ship: Ship, zone: ZoneId): Approach | null {
	const dock = DOCKS[zone];
	const { length } = MAPS[zone].hull;
	const at = berthFor(zone, ship.heading);
	const clear = (plan: Approach) => {
		for (let k = 0.05; k < 0.97; k += 0.05) {
			const step = along(ship, plan, k);
			if (dock.boxes.some((box) => boxesOverlap(hullBox(step, zone), box))) return false;
		}
		return true;
	};
	const direct = { at, via: null };
	if (clear(direct)) return direct;
	// Au large de la place d'amarrage, dans l'axe du ponton.
	const out = length / 2 + 1;
	const via = { x: at.x + dock.dir.x * out, z: at.z + dock.dir.z * out, heading: at.heading };
	const around = { at, via };
	return clear(around) ? around : null;
}

/**
 * Ponton où l'on peut s'amarrer depuis cette position : celui de la zone où l'on
 * navigue, si sa place est à portée et si le bateau peut y aller sans traverser
 * le ponton (directement, ou en reculant d'abord vers le large). Sinon null.
 */
export function dockInReach(ship: Ship, zone: ZoneId): ZoneId | null {
	const dock = DOCKS[zone];
	const { length } = MAPS[zone].hull;
	const distance = Math.hypot(ship.x - dock.mooring.x, ship.z - dock.mooring.z);
	if (distance > MOORING.range + length / 2) return null;
	return planApproach(ship, zone) ? zone : null;
}

function interpolate(a: Ship, b: Ship, k: number): Ship {
	return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, heading: a.heading + wrap(b.heading - a.heading) * k };
}

/** Lance l'amarrage (si un ponton est à portée). */
export function startMooring(state: MooringState, ship: Ship, zone: ZoneId): MooringState {
	if (state.phase !== 'free') return state;
	const plan = dockInReach(ship, zone) ? planApproach(ship, zone) : null;
	return plan ? { phase: 'approach', dock: zone, t: 0, from: { ...ship }, at: plan.at, via: plan.via } : state;
}

/** Larguer les amarres (seulement quand on est amarré). */
export function startUnmooring(state: MooringState): MooringState {
	return state.phase === 'moored' ? { ...state, phase: 'untying', t: 0 } : state;
}

/** Fait avancer le temps : passe d'une phase à la suivante. */
export function stepMooring(state: MooringState, delta: number): MooringState {
	if (state.phase === 'free' || state.phase === 'moored') return state;
	const t = state.t + delta;
	// L'approche en deux temps (recul puis accostage) prend un peu plus longtemps.
	if (state.phase === 'approach' && t >= MOORING.approachTime * (state.via ? 1.6 : 1)) return { ...state, phase: 'tying', t: 0 };
	if (state.phase === 'tying' && t >= MOORING.tieTime) return { ...state, phase: 'moored', t: 0 };
	if (state.phase === 'untying' && t >= MOORING.untieTime) return FREE;
	return { ...state, t };
}

/** Position du bateau imposée par l'amarrage (null quand il est libre de naviguer). */
export function mooringShip(state: MooringState): Ship | null {
	if (state.phase === 'free' || !state.dock) return null;
	const target = state.at ?? DOCKS[state.dock].mooring;
	if (state.phase === 'approach' && state.from) {
		const k = smooth(Math.min(1, state.t / (MOORING.approachTime * (state.via ? 1.6 : 1))));
		return along(state.from, { at: target, via: state.via }, k);
	}
	return { ...target };
}

/**
 * Où en sont les cordes, de 0 (à bord) à 1 (attachées et tendues).
 * Pendant l'attache elles volent vers les bittes ; au largage elles reviennent.
 */
export function ropeAmount(state: MooringState): number {
	switch (state.phase) {
		case 'tying':
			return Math.min(1, state.t / MOORING.tieTime);
		case 'moored':
			return 1;
		case 'untying':
			return Math.max(0, 1 - state.t / MOORING.untieTime);
		default:
			return 0;
	}
}

/** Le bateau ne se pilote pas pendant l'amarrage, ni amarré. */
export function holdsShip(state: MooringState): boolean {
	return state.phase !== 'free';
}

/** Le port n'est utilisable qu'amarré. */
export function portOpenAt(state: MooringState): ZoneId | null {
	return state.phase === 'moored' ? state.dock : null;
}
