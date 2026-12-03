import { describe, expect, it } from 'vitest';
import { OrthographicCamera, PerspectiveCamera, Vector3 } from 'three';
import { MAPS } from '$lib/game/world';
import { ZONE_IDS } from '$lib/game/data';
import { groundPoint, shadowBounds } from './shadowFit';

/** Caméra et soleil placés comme dans Scene.svelte, bateau en (x, z). */
function setup(zone: (typeof ZONE_IDS)[number], aspect: number, x = 100, z = 80) {
	const map = MAPS[zone];
	const view = new PerspectiveCamera(45, aspect, 0.1, 400);
	view.position.set(x, map.camera.height, z + map.camera.back);
	view.lookAt(x, map.hull.height, z);
	view.updateMatrixWorld();
	const light = new OrthographicCamera();
	light.position.set(x + 10, 20, z + 8);
	light.lookAt(x, 0, z);
	light.updateMatrixWorld();
	return { view, light };
}

describe('zone des ombres', () => {
	it('couvre tout le sol visible, pour chaque bateau et chaque format d\'écran', () => {
		for (const zone of ZONE_IDS) {
			for (const aspect of [1.6, 2.4, 0.6]) {
				const { view, light } = setup(zone, aspect);
				const [left, right, bottom, top] = shadowBounds(view, light, 0);
				// Un quadrillage de points de l'écran : tous doivent tomber dans la zone d'ombre.
				for (let i = 0; i <= 10; i++) {
					for (let j = 0; j <= 10; j++) {
						const p = groundPoint(view, -1 + i / 5, -1 + j / 5, new Vector3()).applyMatrix4(light.matrixWorldInverse);
						expect(p.x, `${zone} ${aspect}`).toBeGreaterThanOrEqual(left - 1e-6);
						expect(p.x).toBeLessThanOrEqual(right + 1e-6);
						expect(p.y).toBeGreaterThanOrEqual(bottom - 1e-6);
						expect(p.y).toBeLessThanOrEqual(top + 1e-6);
					}
				}
			}
		}
	});

	it('grandit avec la caméra : le cargo voit plus loin que l\'ancienne zone fixe de ±14', () => {
		const barque = shadowBounds(...(Object.values(setup('riviere', 1.6)) as [PerspectiveCamera, OrthographicCamera]));
		const cargo = shadowBounds(...(Object.values(setup('mer', 1.6)) as [PerspectiveCamera, OrthographicCamera]));
		const size = ([l, r, b, t]: number[]) => (r - l) * (t - b);
		expect(size(cargo)).toBeGreaterThan(size(barque));
		expect(cargo[1] - cargo[0]).toBeGreaterThan(28);
	});

	it('ne dépend pas de la position du bateau (pas de recalcul en naviguant)', () => {
		const a = setup('ocean', 1.6, 50, 50);
		const b = setup('ocean', 1.6, 300, 200);
		expect(shadowBounds(a.view, a.light)).toEqual(shadowBounds(b.view, b.light));
	});
});
