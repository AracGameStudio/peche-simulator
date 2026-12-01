<script lang="ts">
	import { T, useTask } from '@threlte/core';
	import { TextureLoader } from 'three';
	import { JUMP_TIME, secondsSinceReveal } from '$lib/game/fishing';
	import { displayLength } from '$lib/game/fishModel';
	import FishMesh from './fish/FishMesh.svelte';
	import { RARITIES, RARITY_INFO } from '$lib/game/data';
	import { CAST_DISTANCE } from '$lib/game/world';
	import type { Fishing } from '$lib/game/fishing.svelte';
	import type { Game } from '$lib/game/game.svelte';

	/**
	 * La prise : éclaboussure là où était le bouchon, le poisson jaillit en
	 * tournoyant, retombe au-dessus de la tête du pingouin qui le brandit.
	 */
	let { game, fishing, deckY }: { game: Game; fishing: Fishing; deckY: number } = $props();

	const loader = new TextureLoader();
	// Petite étoile à quatre branches pour les étincelles.
	const star = loader.load(
		'data:image/svg+xml;charset=utf-8,' +
			encodeURIComponent(
				'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="M16 1 C17 12 20 15 31 16 C20 17 17 20 16 31 C15 20 12 17 1 16 C12 15 15 12 16 1Z" fill="white"/></svg>'
			)
	);
	let time = $state(0);

	useTask((delta) => {
		time += delta;
	});

	const current = $derived(fishing.current);
	const visible = $derived(fishing.timeline.phase === 'result' && current !== null);
	const t = $derived(secondsSinceReveal(fishing.timeline));

	const player = $derived(game.data.player);
	const water = $derived({ x: player.x + 0.32, y: 0.05, z: player.z + CAST_DISTANCE });
	const overHead = $derived({ x: player.x, y: deckY + 2.45, z: player.z + 0.1 });

	/** Plus c'est rare, plus la ronde d'étincelles est large. */
	const size = $derived(current ? 1 + RARITIES.indexOf(current.rarity) * 0.12 : 1);
	/** Longueur montrée : suit la taille mesurée de cette prise (fishModel.displayLength). */
	const length = $derived(current ? displayLength(current.measure.length) : 1);
	/**
	 * Le groupe du bateau tourne avec son cap : on compense pour que le poisson
	 * montre toujours son flanc à la caméra (au sud, en hauteur).
	 */
	const facing = $derived(-game.data.ship.heading);

	const easeOutBack = (x: number) => 1 + 2.7 * Math.pow(x - 1, 3) + 1.7 * Math.pow(x - 1, 2);

	const fish = $derived.by(() => {
		if (t < JUMP_TIME) {
			// Arc depuis l'eau jusqu'au-dessus de la tête, en tournoyant.
			const k = t / JUMP_TIME;
			return {
				x: water.x + (overHead.x - water.x) * k,
				y: water.y + (overHead.y - water.y) * k + Math.sin(k * Math.PI) * 2,
				z: water.z + (overHead.z - water.z) * k,
				spin: (1 - k) * Math.PI * 2.5,
				scale: 0.4 + 0.6 * easeOutBack(Math.min(1, k * 1.4))
			};
		}
		// Brandi : petit rebond et léger balancement.
		const k = t - JUMP_TIME;
		const land = Math.max(0, 1 - k * 5);
		return {
			x: overHead.x,
			y: overHead.y + Math.abs(Math.sin(time * 9)) * 0.08,
			z: overHead.z,
			spin: Math.sin(time * 5) * 0.12,
			scale: 1 + land * 0.25
		};
	});

	/** Gouttes d'eau projetées : direction et vitesse fixes pour chacune. */
	const drops = Array.from({ length: 10 }, (_, i) => {
		const a = (i / 10) * Math.PI * 2;
		return { dx: Math.cos(a) * (0.9 + (i % 3) * 0.3), dz: Math.sin(a) * (0.9 + (i % 2) * 0.4), up: 2.6 + (i % 4) * 0.5 };
	});
	const splashT = $derived(Math.min(1, t / 0.7));

	const sparkleColor = $derived(current ? RARITY_INFO[current.rarity].color : '#fff');
	const sparkles = $derived(current ? Math.max(0, RARITIES.indexOf(current.rarity) - 1) * 3 : 0);
</script>

{#if visible && current}
	<!-- Éclaboussure : anneau qui s'élargit et gouttes -->
	{#if splashT < 1}
		<T.Mesh position={[water.x, 0.03, water.z]} rotation.x={-Math.PI / 2} scale={0.3 + splashT * 1.6}>
			<T.RingGeometry args={[0.55, 0.75, 20]} />
			<T.MeshBasicMaterial color="#ffffff" transparent opacity={0.85 * (1 - splashT)} />
		</T.Mesh>
		{#each drops as d, i (i)}
			<T.Mesh
				position={[
					water.x + d.dx * splashT * 0.8,
					Math.max(0, d.up * splashT - 4.9 * splashT * splashT * 0.9),
					water.z + d.dz * splashT * 0.8
				]}
				scale={1 - splashT * 0.6}
			>
				<T.SphereGeometry args={[0.07, 6, 4]} />
				<T.MeshBasicMaterial color="#e6f6ff" transparent opacity={1 - splashT * 0.7} />
			</T.Mesh>
		{/each}
	{/if}

	<!-- Le poisson -->
	<T.Group position={[fish.x, fish.y, fish.z]} rotation.y={facing}>
		<T.Group rotation.x={-0.55} rotation.z={fish.spin}>
			<FishMesh species={current.species} length={length * fish.scale} castShadow />
		</T.Group>
	</T.Group>

	<!-- Étincelles autour des prises rares et plus -->
	{#if t > JUMP_TIME}
		{#each Array.from({ length: sparkles }, (_, i) => i) as i (i)}
			{@const a = (i / sparkles) * Math.PI * 2 + time * 1.5}
			<T.Sprite
				position={[overHead.x + Math.cos(a) * 1.3 * size, overHead.y + Math.sin(a * 2) * 0.35, overHead.z + Math.sin(a) * 0.4]}
				scale={0.28 + 0.12 * Math.sin(time * 8 + i)}
			>
				<T.SpriteMaterial map={star} color={sparkleColor} rotation={time * 2 + i} transparent depthTest={false} />
			</T.Sprite>
		{/each}
	{/if}
{/if}
