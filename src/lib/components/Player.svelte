<script lang="ts">
	import Penguin from './Penguin.svelte';
	import { T, useTask } from '@threlte/core';
	import type { BufferGeometry } from 'three';
	import { Vector3 } from 'three';
	import { CAST_DISTANCE } from '$lib/game/world';
	import { JUMP_TIME, catchPose } from '$lib/game/fishing';
	import { BAIT_KINDS, ROD_LOOKS } from '$lib/game/gear';
	import BaitModel from './BaitModel.svelte';
	import type { Game } from '$lib/game/game.svelte';
	import type { Fishing } from '$lib/game/fishing.svelte';

	let { game, fishing, deckY }: { game: Game; fishing: Fishing; deckY: number } = $props();
	const rodLook = $derived(ROD_LOOKS[game.data.rod] ?? ROD_LOOKS[0]);
	const bait = $derived(BAIT_KINDS[game.data.bait] ?? 'pain');

	const ROD_LENGTH = 1.6;
	const HAND = { x: 0.32, y: 0.75, z: 0.1 };

	let bob = $state(0);
	let time = $state(0);
	let lineGeometry = $state<BufferGeometry>();

	const phase = $derived(fishing.timeline.phase);
	const progress = $derived(fishing.timeline.progress);
	/** La canne est sortie du lancer jusqu'à ce que le poisson jaillisse. */
	const holdingRod = $derived(
		phase === 'casting' || phase === 'waiting' || phase === 'reeling' || (phase === 'result' && fishing.sinceReveal < JUMP_TIME * 0.5)
	);
	/** Ailerons levés pour présenter la prise : 0 = pose normale, 1 = bras en l'air (fishing.catchPose). */
	const arms = $derived(phase === 'result' && fishing.current ? catchPose(fishing.sinceReveal, fishing.current.rarity, fishing.current.runic).arms : 0);
	/** Le pingouin brandit sa prise au-dessus de sa tête. */
	const celebrating = $derived(arms > 0);

	/** Angle de la canne (rotation X) : en arrière, puis fouettée vers l'avant, puis relevée au ferrage. */
	const rodAngle = $derived.by(() => {
		switch (phase) {
			case 'casting':
				return progress < 0.4 ? -0.2 - progress * 1.5 : -0.8 + ((progress - 0.4) / 0.6) * 1.9;
			case 'waiting':
				return 1.1 + Math.sin(time * 3) * 0.03;
			case 'reeling':
				return 1.1 - progress * 0.9;
			case 'result':
				return 0.2; // la canne se relève d'un coup : le poisson jaillit
			default:
				return 0.3;
		}
	});

	const player = $derived(game.data.player);

	/** Bout de la canne en coordonnées monde (le perso regarde vers +z pendant la pêche). */
	const rodTip = $derived(
		new Vector3(
			player.x + HAND.x,
			deckY + HAND.y + Math.cos(rodAngle) * ROD_LENGTH,
			player.z + HAND.z + Math.sin(rodAngle) * ROD_LENGTH
		)
	);

	/** Position du bouchon selon la phase. */
	const bobber = $derived.by(() => {
		// L'eau est à y = 0, le pont à y = deckY.
		const target = new Vector3(player.x + HAND.x, 0.02, player.z + CAST_DISTANCE);
		switch (phase) {
			case 'casting': {
				// Le bouchon part du bout de la canne et décrit un arc jusqu'à l'eau.
				const t = Math.max(0, (progress - 0.45) / 0.55);
				const p = rodTip.clone().lerp(target, t);
				p.y += Math.sin(t * Math.PI) * 0.8;
				return p;
			}
			case 'waiting':
				// Petites touches de plus en plus nerveuses avant que ça morde.
				return target.setY(0.02 + Math.sin(time * (6 + progress * 14)) * 0.03 * (1 + progress * 2));
			case 'reeling': {
				// Le bouchon plonge puis remonte vers la canne.
				const p = target.clone().lerp(rodTip, progress);
				p.y = progress < 0.3 ? -0.15 : p.y;
				return p;
			}
			default:
				return rodTip.clone().setY(rodTip.y - 0.6);
		}
	});

	/** Le pingouin reste au bastingage : il regarde la proue quand on navigue, l'eau sinon. */
	const rotation = $derived(game.moving && !holdingRod ? Math.PI / 2 : 0);

	useTask((delta) => {
		time += delta;
		fishing.update(delta);
		// Il se dandine un peu quand le bateau avance.
		bob = game.moving && !holdingRod ? bob + delta * 6 : 0;
		lineGeometry?.setFromPoints([rodTip, bobber]);
	});

	$effect(() => {
		lineGeometry?.setFromPoints([rodTip, bobber]);
	});

	/** Nageoires : le long du corps, ou levées bien haut pour montrer la prise (avec un petit rebond). */
	const flipperLift = $derived(arms * (2.6 + Math.sin(time * 9) * 0.12) + (1 - arms) * Math.sin(bob) * 0.25);
