<script lang="ts">
	import { Canvas } from '@threlte/core';
	import { onMount } from 'svelte';
	import Scene from '$lib/components/Scene.svelte';
	import Hud from '$lib/components/Hud.svelte';
	import MainMenu from '$lib/components/MainMenu.svelte';
	import FishBook from '$lib/components/FishBook.svelte';
	import PortMenu from '$lib/components/PortMenu.svelte';
	import InventoryPanel from '$lib/components/InventoryPanel.svelte';
	import InteriorPanel from '$lib/components/village/InteriorPanel.svelte';
	import LoadingDoor from '$lib/components/village/LoadingDoor.svelte';
	import { AQUARIUM_ROOMS } from '$lib/game/aquarium';
	import { setAmbienceZone, startAmbience } from '$lib/game/audio';
	import { Game } from '$lib/game/game.svelte';
	import { Keyboard } from '$lib/game/input.svelte';
	import { Fishing } from '$lib/game/fishing.svelte';

	const game = new Game();
	const keyboard = new Keyboard();
	const fishing = new Fishing();

	/** Écran affiché : le menu de lancement, ou le jeu. */
	let screen = $state<'menu' | 'credits' | 'bye' | 'game'>('menu');
	const playing = $derived(screen === 'game');
	let bookOpen = $state(false);
	let portOpen = $state(false);
	let inventoryOpen = $state(false);
	/** Onglet de l'inventaire à l'ouverture (la garde-robe s'ouvre sur les habits). */
	let inventoryTab = $state<'poissons' | 'equipement' | 'habits'>('poissons');
	/** Passage d'une porte : nom du lieu affiché pendant le petit chargement. */
	let loading = $state<string | null>(null);
	/** On pilote seulement quand aucun menu n'est ouvert. */
	const sailing = $derived(playing && !bookOpen && !portOpen && !inventoryOpen);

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

	/** Pêcher arrête le bateau net et lance la ligne (pas à pied, évidemment). */
	function fish() {
		if (!sailing || fishing.busy || game.walker) return;
		game.stop();
		keyboard.reset();
		fishing.start(game);
	}

	/**
	 * Touche P / bouton ⚓ : près d'un ponton, on s'amarre ; une fois amarré, on
	 * ouvre le menu du port (il n'est accessible qu'amarré).
	 */
	function openPort() {
		if (!sailing || fishing.busy || game.walker) return;
		if (game.port) {
			game.stop();
			keyboard.reset();
			fishing.dismiss();
			portOpen = true;
		} else if (game.dockNear) {
			fishing.dismiss();
			game.moor();
		}
	}

	/** Touche I / bouton 🎒 : l'inventaire s'ouvre partout (le bateau s'arrête). */
	function openInventory() {
		if (!playing) return;
		inventoryTab = 'poissons';
		game.stop();
		keyboard.reset();
		inventoryOpen = true;
	}

	/**
	 * Touche T : amarré au ponton de la ville de départ, on descend à terre pour
	 * aller à pied à la ville des castors ; au bout du ponton, on remonte à bord.
	 */
	function toggleShore() {
		if (!sailing || fishing.busy) return;
		keyboard.reset();
		if (game.walker) game.embark();
		else {
			fishing.dismiss();
			game.disembark();
		}
	}

	/**
	 * Passer une porte de la ville des castors : écran de chargement, et à
	 * mi-chemin on change de lieu (dedans, on ne voit plus que la pièce).
	 */
	const DOOR_TIME = 900;
	function passDoor(label: string, change: () => void) {
		if (loading) return;
		keyboard.reset();
		loading = label;
		setTimeout(change, DOOR_TIME * 0.4);
		setTimeout(() => (loading = null), DOOR_TIME);
	}
	function goInside() {
		if (!sailing || !game.walker || !game.house || game.interior) return;
		passDoor(game.house.label, () => game.enter());
	}
	function goOutside() {
		if (!game.interior) return;
		passDoor('Ville des castors', () => game.leave());
	}
	function openWardrobe() {
		inventoryTab = 'habits';
		inventoryOpen = true;
	}

	/** Touche L : larguer les amarres. */
	function unmoor() {
		if (!sailing || fishing.busy || game.walker) return;
		game.unmoor();
	}

	// On range le résultat dès que le bateau repart.
	$effect(() => {
		if (game.moving) fishing.dismiss();
	});

	// Le port s'éloigne (téléportation, nouvelle partie) : on ferme son menu.
	$effect(() => {
		if (!game.port) portOpen = false;
	});

	function onkeydown(e: KeyboardEvent) {
		if (!playing || bookOpen || portOpen || inventoryOpen || loading) return;
		// Dans une maison : E ou Échap pour sortir, flèches pour changer de salle à l'aquarium.
		if (game.interior) {
			if ((e.code === 'KeyE' || e.code === 'Escape') && !e.repeat) goOutside();
			else if (e.code === 'KeyI' && !e.repeat) openInventory();
			else if (game.interior === 'aquarium' && (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'ArrowRight' || e.code === 'KeyD')) {
				const step = e.code === 'ArrowLeft' || e.code === 'KeyA' ? -1 : 1;
				game.aquariumRoom = (game.aquariumRoom + step + AQUARIUM_ROOMS.length) % AQUARIUM_ROOMS.length;
			}
			return;
		}
		if (game.walker && game.house && e.code === 'KeyE' && !e.repeat) {
			goInside();
			return;
		}
		if (e.code === 'KeyI' && !e.repeat) {
			openInventory();
			return;
		}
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
		if (e.code === 'KeyP' && !e.repeat) {
			openPort();
			return;
		}
		if (e.code === 'KeyL' && !e.repeat) {
			unmoor();
			return;
		}
		if (e.code === 'KeyT' && !e.repeat) {
			toggleShore();
			return;
		}
		keyboard.handle(e, true);
	}

	onMount(() => {
		game.load();
		game.startAutosave();
		// En mode dev, la console peut lire et modifier la partie (__game), par exemple pour aller à un banc.
		if (import.meta.env.DEV) (globalThis as { __game?: Game }).__game = game;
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
		<Scene {game} {keyboard} {fishing} {sailing} />
	</Canvas>
	{#if playing}
		<Hud {game} {fishing} onfish={fish} onport={openPort} onunmoor={unmoor} onshore={toggleShore} onenter={goInside} onmenu={() => (screen = 'menu')} onbook={() => ((bookOpen = true), keyboard.reset())} oninventory={openInventory} />
		{#if game.interior && !loading}
			<InteriorPanel {game} onleave={goOutside} onwardrobe={openWardrobe} />
		{/if}
		{#if inventoryOpen}
			<InventoryPanel {game} initialTab={inventoryTab} onclose={() => (inventoryOpen = false)} />
		{/if}
		{#if loading}
			<LoadingDoor label={loading} />
		{/if}
		{#if bookOpen}
			<FishBook {game} onclose={() => (bookOpen = false)} />
		{/if}
		{#if portOpen && game.port}
			<PortMenu {game} port={game.port} onclose={() => (portOpen = false)} ontravel={() => (portOpen = false)} />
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
