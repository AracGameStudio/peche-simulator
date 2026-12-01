import { describe, expect, it } from 'vitest';
import { acquireFishGeometry, buildFishGeometry, cachedFishGeometries, releaseFishGeometry } from './fishGeometry';
import { SPECIES } from '$lib/game/species';

describe('fish geometry', () => {
	it('builds a small, finite low poly mesh for every species', () => {
		let most = 0;
		for (const species of SPECIES) {
			const { body, tail } = buildFishGeometry(species);
			for (const geometry of [body, tail]) {
				const position = geometry.getAttribute('position');
				const color = geometry.getAttribute('color');
				expect(position.count).toBeGreaterThan(0);
				expect(color.count).toBe(position.count);
				for (const v of position.array) if (!Number.isFinite(v)) throw new Error(`${species.name}: NaN dans la géométrie`);
				for (const v of color.array) if (!(v >= 0 && v <= 1.2)) throw new Error(`${species.name}: couleur hors limites`);
			}
			most = Math.max(most, (body.getAttribute('position').count + tail.getAttribute('position').count) / 3);
			body.dispose();
			tail.dispose();
		}
		// Low poly : quelques centaines de triangles au plus par poisson.
		expect(most).toBeLessThan(600);
	});

	it('fits in a total length of about 1', () => {
		for (const species of SPECIES) {
			const { body, tail, tailX } = buildFishGeometry(species);
			body.computeBoundingBox();
			tail.computeBoundingBox();
			const min = Math.min(body.boundingBox!.min.x, tail.boundingBox!.min.x + tailX);
			const max = body.boundingBox!.max.x;
			expect(max - min).toBeGreaterThan(0.9);
			expect(max - min).toBeLessThan(1.1);
		}
	});

	it('shares one geometry per species and frees it when nobody shows it anymore', () => {
		const [a] = SPECIES;
		const first = acquireFishGeometry(a);
		const second = acquireFishGeometry(a);
		expect(second).toBe(first);
		releaseFishGeometry(a.id);
		expect(cachedFishGeometries()).toContain(a.id);
		releaseFishGeometry(a.id);
		expect(cachedFishGeometries()).not.toContain(a.id);
	});
});
