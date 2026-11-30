<script lang="ts">
	import { Canvas } from '@threlte/core';
	import { onMount } from 'svelte';
	import Scene from '$lib/components/Scene.svelte';
	import Hud from '$lib/components/Hud.svelte';
	import { Game } from '$lib/game/game.svelte';
	import { Keyboard } from '$lib/game/input.svelte';
	import { Fishing } from '$lib/game/fishing.svelte';
	import { distance } from '$lib/game/movement';
	import { FISHING_RANGE, FISHING_SPOT } from '$lib/game/world';

	const game = new Game();
	const keyboard = new Keyboard();
	const fishing = new Fishing();

	const nearSpot = $derived(distance(game.data.player, FISHING_SPOT) <= FISHING_RANGE);

	function fish() {
		if (nearSpot) fishing.start(game);
	}

	// On range le résultat dès qu'on quitte le ponton.
	$effect(() => {
		if (!nearSpot) fishing.dismiss();
	});

	function onkeydown(e: KeyboardEvent) {
		if ((e.code === 'KeyE' || e.code === 'Space') && !e.repeat) {
			e.preventDefault();
			fish();
			return;
		}
		keyboard.handle(e, true);
	}

	onMount(() => {
		game.load();
		game.startAutosave();
		return () => {
			game.stopAutosave();
			game.save();
		};
	});
</script>

<svelte:window
	{onkeydown}
	onkeyup={(e) => keyboard.handle(e, false)}
	onblur={() => keyboard.reset()}
	onbeforeunload={() => game.save()}
/>
<svelte:document onvisibilitychange={() => document.hidden && game.save()} />

<main>
	<Canvas shadows>
		<Scene {game} {keyboard} {fishing} />
	</Canvas>
	<Hud {game} {fishing} {nearSpot} onfish={fish} />
</main>

<style>
	main {
		position: fixed;
		inset: 0;
	}
</style>
