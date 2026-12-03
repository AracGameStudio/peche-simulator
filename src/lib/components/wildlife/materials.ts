import { MeshStandardMaterial } from 'three';

/**
 * Matières des animaux, partagées par couleur : trente crabes rouges utilisent
 * la même matière. Elles vivent aussi longtemps que le jeu (comme celle du décor).
 */
const solid = new Map<string, MeshStandardMaterial>();
export function mat(color: string): MeshStandardMaterial {
	let m = solid.get(color);
	if (!m) {
		m = new MeshStandardMaterial({ color, flatShading: true, roughness: 0.8 });
		solid.set(color, m);
	}
	return m;
}

