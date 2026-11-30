<script lang="ts">
	import { Canvas } from '@threlte/core';
	import { onMount } from 'svelte';
	import Scene from '$lib/components/Scene.svelte';
	import Hud from '$lib/components/Hud.svelte';
	import MainMenu from '$lib/components/MainMenu.svelte';
	import FishBook from '$lib/components/FishBook.svelte';
	import { setAmbienceZone, startAmbience } from '$lib/game/audio';
	import { Game } from '$lib/game/game.svelte';
	import { Keyboard } from '$lib/game/input.svelte';
	import { Fishing } from '$lib/game/fishing.svelte';
	import { canFishFrom } from '$lib/game/movement';
	import { MAPS } from '$lib/game/world';

	const game = new Game();
	const keyboard = new Keyboard();
	const fishing = new Fishing();

	const nearSpot = $derived(canFishFrom(game.data.player, MAPS[game.data.zone].deck));

	/** Écran affiché : le menu de lancement, ou le jeu. */
	let screen = $state<'menu' | 'credits' | 'bye' | 'game'>('menu');
	const playing = $derived(screen === 'game');
	let bookOpen = $state(false);

	function play() {
		screen = 'game';
		startAmbience(game.data.zone); // dans le clic : le navigateur autorise le son
	}

	function quit() {
		game.save();
		// Ne ferme l'onglet que s'il a été ouvert par un script ; sinon on dit au revoir.
		window.close();
		screen = 'bye';
	}

	$effect(() => {
		setAmbienceZone(game.data.zone);
	});

	function fish() {
		if (playing && nearSpot) fishing.start(game);
	}

	// On range le résultat dès qu'on quitte le bastingage.
	$effect(() => {
		if (!nearSpot) fishing.dismiss();
	});

	function onkeydown(e: KeyboardEvent) {
		if (!playing || bookOpen) return;
		if (e.code === 'KeyC') {
			bookOpen = true;
			keyboard.reset();
			return;
		}
		if (e.code === 'Escape') {
			screen = 'menu';
			keyboard.reset();
			return;
		}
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
	{#if playing}
		<Hud {game} {fishing} {nearSpot} onfish={fish} onmenu={() => (screen = 'menu')} onbook={() => ((bookOpen = true), keyboard.reset())} />
		{#if bookOpen}
			<FishBook {game} onclose={() => (bookOpen = false)} />
		{/if}
	{:else}
		<MainMenu bind:screen={screen as 'menu' | 'credits' | 'bye'} onplay={play} onquit={quit} />
	{/if}
</main>

<style>
	main {
		position: fixed;
		inset: 0;
	}
</style>