</script>

<!-- Le pêcheur : un pingouin habillé selon sa garde-robe (Penguin.svelte). Il regarde vers +z. -->
<T.Group position={[player.x, deckY + Math.abs(Math.sin(bob)) * 0.08 + arms * Math.abs(Math.sin(time * 9)) * 0.06, player.z]} rotation.y={rotation}>
	<Penguin outfit={game.data.wardrobe.worn} {flipperLift} />

	{#snippet rod()}
		<T.Mesh position.y={ROD_LENGTH / 2} castShadow>
			<T.CylinderGeometry args={[0.015, 0.035, ROD_LENGTH, 6]} />
			<T.MeshStandardMaterial
				color={rodLook.color}
				metalness={rodLook.metalness}
				roughness={0.4}
				emissive={rodLook.color}
				emissiveIntensity={rodLook.glow}
				flatShading
			/>
		</T.Mesh>
		<!-- Poignée, moulinet et anneaux dans la couleur d'accent de la canne -->
		<T.Mesh position.y={0.12}>
			<T.CylinderGeometry args={[0.04, 0.04, 0.24, 6]} />
			<T.MeshStandardMaterial color="#3a2a20" flatShading />
		</T.Mesh>
		<T.Mesh position={[0, 0.3, 0.06]} rotation.z={Math.PI / 2}>
			<T.CylinderGeometry args={[0.06, 0.06, 0.06, 10]} />
			<T.MeshStandardMaterial color={rodLook.accent} metalness={0.6} roughness={0.3} />
		</T.Mesh>
		{#each [0.6, 0.95, 1.3] as y (y)}
			<T.Mesh position.y={y} rotation.x={Math.PI / 2}>
				<T.TorusGeometry args={[0.035, 0.008, 4, 8]} />
				<T.MeshStandardMaterial color={rodLook.accent} metalness={0.6} />
			</T.Mesh>
		{/each}
	{/snippet}

	{#if holdingRod}
		<!-- Canne en main : pivote autour de la nageoire. -->
		<T.Group position={[HAND.x, HAND.y, HAND.z]} rotation.x={rodAngle}>
			{@render rod()}
		</T.Group>
	{:else if !celebrating}
		<!-- Canne rangée en bandoulière dans le dos. -->
		<T.Group position={[0.05, 0.25, -0.34]} rotation={[-0.15, 0, -0.55]}>
			{@render rod()}
		</T.Group>
	{/if}
</T.Group>

{#if holdingRod && phase !== 'result'}
	<!-- Fil et bouchon, en coordonnées monde. -->
	<T.Line>
		<T.BufferGeometry bind:ref={lineGeometry} />
		<T.LineBasicMaterial color="#f5f5f5" />
	</T.Line>
	<T.Group position={[bobber.x, bobber.y, bobber.z]}>
		<T.Mesh>
			<T.SphereGeometry args={[0.08, 8, 6]} />
			<T.MeshStandardMaterial color="#e74c3c" />
		</T.Mesh>
		<T.Mesh position.y={0.06}>
			<T.SphereGeometry args={[0.05, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2]} />
			<T.MeshStandardMaterial color="#ffffff" />
		</T.Mesh>
		<!-- L'appât pend sous le bouchon (visible pendant le lancer). -->
		<T.Group position.y={-0.18}>
			<BaitModel kind={bait} />
		</T.Group>
	</T.Group>
{/if}
