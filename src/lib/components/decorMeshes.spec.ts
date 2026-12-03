import { describe, expect, it } from 'vitest';
import { buildDecor, chunkDecor, type Decor, type DecorKind } from '$lib/game/decor';
import { ANIMATED_KINDS, buildDecorGeometry, vertexCount } from './decorMeshes';

describe('décor fusionné', () => {
	const decor = buildDecor();
	const still = decor.filter((d) => !ANIMATED_KINDS.includes(d.kind));

	it('chaque type immobile a une forme', () => {
		const kinds = new Set<DecorKind>(still.map((d) => d.kind));
		for (const kind of kinds) {
			const sample = still.find((d) => d.kind === kind)!;
			expect(vertexCount([sample]), kind).toBeGreaterThan(0);
		}
	});

	it('un carré = un seul maillage avec positions et couleurs, sans normales', () => {
		const { chunks } = chunkDecor(still);
		const [, tile] = [...chunks.entries()].sort((a, b) => b[1].length - a[1].length)[0];
		const geometry = buildDecorGeometry(tile, 0.45);
		expect(geometry.getAttribute('position').count).toBe(vertexCount(tile));
		expect(geometry.getAttribute('color').count).toBe(vertexCount(tile));
		expect(geometry.getAttribute('normal')).toBeUndefined();
		expect(geometry.boundingSphere?.radius).toBeGreaterThan(0);
		geometry.dispose();
	});

	it('les éléments posés sur la terre partent du sol', () => {
		const oak: Decor = { kind: 'oak', x: 10, z: 20, s: 1, rot: 0, v: 0 };
		const geometry = buildDecorGeometry([oak], 0.45);
		geometry.computeBoundingBox();
		expect(geometry.boundingBox!.min.y).toBeCloseTo(0.45, 1);
		expect(geometry.boundingBox!.max.y).toBeGreaterThan(2.5);
		geometry.dispose();
	});

	it('mémoire raisonnable pour tout le monde', () => {
		// Positions et couleurs : 24 octets par sommet.
		expect((vertexCount(still) * 24) / 1e6).toBeLessThan(25);
	});
});
