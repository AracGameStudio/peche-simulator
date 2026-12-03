import { describe, expect, it } from 'vitest';
import { buildDecor, chunkDecor, chunksAround } from './decor';
import { isWater } from './map';

describe('decor', () => {
	const decor = buildDecor();

	it('is the same at every build', () => {
		expect(buildDecor()).toEqual(decor);
	});

	it('never puts trees, reeds or houses in the water', () => {
		for (const d of decor) {
			if (['tree', 'pine', 'palm', 'reed', 'house', 'snow', 'deadtree', 'hut', 'penguin'].includes(d.kind)) expect(isWater(d)).toBe(false);
			if (d.kind === 'lily') expect(isWater(d)).toBe(true);
		}
	});

	it('has a town, mountains and a few hundred trees, including a forest in the east', () => {
		expect(decor.filter((d) => d.kind === 'house')).toHaveLength(12);
		expect(decor.filter((d) => d.kind === 'mountain')).toHaveLength(6);
		expect(decor.filter((d) => (d.kind === 'tree' || d.kind === 'pine') && d.x > 240 && d.z < 100).length).toBeGreaterThan(40);
		expect(decor.filter((d) => d.kind === 'lily').length).toBeGreaterThan(30);
		expect(decor.filter((d) => d.kind === 'deadtree').length).toBeGreaterThan(5);
		expect(decor.filter((d) => d.kind === 'penguin')).toHaveLength(9);
		const trees = decor.filter((d) => d.kind === 'tree' || d.kind === 'pine').length;
		expect(trees).toBeGreaterThan(150);
		expect(trees).toBeLessThan(1500);
	});

	it('only a small part is drawn around the boat', () => {
		const { chunks, always } = chunkDecor(decor);
		const near = chunksAround(200, 150).flatMap((key) => chunks.get(key) ?? []);
		expect(near.length + always.length).toBeLessThan(decor.length);
	});
});
