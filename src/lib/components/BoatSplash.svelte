<script lang="ts">
	import { T, useTask } from '@threlte/core';

	/** Gerbe d'écume quand le bateau se transforme : un anneau qui s'élargit et s'efface. */
	let { size }: { size: number } = $props();

	const DURATION = 0.9;
	let t = $state(0);
	useTask((delta) => {
		if (t < DURATION) t = Math.min(DURATION, t + delta);
	});
	const progress = $derived(t / DURATION);
</script>

{#if progress < 1}
	<T.Mesh position.y={0.1} rotation.x={-Math.PI / 2} scale={(size / 2) * (0.6 + progress * 0.9)}>
		<T.RingGeometry args={[0.85, 1, 32]} />
		<T.MeshBasicMaterial color="#ffffff" transparent opacity={0.8 * (1 - progress)} depthWrite={false} />
	</T.Mesh>
	{#each [0, 1, 2, 3, 4, 5, 6, 7] as i (i)}
		{@const a = (i / 8) * Math.PI * 2}
		<T.Mesh position={[Math.cos(a) * size * 0.4, 0.2 + Math.sin(progress * Math.PI) * 1.2, Math.sin(a) * size * 0.25]} scale={0.25 * (1 - progress)}>
			<T.SphereGeometry args={[1, 6, 4]} />
			<T.MeshBasicMaterial color="#eef8ff" transparent opacity={1 - progress} />
		</T.Mesh>
	{/each}
{/if}
