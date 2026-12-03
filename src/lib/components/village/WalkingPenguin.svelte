<script lang="ts">
	import { T, useTask } from '@threlte/core';
	import Penguin from '../Penguin.svelte';
	import { LAND_Y } from '$lib/game/decor';
	import { onDock, type Walker } from '$lib/game/village';
	import type { Outfit } from '$lib/game/wardrobe';

	/** Le pingouin à terre : il se dandine en marchant, les nageoires écartées. */
	let { walker, outfit }: { walker: Walker; outfit: Outfit } = $props();

	/** Hauteur des planches du ponton de la ville de départ (dockDeckY). */
	const DECK_Y = LAND_Y + 0.12;

	let time = $state(0);
	/** 0 à l'arrêt, 1 en pleine marche : le dandinement s'installe et s'arrête en douceur. */
	let pace = $state(0);
	useTask((delta) => {
		time += delta;
		pace += ((walker.moving ? 1 : 0) - pace) * Math.min(1, delta * 8);
		// Il se tourne vers sa direction de marche sans à-coup.
		const d = Math.atan2(Math.sin(walker.heading - facing), Math.cos(walker.heading - facing));
		if (Math.abs(d) > 0.001) facing += d * Math.min(1, delta * 14);
	});

	// svelte-ignore state_referenced_locally
	let facing = $state(walker.heading);

	const step = $derived(Math.sin(time * 11));
	const y = $derived(onDock(walker) ? DECK_Y : LAND_Y);
</script>

<T.Group position={[walker.x, y + Math.abs(step) * 0.06 * pace, walker.z]} rotation.y={facing}>
	<T.Group rotation.z={step * 0.13 * pace} rotation.x={0.08 * pace} scale={0.85}>
		<Penguin {outfit} flipperLift={0.25 * pace + Math.max(0, step) * 0.25 * pace} />
	</T.Group>
</T.Group>
