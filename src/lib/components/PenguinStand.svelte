<script lang="ts">
	import { T, useTask } from '@threlte/core';
	import Penguin from './Penguin.svelte';
	import type { Outfit } from '$lib/game/wardrobe';

	/** Le pingouin sur son socle : il se tourne doucement d'un côté et de l'autre et agite un peu les nageoires. */
	let { outfit }: { outfit: Outfit } = $props();

	let time = $state(0);
	useTask((delta) => {
		time += delta;
	});
</script>

<T.Group rotation.y={Math.sin(time * 0.7) * 0.6} position.y={-0.62}>
	<Penguin {outfit} flipperLift={0.15 + Math.max(0, Math.sin(time * 1.3)) * 0.25} />
	<!-- Socle -->
	<T.Mesh position.y={-0.04}>
		<T.CylinderGeometry args={[0.55, 0.6, 0.08, 20]} />
		<T.MeshStandardMaterial color="#d9c9a3" flatShading />
	</T.Mesh>
</T.Group>
