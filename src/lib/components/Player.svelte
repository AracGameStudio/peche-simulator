<script lang="ts">
	import { T, useTask } from '@threlte/core';
	import type { BufferGeometry } from 'three';
	import { Vector3 } from 'three';
	import { facingAngle, inputDirection, step } from '$lib/game/movement';
	import { CAST_DISTANCE, MAPS, PLAYER_SPEED } from '$lib/game/world';
	import { JUMP_TIME, secondsSinceReveal } from '$lib/game/fishing';
	import { BAIT_KINDS, ROD_LOOKS } from '$lib/game/gear';
	import BaitModel from './BaitModel.svelte';
	import type { Game } from '$lib/game/game.svelte';
	import type { Keyboard } from '$lib/game/input.svelte';
	import type { Fishing } from '$lib/game/fishing.svelte';

	let {
		game,
		keyboard,
		fishing,
		deckY
	}: { game: Game; keyboard: Keyboard; fishing: Fishing; deckY: number } = $props();

	const deck = $derived(MAPS[game.data.zone].deck);
	const rodLook = $derived(ROD_LOOKS[game.data.rod] ?? ROD_LOOKS[0]);
	const bait = $derived(BAIT_KINDS[game.data.bait] ?? 'pain');

	const ROD_LENGTH = 1.6;
	const HAND = { x: 0.32, y: 0.75, z: 0.1 };

	let rotation = $state(0);
	let bob = $state(0);
	let time = $state(0);
	let lineGeometry = $state<BufferGeometry>();

	const phase = $derived(fishing.timeline.phase);
	const progress = $derived(fishing.timeline.progress);
	/** La canne est sortie du lancer jusqu'à ce que le poisson jaillisse. */
	const holdingRod = $derived(
		phase === 'casting' || phase === 'waiting' || phase === 'reeling' || (phase === 'result' && secondsSinceReveal(fishing.timeline) < JUMP_TIME * 0.5)
	);
	/** Le pingouin brandit sa prise au-dessus de sa tête. */
	const celebrating = $derived(phase === 'result' && secondsSinceReveal(fishing.timeline) >= JUMP_TIME * 0.8);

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

	useTask((delta) => {
		time += delta;
		fishing.update(delta);

		if (holdingRod) {
			rotation = 0; // face à l'eau
			if (fishing.busy) return;
		}

		const direction = inputDirection(keyboard.state);
		const angle = facingAngle(direction);
		if (angle === null) {
			bob = 0;
			// Si on arrive d'une autre carte, on se remet sur le pont.
			const clamped = step(game.data.player, keyboard.state, PLAYER_SPEED, delta, deck);
			if (clamped.x !== player.x || clamped.z !== player.z) game.data.player = clamped;
		} else {
			rotation = angle;
			bob += delta * 12;
			game.data.player = step(game.data.player, keyboard.state, PLAYER_SPEED, delta, deck);
		}

		lineGeometry?.setFromPoints([rodTip, bobber]);
	});

	$effect(() => {
		lineGeometry?.setFromPoints([rodTip, bobber]);
	});

	/** Nageoires : le long du corps, ou levées bien haut pour montrer la prise (avec un petit rebond). */
	const flipperLift = $derived(celebrating ? 2.6 + Math.sin(time * 9) * 0.12 : Math.sin(bob) * 0.25);
</script>

