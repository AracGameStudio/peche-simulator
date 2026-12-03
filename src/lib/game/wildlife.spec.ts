import { describe, expect, it } from 'vitest';
import { WILDLIFE, animalPose, buildWildlife, type Animal, type AnimalKind } from './wildlife';
import { ICE, ICEBERGS, contains, isWater, zonesAt } from './map';
import { nearestWater, shorePalette } from './decor';
import { AMBIENCE, blendAmbience } from './ambience';
import { ZONE_IDS } from './data';

const animals = buildWildlife();
const of = (kind: AnimalKind) => animals.filter((a) => a.kind === kind);
/** Poses sur une minute, toutes les 0,25 s. */
const poses = (a: Animal) => Array.from({ length: 240 }, (_, i) => animalPose(a, i * 0.25));
const onIceberg = (q: { x: number; z: number }) => ICEBERGS.some((s) => contains(s, q));

describe('animaux', () => {
	it('sont les mêmes à chaque partie', () => {
		expect(buildWildlife()).toEqual(animals);
	});

	it('il y en a de chaque espèce', () => {
		expect(of('crab')).toHaveLength(WILDLIFE.crab);
		expect(of('squirrel')).toHaveLength(WILDLIFE.squirrel);
		expect(of('kingfisher')).toHaveLength(WILDLIFE.kingfisher);
		expect(of('lizard')).toHaveLength(WILDLIFE.lizard);
		expect(of('whale')).toHaveLength(WILDLIFE.whale);
		expect(of('dolphin')).toHaveLength(WILDLIFE.dolphinPods * WILDLIFE.dolphinsPerPod);
		expect(of('polarbear')).toHaveLength(WILDLIFE.polarbear);
	});

	it('les crabes restent sur les plages de la mer, de l\'océan et des tropiques', () => {
		for (const crab of of('crab')) {
			for (const p of poses(crab)) {
				expect(isWater(p)).toBe(false);
				const w = nearestWater(p, 3.5);
				expect(w).not.toBeNull();
				expect(['mer', 'ocean', 'tropiques']).toContain(shorePalette(p, w!.zone));
			}
		}
	});

	it('les lézards rouges restent au marais, sur la terre', () => {
		for (const lizard of of('lizard')) {
			for (const p of poses(lizard)) {
				expect(isWater(p)).toBe(false);
				expect(shorePalette(p, nearestWater(p, 7)!.zone)).toBe('marecage');
			}
		}
	});

	it('les écureuils restent sur la terre, au bord de la rivière, du lac ou du fleuve, et grimpent aux arbres', () => {
		for (const squirrel of of('squirrel')) {
			const ps = poses(squirrel);
			for (const p of ps) expect(isWater(p)).toBe(false);
			expect(['riviere', 'lac', 'fleuve']).toContain(squirrel.zone);
			expect(Math.max(...ps.map((p) => p.y))).toBeGreaterThan(squirrel.ground + 1);
		}
	});

	it('les martins-pêcheurs plongent dans l\'eau et reviennent sur leur perchoir', () => {
		for (const bird of of('kingfisher')) {
			const [perch, dive] = bird.path;
			expect(isWater(perch)).toBe(false);
			expect(zonesAt(dive).some((z) => ['riviere', 'lac', 'fleuve'].includes(z))).toBe(true);
			const ps = poses(bird);
			expect(ps.some((p) => !p.visible && p.y < 0)).toBe(true);
			expect(ps.some((p) => p.x === perch.x && p.z === perch.z && p.y === bird.ground)).toBe(true);
		}
	});

	it('baleines et dauphins sont toujours dans l\'eau quand on les voit', () => {
		for (const a of [...of('whale'), ...of('dolphin')]) {
			const ps = poses(a);
			expect(ps.some((p) => p.visible)).toBe(true);
			for (const p of ps) if (p.visible) expect(isWater(p), `${a.kind} ${p.x},${p.z}`).toBe(true);
		}
		expect(of('whale').every((w) => w.zone === 'ocean')).toBe(true);
	});

	it('les baleines soufflent et montrent leur queue', () => {
		const ps = Array.from({ length: 300 }, (_, i) => animalPose(of('whale')[0], i * 0.1));
		expect(Math.max(...ps.map((p) => p.spout))).toBeGreaterThan(0.9);
		expect(Math.max(...ps.map((p) => p.tail))).toBeGreaterThan(0.9);
	});

	it('les ours polaires restent sur la glace (icebergs ou banquise)', () => {
		const bears = of('polarbear');
		expect(bears.filter((b) => b.center).length).toBeGreaterThan(3);
		for (const bear of bears) for (const p of poses(bear)) expect(onIceberg(p) || contains(ICE, p)).toBe(true);
	});
});

describe('ambiance', () => {
	it('chaque zone a ses effets', () => {
		expect(AMBIENCE.pole.snow).toBe(1);
		expect(AMBIENCE.riviere.leaves).toBeGreaterThan(0.5);
		expect(AMBIENCE.lac.leaves).toBeGreaterThan(0.5);
		expect(AMBIENCE.ocean.whitecaps).toBeGreaterThan(AMBIENCE.mer.whitecaps);
		expect(AMBIENCE.ocean.wind).toBeGreaterThan(AMBIENCE.marecage.wind);
		for (const zone of ZONE_IDS) for (const v of Object.values(AMBIENCE[zone])) expect(v).toBeGreaterThanOrEqual(0);
		// Pas de neige ailleurs qu'au pôle, pas de feuilles en pleine mer.
		expect(ZONE_IDS.filter((z) => AMBIENCE[z].snow > 0)).toEqual(['pole']);
		expect(AMBIENCE.ocean.leaves).toBe(0);
	});

	it('passe en douceur d\'une zone à l\'autre', () => {
		const half = blendAmbience(AMBIENCE.riviere, AMBIENCE.pole, 0.5);
		expect(half.snow).toBeCloseTo(0.5);
		expect(blendAmbience(AMBIENCE.riviere, AMBIENCE.pole, 1)).toEqual(AMBIENCE.pole);
	});
});
