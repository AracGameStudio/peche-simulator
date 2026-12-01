import { describe, expect, it } from 'vitest';
import { BODY_ARCHETYPES, DISPLAY_MAX, DISPLAY_MIN, archetypeOf, displayLength, fishModel, relativeSize } from './fishModel';
import { SPECIES } from './species';

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

/** Toutes les valeurs numériques d'un objet, à n'importe quelle profondeur. */
function numbers(value: unknown, path = ''): [string, number][] {
	if (typeof value === 'number') return [[path, value]];
	if (Array.isArray(value)) return value.flatMap((v, i) => numbers(v, `${path}[${i}]`));
	if (value && typeof value === 'object') return Object.entries(value).flatMap(([k, v]) => numbers(v, `${path}.${k}`));
	return [];
}

describe('fishModel', () => {
	it('gives every species valid 3D parameters (no missing value, no NaN)', () => {
		for (const species of SPECIES) {
			const model = fishModel(species);
			for (const [path, n] of numbers(model)) {
				if (!Number.isFinite(n)) throw new Error(`${species.name}${path} = ${n}`);
			}
			expect(BODY_ARCHETYPES).toContain(model.archetype);
			for (const color of Object.values(model.colors)) expect(color).toMatch(HEX);
			expect(model.profile.length).toBeGreaterThanOrEqual(5);
			for (const r of model.profile) expect(r).toBeGreaterThan(0);
			expect(model.sides).toBeGreaterThanOrEqual(5);
		}
	});

	it('keeps the fish within a total length of 1, head toward +x', () => {
		for (const species of SPECIES) {
			const m = fishModel(species);
			expect(m.tailX).toBeGreaterThan(-0.5);
			expect(m.headX).toBeGreaterThan(m.tailX);
			expect(m.headX + m.snout).toBeCloseTo(0.5, 6);
			expect(m.tailX - m.tail.length).toBeCloseTo(-0.5, 6);
			expect(m.height).toBeGreaterThan(0);
			expect(m.width).toBeGreaterThan(0);
			expect(m.eye.radius).toBeGreaterThan(0);
			for (const fin of [m.dorsal, m.anal]) {
				if (!fin) continue;
				expect(fin.from).toBeGreaterThanOrEqual(0);
				expect(fin.to).toBeLessThanOrEqual(1);
				expect(fin.to).toBeGreaterThan(fin.from);
			}
		}
	});

	it('is the same at every call and differs between species of the same archetype', () => {
		const [a, b] = SPECIES.filter((s) => archetypeOf(s.look) === 'fuselé');
		expect(fishModel(a)).toEqual(fishModel(a));
		expect(fishModel(a).height).not.toBe(fishModel(b).height);
	});

	it('keeps the identity of each species: colors, pattern and barbels come from species.ts', () => {
		for (const species of SPECIES) {
			const m = fishModel(species);
			expect(m.colors.body).toBe(species.look.body);
			expect(m.colors.belly).toBe(species.look.belly);
			expect(m.pattern).toBe(species.look.pattern);
			expect(m.whiskers).toBe(!!species.look.whiskers);
		}
	});

	it('uses every archetype, with rays as flat discs and billfish with a snout', () => {
		const used = new Set(SPECIES.map((s) => archetypeOf(s.look)));
		for (const a of BODY_ARCHETYPES) expect(used.has(a)).toBe(true);
		expect(archetypeOf(SPECIES.find((s) => s.name === 'Raie manta')!.look)).toBe('raie');
		expect(fishModel(SPECIES.find((s) => s.name === 'Espadon')!).snout).toBeGreaterThan(0.1);
	});
});

describe('displayLength', () => {
	it('grows with the measured length, within bounds', () => {
		let previous = 0;
		for (const cm of [3, 7, 10, 20, 35, 60, 100, 200, 350, 500, 1000]) {
			const d = displayLength(cm);
			expect(d).toBeGreaterThanOrEqual(DISPLAY_MIN);
			expect(d).toBeLessThanOrEqual(DISPLAY_MAX);
			if (cm >= 10) expect(d).toBeGreaterThan(previous); // en dessous de 6 cm, tous à la taille minimale
			previous = d;
		}
	});

	it('keeps the ordering between every pair of species', () => {
		const sorted = [...SPECIES].sort((a, b) => a.reference.length - b.reference.length);
		for (let i = 1; i < sorted.length; i++) {
			expect(displayLength(sorted[i].reference.length)).toBeGreaterThanOrEqual(displayLength(sorted[i - 1].reference.length));
		}
	});
});

describe('relativeSize', () => {
	it('shows a big individual bigger than a small one of the same species', () => {
		expect(relativeSize(120, 100)).toBeGreaterThan(relativeSize(80, 100));
		expect(relativeSize(100, 100)).toBe(1);
	});
});
