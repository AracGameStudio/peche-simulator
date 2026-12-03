<script lang="ts">
	import { Canvas, T } from '@threlte/core';
	import type { Species } from '$lib/game/species';
	import { archetypeOf, relativeSize } from '$lib/game/fishModel';
	import FishMesh from './FishMesh.svelte';
	import FishTurntable from './FishTurntable.svelte';

	/**
	 * Fenêtre 3D qui montre un seul poisson, en grand, qui nage sur place en
	 * tournant doucement. Le poisson remplit le cadre ; `lengthCm` (taille de
	 * cette prise) le grandit ou le rapetisse par rapport à l'adulte typique.
	 * Un seul canvas : garder ce composant monté et changer `species` plutôt
	 * que d'en recréer un à chaque poisson. `runic` montre la version runique.
	 */
	let {
		species,
		lengthCm,
		silhouette = false,
		runic = false,
		turn = true
	}: { species: Species | null; lengthCm?: number; silhouette?: boolean; runic?: boolean; turn?: boolean } = $props();

	/** Les raies sont à plat : on les penche pour voir leur disque. */
	const tilt = $derived(species && archetypeOf(species.look) === 'raie' ? 0.85 : 0.12);
	const size = $derived(species ? relativeSize(lengthCm ?? species.reference.length, species.reference.length) : 1);
</script>

<div class="viewer">
	<Canvas dpr={[1, 2]}>
		<T.PerspectiveCamera makeDefault position={[0, 0.2, 1.3]} fov={30} oncreate={(c) => c.lookAt(0, 0, 0)} />
		<T.AmbientLight intensity={1.1} />
		<T.DirectionalLight position={[1.5, 2.5, 2]} intensity={2.2} />
		<T.DirectionalLight position={[-2, 0.5, -1]} intensity={0.6} color="#bfe3f0" />
		{#if species}
			<FishTurntable {turn} {tilt}>
				<FishMesh {species} length={0.82 * size} {silhouette} {runic} />
			</FishTurntable>
		{/if}
	</Canvas>
</div>

<style>
	.viewer {
		width: 100%;
		height: 100%;
		pointer-events: none;
	}
</style>
