import { describe, expect, it } from 'vitest';
import { buildDecor, chunkDecor, type Decor, type DecorKind } from '$lib/game/decor';
import { ANIMATED_KINDS, BYTES_PER_VERTEX, buildDecorGeometry, vertexCount } from './decorMeshes';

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

	it('les plantes se balancent par le haut, les maisons et le pied des arbres restent fixes', () => {
		const oak: Decor = { kind: 'oak', x: 10, z: 20, s: 1, rot: 0, v: 0 };
		const house: Decor = { kind: 'house', x: 30, z: 20, s: 1, rot: 0, v: 0 };
		const g = buildDecorGeometry([oak, house], 0.45);
		const pos = g.getAttribute('position');
		const sway = g.getAttribute('sway');
		let top = 0;
		for (let i = 0; i < pos.count; i++) {
			if (pos.getX(i) > 25) expect(sway.getX(i)).toBe(0);
			else if (pos.getY(i) < 0.5) expect(sway.getX(i)).toBeLessThan(0.02);
			else top = Math.max(top, sway.getX(i));
		}
		expect(top).toBeGreaterThan(0.2);
		g.dispose();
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
		expect((vertexCount(still) * BYTES_PER_VERTEX) / 1e6).toBeLessThan(30);
	});
});
