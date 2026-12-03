import { describe, expect, it } from 'vitest';
import {
	VEGETATION,
	VEGETATION_KINDS,
	buildDecor,
	cameraSide,
	chunkDecor,
	chunksAround,
	decorHeight,
	densityAt,
	maxHeightAt,
	nearestWater,
	shorePalette,
	type DecorKind
} from './decor';
import { PORTS, TOWN, isWater, zonesAt } from './map';
import { ZONE_IDS, type ZoneId } from './data';

describe('decor', () => {
	const decor = buildDecor();
	const plants = decor.filter((d) => VEGETATION_KINDS.includes(d.kind));

	it('is the same at every build', () => {
		expect(buildDecor()).toEqual(decor);
	});

	it('never puts plants or buildings in the water (only water lilies)', () => {
		for (const d of decor) {
			if ([...VEGETATION_KINDS, 'house', 'hut', 'penguin'].includes(d.kind)) expect(isWater(d), `${d.kind} ${d.x},${d.z}`).toBe(false);
			if (d.kind === 'lily') expect(isWater(d)).toBe(true);
		}
	});

	it('has a town, mountains and a few hundred trees, including a forest in the east', () => {
		// La ville de départ est la ville des castors, dessinée à part (village.ts).
		expect(decor.filter((d) => d.kind === 'house')).toHaveLength(0);
		expect(decor.filter((d) => d.kind === 'mountain')).toHaveLength(6);
		expect(decor.filter((d) => (d.kind === 'tree' || d.kind === 'pine') && d.x > 240 && d.z < 100).length).toBeGreaterThan(40);
		expect(decor.filter((d) => d.kind === 'lily').length).toBeGreaterThan(30);
		expect(decor.filter((d) => d.kind === 'deadtree').length).toBeGreaterThan(5);
		expect(decor.filter((d) => d.kind === 'penguin')).toHaveLength(9);
		expect(plants.length).toBeGreaterThan(2000);
		expect(plants.length).toBeLessThan(5000);
	});

	it('only a small part is drawn around the boat', () => {
		const { chunks, always } = chunkDecor(decor);
		const near = chunksAround(200, 150).flatMap((key) => chunks.get(key) ?? []);
		expect(near.length + always.length).toBeLessThan(decor.length / 4);
	});
});

describe('la caméra voit toujours le bateau', () => {
	it('la berge sud de la rivière est côté caméra, la berge nord non', () => {
		// La rivière passe vers z = 59 en x = 80 (8 unités de large).
		expect(cameraSide({ x: 80, z: 65 })).toBe(true);
		expect(cameraSide({ x: 80, z: 53 })).toBe(false);
		expect(maxHeightAt({ x: 80, z: 65 })).toBe(VEGETATION.lowMax);
		expect(maxHeightAt({ x: 80, z: 53 })).toBe(Infinity);
	});

	it('aucune plante plus haute que permis sur une berge côté caméra', () => {
		for (const d of buildDecor()) {
			if (!VEGETATION_KINDS.includes(d.kind)) continue;
			expect(decorHeight(d), `${d.kind} ${d.x.toFixed(1)},${d.z.toFixed(1)}`).toBeLessThanOrEqual(maxHeightAt(d) + 1e-9);
		}
	});

	it('sur la berge côté caméra de la rivière, seulement des buissons', () => {
		const tall = new Set<DecorKind>(['oak', 'tree', 'pine', 'poplar', 'birch', 'willow', 'coconut', 'palm', 'banana', 'cypress', 'deadtree']);
		const southBank = buildDecor().filter((d) => d.x > 40 && d.x < 140 && cameraSide(d) && nearestWater(d, 6)?.zone === 'riviere');
		expect(southBank.length).toBeGreaterThan(30);
		for (const d of southBank) expect(tall.has(d.kind), d.kind).toBe(false);
	});
});

describe('végétation des rives', () => {
	const decor = buildDecor();
	const plants = decor.filter((d) => VEGETATION_KINDS.includes(d.kind));

	it('rien sur les pontons, leurs accès et le chemin jusqu\'au bateau', () => {
		for (const d of plants) {
			for (const port of Object.values(PORTS)) {
				expect(Math.hypot(d.x - port.dock.x, d.z - port.dock.z), `${d.kind} près du port ${port.zone}`).toBeGreaterThanOrEqual(VEGETATION.portClearance);
			}
		}
	});

	it('rien sur les maisons, paillotes, phare et manchots', () => {
		const buildings = decor.filter((d) => ['house', 'hut', 'lighthouse', 'penguin'].includes(d.kind));
		for (const d of plants) {
			for (const b of buildings) expect(Math.hypot(d.x - b.x, d.z - b.z), `${d.kind} sur ${b.kind}`).toBeGreaterThan(1.5);
		}
	});

	it('chaque zone a ses nouvelles plantes', () => {
		const byZone = Object.fromEntries(ZONE_IDS.map((z) => [z, new Set<DecorKind>()])) as Record<ZoneId, Set<DecorKind>>;
		for (const d of plants) {
			const water = nearestWater(d, VEGETATION.shore);
			if (water) byZone[shorePalette(d, water.zone)].add(d.kind);
		}
		const expected: Record<ZoneId, DecorKind[]> = {
			riviere: ['oak', 'boxwood', 'bush', 'reed'],
			lac: ['poplar', 'birch', 'reed', 'bush'],
			fleuve: ['willow', 'bush'],
			mer: ['coconut', 'dunegrass'],
			marecage: ['cypress', 'deadtree', 'stump', 'reed'],
			ocean: [],
			tropiques: ['banana', 'fern', 'flower', 'palm', 'coconut'],
			pole: ['iceblock']
		};
		for (const zone of ZONE_IDS) for (const kind of expected[zone]) expect(byZone[zone].has(kind), `${kind} en ${zone}`).toBe(true);
	});

	it('la ville a des massifs de fleurs et des buissons', () => {
		const town = plants.filter((d) => d.x >= TOWN.min.x && d.x <= TOWN.max.x && d.z >= TOWN.min.z && d.z <= TOWN.max.z);
		expect(town.filter((d) => d.kind === 'flower').length).toBeGreaterThan(10);
		expect(town.every((d) => decorHeight(d) <= VEGETATION.lowMax)).toBe(true);
	});

	it('nearestWater donne la zone de l\'eau la plus proche', () => {
		expect(nearestWater({ x: 80, z: 65 }, 14)?.zone).toBe('riviere');
		expect(zonesAt({ x: 80, z: 59 })).toContain('riviere');
		expect(nearestWater({ x: 80, z: 59 }, 14)?.distance).toBe(0);
	});
});

describe('densité près du bord', () => {
	it('la densité baisse en s\'éloignant de l\'eau', () => {
		expect(densityAt(1)).toBe(1);
		expect(densityAt(6)).toBeLessThan(1);
		expect(densityAt(10)).toBeLessThan(densityAt(6));
		expect(densityAt(40)).toBe(VEGETATION.falloff.at(-1)![1]);
	});

	it('la plupart des plantes des rives sont serrées au bord de l\'eau', () => {
		const shore = buildDecor()
			.filter((d) => VEGETATION_KINDS.includes(d.kind))
			.map((d) => nearestWater(d, VEGETATION.shore))
			.filter((w) => w !== null);
		const close = shore.filter((w) => w!.distance < 6).length;
		expect(close / shore.length).toBeGreaterThan(0.7);
	});
});
