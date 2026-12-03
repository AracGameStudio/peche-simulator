import { describe, expect, it } from 'vitest';
import { PORTS, REGIONS, contains, pickZone, portNear, zonesAt, type Vec2 } from './map';
import { shipFits } from './navigation';
import { WORLD_SCALE, ZONE_IDS, boatCanEnter, type ZoneId } from './data';

/** Un point du dessin de la carte (en pixels) converti en unités de jeu. */
const px = (x: number, y: number): Vec2 => ({ x: x * WORLD_SCALE, z: y * WORLD_SCALE });
const everywhere = () => true;

/** Points régulièrement espacés le long d'une ligne brisée (en pixels du dessin). */
function along(points: [number, number][], stepPx = 3): { at: Vec2; heading: number }[] {
	const result: { at: Vec2; heading: number }[] = [];
	for (let i = 1; i < points.length; i++) {
		const [x0, y0] = points[i - 1];
		const [x1, y1] = points[i];
		const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / stepPx));
		const heading = Math.atan2(-(y1 - y0), x1 - x0);
		for (let k = 0; k < n; k++) result.push({ at: px(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n), heading });
	}
	return result;
}

describe('map', () => {
	it('has water for every zone', () => {
		for (const zone of ZONE_IDS) expect(REGIONS.some((r) => r.zone === zone)).toBe(true);
	});

	it('finds the right zone in the middle of each area, and land elsewhere', () => {
		expect(zonesAt(px(395, 50))).toEqual(['lac']);
		expect(zonesAt(px(160, 118))).toEqual(['riviere']);
		expect(zonesAt(px(400, 180))).toEqual(['fleuve']);
		expect(zonesAt(px(400, 350))).toEqual(['mer']);
		expect(zonesAt(px(100, 540))).toEqual(['ocean']);
		expect(zonesAt(px(720, 250))).toEqual(['marecage']);
		expect(zonesAt(px(450, 480))).toEqual(['tropiques']);
		expect(zonesAt(px(400, 620))).toEqual(['pole']);
		expect(zonesAt(px(80, 50))).toEqual([]); // la ville de départ
		expect(zonesAt(px(175, 103))).toEqual([]); // l'ancien lac
		expect(zonesAt(px(728, 108))).toEqual([]); // l'ancienne rivière à l'est du fleuve
		expect(zonesAt(px(400, 20))).toEqual(['lac']); // le haut du fleuve est devenu le lac
		expect(zonesAt(px(585, 522))).toEqual([]); // l'île
		expect(zonesAt(px(400, 670))).toEqual([]); // la banquise
		expect(zonesAt(px(-10, 300))).toEqual([]); // hors de la carte
	});

	it('follows the order of progression: the river flows into the lake, the lake feeds the fleuve', () => {
		expect(zonesAt(px(330, 80))).toEqual(['riviere', 'lac']);
		expect(zonesAt(px(400, 100))).toEqual(['lac', 'fleuve']);
		// La rivière ne touche plus le fleuve.
		for (const { at } of along([[8, 121], [90, 114], [160, 118], [230, 110], [290, 96], [335, 78]])) {
			expect(zonesAt(at)).not.toContain('fleuve');
		}
	});

	it('every port berth is in the water of its zone, with room for its boat', () => {
		for (const zone of ZONE_IDS) {
			const port = PORTS[zone];
			expect(zonesAt(port.berth)).toEqual([zone]);
			expect(shipFits({ ...port.berth, heading: port.heading }, zone, everywhere)).toBe(true);
		}
	});

	it('a rowing boat can follow the whole river, from the town to the lake', () => {
		const canEnter = (z: ZoneId) => boatCanEnter(0, z);
		const river = REGIONS.find((r) => r.zone === 'riviere')!.shape;
		if (river.kind !== 'river') throw new Error('river shape expected');
		const path: [number, number][] = river.points.map((q) => [q.x / WORLD_SCALE, q.z / WORLD_SCALE]);
		path[0] = [14, 120]; // la barque reste dans la carte
		for (const { at, heading } of along(path)) {
			expect(shipFits({ ...at, heading }, 'riviere', canEnter)).toBe(true);
		}
	});

	it('connects the lake to the fleuve, the fleuve to the sea, the sea to the ocean and to the marsh', () => {
		for (const { at } of along([[400, 60], [400, 180]])) expect(zonesAt(at).length).toBeGreaterThan(0);
		for (const { at } of along([[400, 180], [400, 330]])) expect(zonesAt(at).length).toBeGreaterThan(0);
		for (const { at } of along([[100, 300], [100, 520]])) expect(zonesAt(at).length).toBeGreaterThan(0);
		for (const { at } of along([[560, 320], [700, 320]])) expect(zonesAt(at).length).toBeGreaterThan(0);
		expect(zonesAt(px(700, 320))).toContain('marecage');
		for (const { at } of along([[100, 520], [100, 615]])) expect(zonesAt(at).length).toBeGreaterThan(0);
	});

	it('the reef closes the marsh except on the west side', () => {
		// Vers le sud, un rocher bloque le passage ; à l'ouest, l'eau est libre.
		expect(along([[700, 330], [700, 400]], 1).some(({ at }) => zonesAt(at).length === 0)).toBe(true);
		expect(along([[560, 320], [700, 320]], 1).every(({ at }) => zonesAt(at).length > 0)).toBe(true);
	});
});

describe('pickZone', () => {
	it('keeps the current zone while its water overlaps the next one', () => {
		expect(pickZone('fleuve', ['riviere', 'fleuve'], everywhere)).toBe('fleuve');
		expect(pickZone('riviere', ['riviere', 'fleuve'], everywhere)).toBe('riviere');
	});

	it('switches to the first zone you are allowed in once you leave yours', () => {
		expect(pickZone('riviere', ['fleuve'], everywhere)).toBe('fleuve');
		expect(pickZone('riviere', ['fleuve'], () => false)).toBeNull();
	});
});

describe('portNear', () => {
	it('finds a port only close to its berth', () => {
		expect(portNear(PORTS.lac.berth, 5)?.zone).toBe('lac');
		expect(portNear(px(400, 350), 5)).toBeNull();
	});
});

describe('contains', () => {
	it('handles each shape', () => {
		expect(contains({ kind: 'circle', center: { x: 0, z: 0 }, r: 1 }, { x: 0.5, z: 0.5 })).toBe(true);
		expect(contains({ kind: 'ellipse', center: { x: 0, z: 0 }, rx: 2, rz: 1 }, { x: 1.9, z: 0 })).toBe(true);
		expect(contains({ kind: 'ellipse', center: { x: 0, z: 0 }, rx: 2, rz: 1 }, { x: 0, z: 1.1 })).toBe(false);
		expect(contains({ kind: 'river', points: [{ x: 0, z: 0 }, { x: 10, z: 0 }], width: 2 }, { x: 5, z: 0.9 })).toBe(true);
	});
});
