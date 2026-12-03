import { Vector3, type Camera, type OrthographicCamera } from 'three';

/**
 * Zone couverte par les ombres du soleil : exactement ce que voit la caméra.
 * On projette des points du bord de l'écran sur le sol (y = 0), on les ramène
 * dans le repère du soleil, et on prend le rectangle qui les contient (plus une
 * marge). Renvoie [gauche, droite, bas, haut] pour la caméra d'ombre, arrondis
 * au mètre pour ne pas la recalculer pour des miettes.
 *
 * `light` doit déjà être placée et orientée (position du soleil, regard vers sa cible).
 */
export const SHADOW_MARGIN = 6;
/** Au-delà, la brume cache tout : inutile d'y calculer des ombres. */
export const SHADOW_MAX_DISTANCE = 90;

/** Points du bord de l'écran (coordonnées normalisées) : coins et milieux des bords. */
const EDGE: [number, number][] = [
	[-1, -1],
	[0, -1],
	[1, -1],
	[1, 0],
	[1, 1],
	[0, 1],
	[-1, 1],
	[-1, 0]
];

const eye = new Vector3();
const ray = new Vector3();
const point = new Vector3();

/** Point du sol vu à travers ce point de l'écran (ou à la limite de la brume). */
export function groundPoint(view: Camera, ndcX: number, ndcY: number, target = new Vector3()): Vector3 {
	eye.setFromMatrixPosition(view.matrixWorld);
	ray.set(ndcX, ndcY, 0.5).unproject(view).sub(eye).normalize();
	const distance = ray.y < -0.01 ? Math.min(-eye.y / ray.y, SHADOW_MAX_DISTANCE) : SHADOW_MAX_DISTANCE;
	return target.copy(eye).addScaledVector(ray, distance);
}

export function shadowBounds(view: Camera, light: OrthographicCamera, margin = SHADOW_MARGIN): [number, number, number, number] {
	view.updateMatrixWorld();
	light.updateMatrixWorld();
	let left = Infinity;
	let right = -Infinity;
	let bottom = Infinity;
	let top = -Infinity;
	for (const [x, y] of EDGE) {
		groundPoint(view, x, y, point).applyMatrix4(light.matrixWorldInverse);
		left = Math.min(left, point.x);
		right = Math.max(right, point.x);
		bottom = Math.min(bottom, point.y);
		top = Math.max(top, point.y);
	}
	return [Math.floor(left - margin), Math.ceil(right + margin), Math.floor(bottom - margin), Math.ceil(top + margin)];
}
