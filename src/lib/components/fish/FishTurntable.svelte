<script lang="ts">
	import { T, useTask } from '@threlte/core';
	import type { Snippet } from 'svelte';

	/** Fait tourner doucement son contenu de profil, avec un petit balancement vertical. */
	let { turn = true, tilt = 0.12, children }: { turn?: boolean; tilt?: number; children: Snippet } = $props();

	let time = $state(0);
	useTask((delta) => {
		time += delta;
	});
	// On reste surtout de profil (le côté gauche, face à la caméra), avec une lente oscillation.
	const yaw = $derived(turn ? -0.35 + Math.sin(time * 0.6) * 0.55 : -0.35);
</script>

<T.Group rotation.y={yaw} rotation.x={tilt} position.y={Math.sin(time * 1.4) * 0.02}>
	{@render children()}
</T.Group>
