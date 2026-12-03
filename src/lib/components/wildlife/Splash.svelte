<script lang="ts">
	import { T } from '@threlte/core';

	/** Ronds dans l'eau et gouttes, `age` de 0 (contact) à 1 (effacé). */
	let { x, z, age, size }: { x: number; z: number; age: number; size: number } = $props();
</script>

<T.Mesh position={[x, 0.08, z]} rotation.x={-Math.PI / 2} scale={size * (0.3 + age)}>
	<T.RingGeometry args={[0.5, 0.68, 18]} />
	<T.MeshBasicMaterial color="#ffffff" transparent opacity={0.8 * (1 - age)} depthWrite={false} />
</T.Mesh>
{#each [0, 1, 2, 3, 4] as i (i)}
	{@const a = (i / 5) * Math.PI * 2}
	<T.Mesh
		position={[x + Math.cos(a) * size * 0.4 * age, Math.max(0, size * (1.2 * age - 1.6 * age * age)), z + Math.sin(a) * size * 0.4 * age]}
		scale={size * 0.08 * (1 - age * 0.6)}
	>
		<T.SphereGeometry args={[1, 5, 4]} />
		<T.MeshBasicMaterial color="#eef8ff" transparent opacity={1 - age} depthWrite={false} />
	</T.Mesh>
{/each}
