<script lang="ts">
	import { T } from '@threlte/core';
	import type { Port } from '$lib/game/map';

	/** Un port : ponton en bois du rivage vers l'eau, lanterne et panneau. */
	let { port, landY }: { port: Port; landY: number } = $props();

	const dx = $derived(port.berth.x - port.dock.x);
	const dz = $derived(port.berth.z - port.dock.z);
	const distance = $derived(Math.hypot(dx, dz));
	/** Le ponton s'avance vers le bateau, sans le toucher. */
	const length = $derived(Math.max(3, distance * 0.6));
	const angle = $derived(Math.atan2(-dz, dx));
	/** Le ponton de l'océan flotte au large : pas de rivage. */
	const floating = $derived(port.zone === 'ocean');
</script>

<T.Group position={[port.dock.x, 0, port.dock.z]} rotation.y={angle}>
	{#if floating}
		<T.Mesh position={[length / 2, 0.25, 0]} castShadow receiveShadow>
			<T.BoxGeometry args={[length + 3, 0.3, 4]} />
			<T.MeshStandardMaterial color="#a0784a" flatShading />
		</T.Mesh>
		{#each [-1, 1] as side (side)}
			{#each [0, 1] as end (end)}
				<T.Mesh position={[end * length, 0.15, side * 2.2]}>
					<T.SphereGeometry args={[0.45, 8, 6]} />
					<T.MeshStandardMaterial color="#e67e22" flatShading />
				</T.Mesh>
			{/each}
		{/each}
	{:else}
		<!-- Planches du ponton, posées sur des pilotis. -->
		<T.Mesh position={[length / 2, landY + 0.05, 0]} castShadow receiveShadow>
			<T.BoxGeometry args={[length, 0.15, 1.6]} />
			<T.MeshStandardMaterial color="#a0784a" flatShading />
		</T.Mesh>
		{#each Array.from({ length: Math.floor(length / 2) + 1 }, (_, i) => i * 2) as x (x)}
			{#each [-1, 1] as side (side)}
				<T.Mesh position={[x, landY / 2 - 0.2, side * 0.7]}>
					<T.CylinderGeometry args={[0.1, 0.1, landY + 0.6, 5]} />
					<T.MeshStandardMaterial color="#6e4a26" flatShading />
				</T.Mesh>
			{/each}
		{/each}
	{/if}
	<!-- Lanterne au bout du ponton. -->
	<T.Group position={[length, floating ? 0.4 : landY, 0.6]}>
		<T.Mesh position.y={0.9}>
			<T.CylinderGeometry args={[0.06, 0.06, 1.8, 5]} />
			<T.MeshStandardMaterial color="#3a2a20" />
		</T.Mesh>
		<T.Mesh position.y={1.9}>
			<T.BoxGeometry args={[0.32, 0.4, 0.32]} />
			<T.MeshStandardMaterial color="#fff2a8" emissive="#ffc94a" emissiveIntensity={0.8} />
		</T.Mesh>
	</T.Group>
	<!-- Panneau du port, sur le rivage. -->
	<T.Group position={[0, floating ? 0.4 : landY, -1.4]}>
		<T.Mesh position.y={0.7}>
			<T.CylinderGeometry args={[0.07, 0.07, 1.4, 5]} />
			<T.MeshStandardMaterial color="#6e4a26" />
		</T.Mesh>
		<T.Mesh position.y={1.45} rotation.y={-angle}>
			<T.BoxGeometry args={[1.4, 0.6, 0.08]} />
			<T.MeshStandardMaterial color="#2f6f9a" flatShading />
		</T.Mesh>
		<T.Mesh position.y={1.45} rotation.y={-angle}>
			<T.TorusGeometry args={[0.16, 0.04, 4, 8]} />
			<T.MeshStandardMaterial color="#f5c518" />
		</T.Mesh>
	</T.Group>
</T.Group>
