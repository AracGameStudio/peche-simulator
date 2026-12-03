import { ZONE_IDS, type ZoneId } from './data';
import { PORTS, zonesAt, type Port, type Vec2 } from './map';
import { boxesOverlap as boxesTouch, hullBox, hullPoints, toWorld, type Box, type Ship } from './hull';
import { MAPS } from './world';
import { LAND_Y } from './decor';

/**
 * Les pontons des ports : leur forme exacte (collée à la côte), les rectangles
 * de collision, les bittes d'amarrage où l'on attache les cordes, et la place
 * du bateau amarré.
 *
 * Un ponton part du rivage (là où la ligne ponton → bateau quitte la terre),
 * avance dans l'eau et se termine par une tête plus large en T. Le bateau
 * s'amarre le long de cette tête, en travers du ponton : la longueur du ponton
 * est calculée pour que le bateau de la zone y tienne entièrement dans l'eau.
 *
 * Les pontons de la mer et de l'océan gardent leur forme d'origine (ponton sur
 * flotteurs au large pour l'océan) : seule leur collision et leurs bittes s'ajoutent.
 */

export const DOCK = {
	/** Largeur du ponton. */
	width: 1.6,
	/** Tête en T : profondeur (le long du ponton) et largeur. */
	headDepth: 1.4,
	headWidth: 3.6,
	/** Espace entre la tête du ponton et la coque du bateau amarré. */
	gap: 0.35,
	/** Le ponton s'enfonce un peu dans la terre pour ne jamais flotter devant la berge. */
	intoLand: 1.2,
	/** Marge autour de la coque amarrée : il faut de l'eau un peu au-delà. */
	clearance: 0.6
};

/** Ces pontons restent tels qu'ils étaient. */
const KEPT_AS_IS: ZoneId[] = ['mer', 'ocean'];

export interface Dock {
	zone: ZoneId;
	port: Port;
	/** Ponton sur flotteurs (océan) : dessiné à part. */
	floating: boolean;
	/** Ponton gardé dans sa forme d'origine (mer, océan). */
	legacy: boolean;
	/** Début du ponton (sur la terre) et direction vers le large (unitaire). */
	start: Vec2;
	dir: Vec2;
	/** Longueur totale, tête comprise. */
	length: number;
	/** Angle du ponton (rotation Y) : son axe x part du rivage vers le large. */
	angle: number;
	/** Rectangles de collision (le ponton, sa tête). */
	boxes: Box[];
	/** Bittes d'amarrage (deux, sur le bord de la tête côté bateau). */
	bollards: [Vec2, Vec2];
	/** Le bateau amarré. */
	mooring: Ship;
}

const unit = (a: Vec2, b: Vec2): Vec2 => {
	const d = Math.hypot(b.x - a.x, b.z - a.z) || 1;
	return { x: (b.x - a.x) / d, z: (b.z - a.z) / d };
};
const along = (p: Vec2, d: Vec2, k: number): Vec2 => ({ x: p.x + d.x * k, z: p.z + d.z * k });
const isWater = (q: Vec2) => zonesAt(q).length > 0;

/** Premier point d'eau sur la demi-droite (le rivage), en partant de `from`. */
function shoreAlong(from: Vec2, d: Vec2): Vec2 {
	if (isWater(from)) {
		// Le ponton d'origine commençait dans l'eau : on recule jusqu'à la terre.
		let k = 0;
		while (k < 40 && isWater(along(from, d, -k))) k += 0.1;
		return along(from, d, -k + 0.1);
	}
	let k = 0;
	while (k < 60 && !isWater(along(from, d, k))) k += 0.1;
	return along(from, d, k);
}

/** Le point de terre le plus proche (le point lui-même s'il est déjà sur la terre). */
function nearestLand(q: Vec2): Vec2 {
	if (!isWater(q)) return q;
	for (let r = 0.5; r < 60; r += 0.5) {
		for (let i = 0; i < 48; i++) {
			const a = (i / 48) * Math.PI * 2;
			const p = { x: q.x + Math.cos(a) * r, z: q.z + Math.sin(a) * r };
			if (!isWater(p)) return p;
		}
	}
	return q;
}

/** La coque tient-elle dans l'eau de la zone, avec un peu de marge ? */
function fitsWithMargin(ship: Ship, zone: ZoneId): boolean {
	const { length, width } = MAPS[zone].hull;
	const m = DOCK.clearance;
	const o = { x: ship.x, z: ship.z, angle: ship.heading };
	const points = [
		...hullPoints(ship, zone),
		toWorld(o, length / 2 + m, 0),
		toWorld(o, -length / 2 - m, 0),
		toWorld(o, length / 2, width / 2 + m),
		toWorld(o, length / 2, -width / 2 - m),
		toWorld(o, -length / 2, width / 2 + m),
		toWorld(o, -length / 2, -width / 2 - m),
		toWorld(o, 0, width / 2 + m),
		toWorld(o, 0, -width / 2 - m)
	];
	return points.every((p) => zonesAt(p).includes(zone));
}

/** Cap du bateau amarré : en travers du ponton, du côté de l'ancien cap du port. */
function crossHeading(dirAngle: number, preferred: number): number {
	const a = dirAngle + Math.PI / 2;
	const b = dirAngle - Math.PI / 2;
	const gap = (x: number) => Math.abs(Math.atan2(Math.sin(x - preferred), Math.cos(x - preferred)));
	return gap(a) <= gap(b) ? a : b;
}

