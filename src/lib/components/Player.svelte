<script lang="ts">
	import { T, useTask } from '@threlte/core';
	import type { BufferGeometry } from 'three';
	import { Vector3 } from 'three';
	import { facingAngle, inputDirection, step } from '$lib/game/movement';
	import { CAST_DISTANCE, MAPS, PLAYER_SPEED } from '$lib/game/world';
	import { RARITY_INFO } from '$lib/game/data';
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

	const ROD_LENGTH = 1.6;
	const HAND = { x: 0.32, y: 0.75, z: 0.1 };

	let rotation = $state(0);
	let bob = $state(0);
	let time = $state(0);
	let lineGeometry = $state<BufferGeometry>();

	const phase = $derived(fishing.timeline.phase);
	const progress = $derived(fishing.timeline.progress);
	const holdingRod = $derived(phase !== 'idle');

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
				return 0.9; // canne tendue vers l'avant : le poisson pend devant le perso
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

	const fishColor = $derived(fishing.current ? RARITY_INFO[fishing.current.rarity].color : '#ccc');
</script>

<!-- Perso provisoire : formes simples, remplacées par un modèle low-poly à l'étape 4. -->
<T.Group position={[player.x, deckY + Math.abs(Math.sin(bob)) * 0.08, player.z]} rotation.y={rotation}>
	<T.Mesh position.y={0.55} castShadow>
		<T.CapsuleGeometry args={[0.3, 0.5, 4, 8]} />
		<T.MeshStandardMaterial color="#3b7d3a" flatShading />
	</T.Mesh>
	<T.Mesh position.y={1.15} castShadow>
		<T.SphereGeometry args={[0.25, 8, 6]} />
		<T.MeshStandardMaterial color="#f1c27d" flatShading />
	</T.Mesh>
	<!-- Bonnet : indique dans quelle direction regarde le perso. -->
	<T.Mesh position={[0, 1.3, 0.12]} rotation.x={0.5} castShadow>
		<T.ConeGeometry args={[0.2, 0.35, 6]} />
		<T.MeshStandardMaterial color="#c0392b" flatShading />
	</T.Mesh>

	{#if holdingRod}
		<!-- Canne : pivote autour de la main. -->
		<T.Group position={[HAND.x, HAND.y, HAND.z]} rotation.x={rodAngle}>
			<T.Mesh position.y={ROD_LENGTH / 2} castShadow>
				<T.CylinderGeometry args={[0.015, 0.035, ROD_LENGTH, 5]} />
				<T.MeshStandardMaterial color="#6b4423" flatShading />
			</T.Mesh>
			<T.Mesh position.y={0.25}>
				<T.CylinderGeometry args={[0.06, 0.06, 0.12, 8]} />
				<T.MeshStandardMaterial color="#333" />
			</T.Mesh>
		</T.Group>
	{/if}
</T.Group>

{#if holdingRod}
	<!-- Fil et bouchon, en coordonnées monde. -->
	<T.Line>
		<T.BufferGeometry bind:ref={lineGeometry} />
		<T.LineBasicMaterial color="#f5f5f5" />
	</T.Line>

	{#if phase === 'result'}
		<!-- Le poisson pêché pend au bout du fil, couleur de sa rareté. -->
		<T.Group position={[bobber.x, bobber.y, bobber.z]} rotation.z={Math.sin(time * 4) * 0.3}>
			<T.Mesh rotation.z={Math.PI / 2} scale={[1, 0.45, 0.25]} castShadow>
				<T.SphereGeometry args={[0.3, 8, 6]} />
				<T.MeshStandardMaterial color={fishColor} flatShading emissive={fishColor} emissiveIntensity={0.25} />
			</T.Mesh>
			<T.Mesh position.y={-0.35} rotation.x={Math.PI}>
				<T.ConeGeometry args={[0.12, 0.2, 4]} />
				<T.MeshStandardMaterial color={fishColor} flatShading />
			</T.Mesh>
		</T.Group>
	{:else}
		<T.Mesh position={[bobber.x, bobber.y, bobber.z]}>
			<T.SphereGeometry args={[0.08, 8, 6]} />
			<T.MeshStandardMaterial color="#e74c3c" />
		</T.Mesh>
	{/if}
{/if}
