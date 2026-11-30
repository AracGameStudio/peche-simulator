<script lang="ts">
	import { T, useTask, useThrelte } from '@threlte/core';
	import { Color, type PerspectiveCamera } from 'three';
	import Player from './Player.svelte';
	import DiceOverHead from './DiceOverHead.svelte';
	import CatchFx from './CatchFx.svelte';
	import Boat from './Boat.svelte';
	import Scenery from './Scenery.svelte';
	import { MAPS, WATER_SIZE } from '$lib/game/world';
	import type { Game } from '$lib/game/game.svelte';
	import type { Keyboard } from '$lib/game/input.svelte';
	import type { Fishing } from '$lib/game/fishing.svelte';

	let { game, keyboard, fishing }: { game: Game; keyboard: Keyboard; fishing: Fishing } = $props();

	const { scene } = useThrelte();

	const zone = $derived(game.data.zone);
	const map = $derived(MAPS[zone]);
	let camera = $state<PerspectiveCamera>();
	let time = $state(0);

	useTask((delta) => {
		time += delta;
	});

	// Ciel de la zone.
	$effect(() => {
		scene.background = new Color(map.sky);
	});

	// La caméra suit le perso, plus haut et plus loin sur les grands bateaux.
	$effect(() => {
		const { x, z } = game.data.player;
		if (!camera) return;
		camera.position.set(x, map.camera.height, z + map.camera.back);
		camera.lookAt(x, map.hull.height, z);
	});

	// Le bateau tangue doucement, d'autant moins qu'il est gros.
	const sway = $derived(0.5 / map.hull.length);
</script>

<T.PerspectiveCamera makeDefault fov={45} far={400} bind:ref={camera} />

<T.AmbientLight intensity={0.65} />
<T.DirectionalLight position={[10, 20, 8]} intensity={1.6} castShadow />

<!-- Eau -->
<T.Mesh rotation.x={-Math.PI / 2} receiveShadow>
	<T.PlaneGeometry args={[WATER_SIZE, WATER_SIZE]} />
	<T.MeshStandardMaterial color={map.water} roughness={0.35} />
</T.Mesh>

{#key zone}
	<Scenery {zone} />
{/key}

<T.Group
	position.y={Math.sin(time * 1.3) * 0.04}
	rotation.x={Math.sin(time * 1.1) * sway * 0.15}
	rotation.z={Math.sin(time * 0.8) * sway * 0.1}
>
	{#key zone}
		<Boat {zone} />
	{/key}
	<Player {game} {keyboard} {fishing} deckY={map.hull.height} />
	<DiceOverHead {game} {fishing} deckY={map.hull.height} />
	<CatchFx {game} {fishing} deckY={map.hull.height} />
</T.Group>