function buildDock(zone: ZoneId): Dock {
	const port = PORTS[zone];
	const dir = unit(port.dock, port.berth);
	const angle = Math.atan2(-dir.z, dir.x);
	const hull = MAPS[zone].hull;

	if (KEPT_AS_IS.includes(zone)) {
		// Même forme qu'avant (Port.svelte) : ponton depuis `dock` sur 60 % de la distance au bateau.
		const distance = Math.hypot(port.berth.x - port.dock.x, port.berth.z - port.dock.z);
		const length = Math.max(3, distance * 0.6);
		const floating = zone === 'ocean';
		const width = floating ? 4 : DOCK.width;
		const extra = floating ? 3 : 0;
		const center = along(port.dock, dir, length / 2);
		const box: Box = { x: center.x, z: center.z, angle, halfLength: (length + extra) / 2, halfWidth: width / 2 };
		const end = along(port.dock, dir, length + extra / 2);
		// Le bateau s'amarre en travers, juste au bout du ponton (à sa place d'origine, celui de
		// l'océan chevauchait son ponton devenu solide, celui de la mer en était trop loin pour les cordes).
		const heading = crossHeading(angle, port.heading);
		const atEnd = along(end, dir, DOCK.gap + hull.width / 2);
		const mooring = { x: atEnd.x, z: atEnd.z, heading };
		return {
			zone,
			port,
			floating,
			legacy: true,
			start: port.dock,
			dir,
			length,
			angle,
			boxes: [box],
			bollards: bollardsFacing(end, angle, width, mooring),
			mooring
		};
	}

	// Le ponton part de la terre la plus proche du point prévu, en direction de la place du bateau.
	const land = nearestLand(port.dock);
	const pierDir = unit(land, port.berth);
	const shore = shoreAlong(land, pierDir);
	return pier(zone, port, shore, pierDir);
}

function pier(zone: ZoneId, port: Port, shore: Vec2, dir: Vec2): Dock {
	const angle = Math.atan2(-dir.z, dir.x);
	const hull = MAPS[zone].hull;
	const start = along(shore, dir, -DOCK.intoLand);
	const heading = crossHeading(angle, port.heading);
	// On allonge le ponton jusqu'à ce que le bateau de la zone tienne au bout, dans l'eau.
	let reach = 1.5;
	let mooring: Ship = { x: 0, z: 0, heading };
	for (; reach < 40; reach += 0.25) {
		const center = along(shore, dir, reach + DOCK.headDepth / 2 + DOCK.gap + hull.width / 2);
		mooring = { x: center.x, z: center.z, heading };
		if (fitsWithMargin(mooring, zone)) break;
	}
	const length = DOCK.intoLand + reach + DOCK.headDepth / 2;
	const pierCenter = along(start, dir, (DOCK.intoLand + reach) / 2);
	const headCenter = along(shore, dir, reach);
	const boxes: Box[] = [
		{ x: pierCenter.x, z: pierCenter.z, angle, halfLength: (DOCK.intoLand + reach) / 2, halfWidth: DOCK.width / 2 },
		{ x: headCenter.x, z: headCenter.z, angle, halfLength: DOCK.headDepth / 2, halfWidth: DOCK.headWidth / 2 }
	];
	const front = along(headCenter, dir, DOCK.headDepth / 2);
	return { zone, port, floating: false, legacy: false, start, dir, length, angle, boxes, bollards: bollardsFacing(front, angle, DOCK.headWidth, mooring), mooring };
}

/** Deux bittes sur le bord du ponton qui fait face au bateau, écartées le long de la coque. */
function bollardsFacing(edge: Vec2, angle: number, width: number, mooring: Ship): [Vec2, Vec2] {
	// Côté du ponton tourné vers le bateau : on recule de 0,25 vers l'intérieur du ponton.
	const toBoat = unit(edge, mooring);
	const inward = { x: -toBoat.x * 0.25, z: -toBoat.z * 0.25 };
	const across = { x: Math.sin(angle), z: Math.cos(angle) };
	const spread = Math.min(width / 2 - 0.3, 1.3);
	return [-1, 1].map((s) => ({ x: edge.x + inward.x + across.x * spread * s, z: edge.z + inward.z + across.z * spread * s })) as [Vec2, Vec2];
}

/** Hauteur des planches d'un ponton (le haut des bittes est 0,38 plus haut). */
export function dockDeckY(dock: Dock): number {
	return dock.floating ? 0.4 : LAND_Y + 0.12;
}

export const DOCKS: Record<ZoneId, Dock> = Object.fromEntries(ZONE_IDS.map((z) => [z, buildDock(z)])) as Record<ZoneId, Dock>;

/** Tous les rectangles de collision des pontons. */
export const DOCK_BOXES: Box[] = ZONE_IDS.flatMap((z) => DOCKS[z].boxes);

/** Le bateau amarré au ponton d'une zone. */
export function mooredShip(zone: ZoneId): Ship {
	return { ...DOCKS[zone].mooring };
}

/** La coque de ce bateau (dans cette zone) touche-t-elle un ponton ? */
export function hullOnDock(ship: Ship, zone: ZoneId): Box | null {
	const hull = hullBox(ship, zone);
	for (const box of DOCK_BOXES) {
		// Tri rapide : trop loin pour se toucher.
		if (Math.hypot(box.x - ship.x, box.z - ship.z) > box.halfLength + hull.halfLength + box.halfWidth + hull.halfWidth) continue;
		if (boxesTouch(hull, box)) return box;
	}
	return null;
}

