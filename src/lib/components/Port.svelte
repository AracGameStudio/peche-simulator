<script lang="ts">
	import { T } from '@threlte/core';
	import { DOCK, dockDeckY, type Dock } from '$lib/game/docks';

	/**
	 * Un port : ponton en bois collé au rivage, avec sa tête en T où l'on
	 * s'amarre (deux bittes d'amarrage), une lanterne et le panneau du port.
	 * Les pontons de la mer et de l'océan gardent leur forme d'origine (l'océan
	 * a un ponton flottant au large). La forme vient de docks.ts, qui sert aussi
	 * aux collisions : ce qu'on voit est ce qu'on heurte.
	 */
	let { dock, landY }: { dock: Dock; landY: number } = $props();

	const pier = $derived(dock.length - DOCK.headDepth / 2);
	/** Hauteur des planches : sur l'eau pour un ponton flottant, au niveau du sol sinon. */
	const deckY = $derived(dock.legacy && !dock.floating ? landY + 0.05 : dockDeckY(dock));
	/** Poteaux tous les 2 unités, sous les deux bords du ponton. */
	const piles = $derived(Array.from({ length: Math.floor(pier / 2) + 1 }, (_, i) => i * 2 + 0.6));
	/** Pour le ponton d'origine de la mer et de l'océan : même dessin qu'avant. */
	const legacyLength = $derived(dock.legacy ? dock.length : 0);
</script>

<T.Group position={[dock.start.x, 0, dock.start.z]} rotation.y={dock.angle}>
	{#if dock.floating}
		<!-- Ponton flottant de l'océan, sur des bouées orange. -->
		<T.Mesh position={[legacyLength / 2, 0.25, 0]} castShadow receiveShadow>
			<T.BoxGeometry args={[legacyLength + 3, 0.3, 4]} />
			<T.MeshStandardMaterial color="#a0784a" flatShading />
		</T.Mesh>
		{#each [-1, 1] as side (side)}
			{#each [0, 1] as end (end)}
				<T.Mesh position={[end * legacyLength, 0.15, side * 2.2]}>
					<T.SphereGeometry args={[0.45, 8, 6]} />
					<T.MeshStandardMaterial color="#e67e22" flatShading />
				</T.Mesh>
			{/each}
		{/each}
	{:else if dock.legacy}
		<!-- Ponton de la mer : comme avant. -->
		<T.Mesh position={[legacyLength / 2, landY + 0.05, 0]} castShadow receiveShadow>
			<T.BoxGeometry args={[legacyLength, 0.15, DOCK.width]} />
			<T.MeshStandardMaterial color="#a0784a" flatShading />
		</T.Mesh>
		{#each Array.from({ length: Math.floor(legacyLength / 2) + 1 }, (_, i) => i * 2) as x (x)}
			{#each [-1, 1] as side (side)}
				<T.Mesh position={[x, landY / 2 - 0.2, side * 0.7]}>
					<T.CylinderGeometry args={[0.1, 0.1, landY + 0.6, 5]} />
					<T.MeshStandardMaterial color="#6e4a26" flatShading />
				</T.Mesh>
			{/each}
		{/each}
	{:else}
		<!-- Planches du ponton, du rivage jusqu'à la tête. -->
		<T.Mesh position={[pier / 2, deckY, 0]} castShadow receiveShadow>
			<T.BoxGeometry args={[pier, 0.16, DOCK.width]} />
			<T.MeshStandardMaterial color="#a0784a" flatShading />
		</T.Mesh>
		<!-- Lattes plus sombres, pour qu'on voie les planches. -->
		{#each Array.from({ length: Math.max(1, Math.floor(pier / 0.6)) }, (_, i) => i * 0.6 + 0.3) as x (x)}
			<T.Mesh position={[x, deckY + 0.085, 0]}>
				<T.BoxGeometry args={[0.04, 0.01, DOCK.width - 0.05]} />
				<T.MeshStandardMaterial color="#7d5a35" />
			</T.Mesh>
		{/each}
		<!-- Tête en T : là où le bateau s'amarre. -->
		<T.Mesh position={[pier, deckY + 0.01, 0]} castShadow receiveShadow>
			<T.BoxGeometry args={[DOCK.headDepth, 0.18, DOCK.headWidth]} />
			<T.MeshStandardMaterial color="#9a7246" flatShading />
		</T.Mesh>
		{#each piles as x (x)}
			{#each [-1, 1] as side (side)}
				<T.Mesh position={[x, deckY / 2 - 0.25, side * (DOCK.width / 2 - 0.08)]}>
					<T.CylinderGeometry args={[0.1, 0.11, deckY + 0.6, 6]} />
					<T.MeshStandardMaterial color="#6e4a26" flatShading />
				</T.Mesh>
			{/each}
		{/each}
		{#each [-1, 1] as across (across)}
			{#each [-1, 1] as depth (depth)}
				<T.Mesh position={[pier + depth * (DOCK.headDepth / 2 - 0.12), deckY / 2 - 0.2, across * (DOCK.headWidth / 2 - 0.12)]}>
					<T.CylinderGeometry args={[0.12, 0.13, deckY + 0.75, 6]} />
					<T.MeshStandardMaterial color="#6e4a26" flatShading />
				</T.Mesh>
			{/each}
		{/each}
	{/if}

	<!-- Lanterne au bout du ponton. -->
	<T.Group position={[dock.legacy ? legacyLength : pier - DOCK.headDepth / 2 + 0.2, deckY, dock.legacy ? 0.6 : -(DOCK.headWidth / 2 - 0.25)]}>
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
	<T.Group position={[dock.legacy ? 0 : 0.4, dock.floating ? 0.4 : landY, -1.4]}>
		<T.Mesh position.y={0.7}>
			<T.CylinderGeometry args={[0.07, 0.07, 1.4, 5]} />
			<T.MeshStandardMaterial color="#6e4a26" />
		</T.Mesh>
		<T.Mesh position.y={1.45} rotation.y={-dock.angle}>
			<T.BoxGeometry args={[1.4, 0.6, 0.08]} />
			<T.MeshStandardMaterial color="#2f6f9a" flatShading />
		</T.Mesh>
		<T.Mesh position.y={1.45} rotation.y={-dock.angle}>
			<T.TorusGeometry args={[0.16, 0.04, 4, 8]} />
			<T.MeshStandardMaterial color="#f5c518" />
		</T.Mesh>
	</T.Group>
</T.Group>

<!-- Bittes d'amarrage (où s'attachent les cordes), en coordonnées du monde. -->
{#each dock.bollards as b, i (i)}
	<T.Group position={[b.x, deckY + 0.08, b.z]}>
		<T.Mesh position.y={0.14}>
			<T.CylinderGeometry args={[0.11, 0.13, 0.28, 8]} />
			<T.MeshStandardMaterial color="#2f3236" flatShading />
		</T.Mesh>
		<T.Mesh position.y={0.3}>
			<T.CylinderGeometry args={[0.16, 0.12, 0.06, 8]} />
			<T.MeshStandardMaterial color="#3d4146" flatShading />
		</T.Mesh>
	</T.Group>
{/each}
