<script lang="ts">
	import { T } from '@threlte/core';
	import BaitModel from './BaitModel.svelte';
	import DieModel from './DieModel.svelte';
	import { BAIT_KINDS } from '$lib/game/gear';
	import { MAPS } from '$lib/game/world';
	import type { Game } from '$lib/game/game.svelte';

	/**
	 * Équipement posé sur le pont, pour voir ses achats : un plateau avec tous
	 * ses dés (forme et couleur selon les faces) et la boîte d'appât.
	 */
	let { game, deckY }: { game: Game; deckY: number } = $props();

	const deck = $derived(MAPS[game.data.zone].deck);
	const dice = $derived(game.data.dice);
	const bait = $derived(BAIT_KINDS[game.data.bait] ?? 'pain');

	// Plateau de dés à l'arrière du pont, côté opposé au bastingage de pêche.
	const tray = $derived({ x: deck.xMin + 0.35, z: deck.zMin + 0.05 });
	const box = $derived({ x: deck.xMin + 0.2, z: deck.zMax - 0.05 });
</script>

<!-- Plateau de dés -->
<T.Group position={[tray.x + 0.4, deckY, tray.z]} scale={1.35}>
	<T.Mesh position.y={0.03} receiveShadow castShadow>
		<T.BoxGeometry args={[1.05, 0.06, 0.42]} />
		<T.MeshStandardMaterial color="#5a3a24" flatShading />
	</T.Mesh>
	<T.Mesh position.y={0.065}>
		<T.BoxGeometry args={[0.97, 0.02, 0.34]} />
		<T.MeshStandardMaterial color="#2f6a4a" />
	</T.Mesh>
	{#each dice as faces, i (i)}
		<T.Group position={[-0.38 + (i % 3) * 0.38, 0.17, i < 3 ? -0.07 : 0.09]} rotation={[i * 0.7, i * 1.3, i * 0.4]}>
			<DieModel {faces} size={0.09} />
		</T.Group>
	{/each}
</T.Group>

<!-- Boîte d'appât -->
<T.Group position={[box.x, deckY, box.z]} scale={1.3}>
	<T.Mesh position.y={0.07} castShadow>
		<T.CylinderGeometry args={[0.16, 0.15, 0.14, 10]} />
		<T.MeshStandardMaterial color="#8aa0a8" metalness={0.5} roughness={0.4} flatShading />
	</T.Mesh>
	<T.Group position.y={0.17} scale={1.2}>
		<BaitModel kind={bait} />
	</T.Group>
</T.Group>
