<script lang="ts">
	import { Canvas } from '@threlte/core';
	import { onMount } from 'svelte';
	import Scene from '$lib/components/Scene.svelte';
	import Hud from '$lib/components/Hud.svelte';
	import { Game } from '$lib/game/game.svelte';
	import { Keyboard } from '$lib/game/input.svelte';

	const game = new Game();
	const keyboard = new Keyboard();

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
	onkeydown={(e) => keyboard.handle(e, true)}
	onkeyup={(e) => keyboard.handle(e, false)}
	onblur={() => keyboard.reset()}
	onbeforeunload={() => game.save()}
/>
<svelte:document onvisibilitychange={() => document.hidden && game.save()} />

<main>
	<Canvas shadows>
		<Scene {game} {keyboard} />
	</Canvas>
	<Hud {game} />
</main>

<style>
	main {
		position: fixed;
		inset: 0;
	}
</style>
