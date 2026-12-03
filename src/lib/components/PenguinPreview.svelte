<script lang="ts">
	import { Canvas, T } from '@threlte/core';
	import PenguinStand from './PenguinStand.svelte';
	import type { Outfit } from '$lib/game/wardrobe';

	/** Aperçu 3D du pingouin habillé, pour l'onglet Habits de l'inventaire. */
	let { outfit }: { outfit: Outfit } = $props();
</script>

<div class="preview">
	<Canvas dpr={[1, 2]}>
		<T.PerspectiveCamera makeDefault position={[0, 0.5, 3.9]} fov={30} oncreate={(c) => c.lookAt(0, 0.02, 0)} />
		<T.AmbientLight intensity={1.2} />
		<T.DirectionalLight position={[1.5, 2.5, 2.5]} intensity={2} />
		<T.DirectionalLight position={[-2, 0.8, -1]} intensity={0.6} color="#bfe3f0" />
		<PenguinStand {outfit} />
	</Canvas>
</div>

<style>
	.preview {
		width: 100%;
		height: 100%;
		pointer-events: none;
	}
</style>