<!-- Le pêcheur : un pingouin en ciré et chapeau de marin jaunes. Il regarde vers +z. -->
<T.Group position={[player.x, deckY + Math.abs(Math.sin(bob)) * 0.08 + (celebrating ? Math.abs(Math.sin(time * 9)) * 0.06 : 0), player.z]} rotation.y={rotation}>
	<!-- Pattes -->
	{#each [-1, 1] as side (side)}
		<T.Mesh position={[side * 0.15, 0.05, 0.12]} scale={[1, 0.45, 1.5]} castShadow>
			<T.SphereGeometry args={[0.1, 8, 6]} />
			<T.MeshStandardMaterial color="#f39c32" flatShading />
		</T.Mesh>
	{/each}
	<!-- Corps noir sous le ciré -->
	<T.Mesh position.y={0.55} scale={[1, 1.25, 0.95]} castShadow>
		<T.SphereGeometry args={[0.36, 10, 8]} />
		<T.MeshStandardMaterial color="#23263a" flatShading />
	</T.Mesh>
	<!-- Ciré jaune : un peu évasé en bas -->
	<T.Mesh position.y={0.42} castShadow>
		<T.CylinderGeometry args={[0.33, 0.44, 0.58, 10]} />
		<T.MeshStandardMaterial color="#f5c518" flatShading />
	</T.Mesh>
	<T.Mesh position.y={0.73} castShadow>
		<T.SphereGeometry args={[0.335, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
		<T.MeshStandardMaterial color="#f5c518" flatShading />
	</T.Mesh>
	<!-- Ventre blanc qui dépasse de l'ouverture du ciré, et boutons -->
	<T.Mesh position={[0, 0.62, 0.27]} scale={[0.7, 1, 0.4]}>
		<T.SphereGeometry args={[0.2, 8, 6]} />
		<T.MeshStandardMaterial color="#f4f1ea" flatShading />
	</T.Mesh>
	{#each [0.36, 0.24] as y (y)}
		<T.Mesh position={[0.13, y, 0.37]}>
			<T.SphereGeometry args={[0.03, 6, 4]} />
			<T.MeshStandardMaterial color="#2b2b38" />
		</T.Mesh>
	{/each}
	<!-- Nageoires dans les manches jaunes ; pivot à l'épaule -->
	{#each [-1, 1] as side (side)}
		<T.Group position={[side * 0.34, 0.78, 0]} rotation.z={side * (0.25 + flipperLift)}>
			<T.Mesh position.y={-0.2} scale={[0.35, 1, 0.7]} castShadow>
				<T.SphereGeometry args={[0.2, 8, 6]} />
				<T.MeshStandardMaterial color="#f5c518" flatShading />
			</T.Mesh>
			<T.Mesh position.y={-0.38} scale={[0.3, 0.6, 0.6]}>
				<T.SphereGeometry args={[0.16, 8, 6]} />
				<T.MeshStandardMaterial color="#23263a" flatShading />
			</T.Mesh>
		</T.Group>
	{/each}
	<!-- Tête, un peu levée vers la caméra pour qu'on voie le visage sous le chapeau -->
	<T.Group position.y={1.08} rotation.x={-0.45}>
		<T.Mesh castShadow>
			<T.SphereGeometry args={[0.27, 10, 8]} />
			<T.MeshStandardMaterial color="#23263a" flatShading />
		</T.Mesh>
		<!-- Visage blanc -->
		<T.Mesh position={[0, -0.03, 0.14]} scale={[1, 0.85, 0.6]}>
			<T.SphereGeometry args={[0.2, 10, 8]} />
			<T.MeshStandardMaterial color="#f4f1ea" flatShading />
		</T.Mesh>
		<!-- Yeux et reflets -->
		{#each [-1, 1] as side (side)}
			<T.Mesh position={[side * 0.09, 0.03, 0.25]}>
				<T.SphereGeometry args={[0.045, 8, 6]} />
				<T.MeshStandardMaterial color="#1a1a24" />
			</T.Mesh>
			<T.Mesh position={[side * 0.09 + 0.015, 0.05, 0.29]}>
				<T.SphereGeometry args={[0.014, 6, 4]} />
				<T.MeshBasicMaterial color="#ffffff" />
			</T.Mesh>
			<!-- Joues roses -->
			<T.Mesh position={[side * 0.15, -0.06, 0.2]} scale={[1, 0.6, 0.4]}>
				<T.SphereGeometry args={[0.04, 6, 4]} />
				<T.MeshStandardMaterial color="#f29bb0" />
			</T.Mesh>
		{/each}
		<!-- Bec -->
		<T.Mesh position={[0, -0.05, 0.3]} rotation.x={Math.PI / 2} scale={[1.3, 1, 0.7]}>
			<T.ConeGeometry args={[0.06, 0.14, 6]} />
			<T.MeshStandardMaterial color="#f39c32" flatShading />
		</T.Mesh>
		<!-- Chapeau de marin jaune : dôme + large bord, plus long derrière -->
		<T.Mesh position={[0, 0.12, -0.04]} rotation.x={-0.25} castShadow>
			<T.SphereGeometry args={[0.24, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
			<T.MeshStandardMaterial color="#f5c518" flatShading />
		</T.Mesh>
		<T.Mesh position={[0, 0.13, -0.08]} rotation.x={-0.3} scale={[1, 1, 1.2]} castShadow>
			<T.CylinderGeometry args={[0.31, 0.33, 0.03, 12]} />
			<T.MeshStandardMaterial color="#f5c518" flatShading />
		</T.Mesh>
	</T.Group>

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
