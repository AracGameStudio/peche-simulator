import { AgXToneMapping, AmbientLight, DirectionalLight, Group, Mesh, PerspectiveCamera, Scene, SRGBColorSpace, WebGLRenderer } from 'three';
import { archetypeOf } from '$lib/game/fishModel';
import type { Species } from '$lib/game/species';
import { FISH_MATERIAL, acquireFishGeometry, releaseFishGeometry } from './fishGeometry';

/**
 * Vignettes des poissons pour les listes (carnet, labo) : chaque espèce est
 * rendue une seule fois en image par un unique moteur 3D partagé, puis
 * l'image est gardée en mémoire. La liste n'affiche que des <img> : elle
 * défile aussi vite qu'avant, sans un canvas 3D par poisson.
 *
 * Les rendus sont faits quelques-uns par image (pour ne pas figer
 * l'interface), et le moteur est libéré dès qu'il n'a plus rien à faire.
 */

export const THUMB_WIDTH = 192;
export const THUMB_HEIGHT = 116;
/** Vignettes rendues par image d'animation. */
const PER_FRAME = 4;
/** Le moteur est libéré après ce délai sans nouvelle demande. */
const IDLE_DISPOSE_MS = 4000;

const images = new Map<string, string>();
const waiting = new Map<string, { species: Species; resolve: ((url: string) => void)[] }>();

let renderer: WebGLRenderer | null = null;
let scene: Scene;
let camera: PerspectiveCamera;
let pumping = false;
let idleTimer: ReturnType<typeof setTimeout> | undefined;

function setup(): WebGLRenderer {
	const r = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
	r.setPixelRatio(Math.min(globalThis.devicePixelRatio ?? 1, 2));
	r.setSize(THUMB_WIDTH, THUMB_HEIGHT, false);
	// Même rendu des couleurs que les scènes Threlte du jeu.
	r.toneMapping = AgXToneMapping;
	r.outputColorSpace = SRGBColorSpace;
	scene = new Scene();
	scene.add(new AmbientLight('#ffffff', 1.1));
	const sun = new DirectionalLight('#ffffff', 2.2);
	sun.position.set(1.5, 2.5, 2);
	const rim = new DirectionalLight('#bfe3f0', 0.6);
	rim.position.set(-2, 0.5, -1);
	scene.add(sun, rim);
	camera = new PerspectiveCamera(30, THUMB_WIDTH / THUMB_HEIGHT, 0.1, 20);
	camera.position.set(0, 0.18, 1.28);
	camera.lookAt(0, 0, 0);
	return r;
}

function render(species: Species): string {
	renderer ??= setup();
	const geometry = acquireFishGeometry(species);
	const fish = new Group();
	const tail = new Mesh(geometry.tail, FISH_MATERIAL);
	tail.position.x = geometry.tailX;
	tail.rotation.y = 0.2; // queue légèrement de biais, comme en pleine nage
	fish.add(new Mesh(geometry.body, FISH_MATERIAL), tail);
	fish.scale.setScalar(0.95);
	fish.rotation.set(archetypeOf(species.look) === 'raie' ? 0.85 : 0.12, -0.35, 0);
	scene.add(fish);
	renderer.render(scene, camera);
	const url = renderer.domElement.toDataURL('image/png');
	scene.remove(fish);
	releaseFishGeometry(species.id);
	return url;
}

function dispose() {
	if (!renderer) return;
	renderer.dispose();
	renderer.forceContextLoss();
	renderer = null;
}

function pump() {
	let done = 0;
	for (const [id, job] of waiting) {
		if (done++ >= PER_FRAME) break;
		waiting.delete(id);
		let url = '';
		try {
			url = render(job.species);
		} catch {
			// Pas de WebGL : la vignette reste vide, le nom s'affiche quand même.
		}
		images.set(id, url);
		for (const resolve of job.resolve) resolve(url);
	}
	if (waiting.size > 0) {
		requestAnimationFrame(pump);
		return;
	}
	pumping = false;
	clearTimeout(idleTimer);
	idleTimer = setTimeout(dispose, IDLE_DISPOSE_MS);
}

/** Vignette déjà prête (ou undefined). */
export function cachedThumbnail(id: string): string | undefined {
	return images.get(id);
}

/** Vignette d'une espèce : immédiate si déjà rendue, sinon rendue dans les prochaines images. */
export function fishThumbnail(species: Species): Promise<string> {
	const ready = images.get(species.id);
	if (ready !== undefined) return Promise.resolve(ready);
	return new Promise((resolve) => {
		const job = waiting.get(species.id);
		if (job) job.resolve.push(resolve);
		else waiting.set(species.id, { species, resolve: [resolve] });
		clearTimeout(idleTimer);
		if (!pumping) {
			pumping = true;
			requestAnimationFrame(pump);
		}
	});
}
