<script lang="ts">
	import { T, useTask, useThrelte } from '@threlte/core';
	import { Color, Fog, type DirectionalLight, type PerspectiveCamera } from 'three';
	import Player from './Player.svelte';
	import DiceOverHead from './DiceOverHead.svelte';
	import CatchFx from './CatchFx.svelte';
	import Water from './Water.svelte';
	import Gulls from './Gulls.svelte';
	import DeckGear from './DeckGear.svelte';
	import Boat from './Boat.svelte';
	import World from './World.svelte';
	import BoatSplash from './BoatSplash.svelte';
	import { MAPS } from '$lib/game/world';
	import type { MoveInput } from '$lib/game/movement';
	import type { Game } from '$lib/game/game.svelte';
	import type { Keyboard } from '$lib/game/input.svelte';
	import type { Fishing } from '$lib/game/fishing.svelte';

	/** `sailing` : vrai quand le joueur peut piloter (pas de menu ouvert). */
	let { game, keyboard, fishing, sailing }: { game: Game; keyboard: Keyboard; fishing: Fishing; sailing: boolean } = $props();

	const { scene } = useThrelte();
	const NO_INPUT: MoveInput = { up: false, down: false, left: false, right: false };

	const zone = $derived(game.data.zone);
	const map = $derived(MAPS[zone]);
	const ship = $derived(game.data.ship);
	let camera = $state<PerspectiveCamera>();
	let sun = $state<DirectionalLight>();
	let time = $state(0);

	// Ciel et brume : ils glissent vers la couleur de la zone.
	const sky = new Color();
	const skyTarget = new Color();
	const fog = new Fog(sky, 70, 170);
	scene.background = sky;
	scene.fog = fog;
	/** Caméra : elle recule doucement quand le bateau grandit. */
	const view = { height: 0, back: 0 };
	let firstFrame = true;

	useTask((delta) => {
		time += delta;
		// Pendant une pêche ou dans un menu, on lâche la barre : le bateau s'arrête.
		game.sail(sailing && !fishing.busy ? keyboard.state : NO_INPUT, delta);

		const k = firstFrame ? 1 : 1 - Math.exp(-delta * 2);
		firstFrame = false;
		sky.lerp(skyTarget.set(map.sky), k);
		fog.color.copy(sky);
		view.height += (map.camera.height - view.height) * k;
		view.back += (map.camera.back - view.back) * k;

		const { x, z } = game.data.ship;
		if (camera) {
			camera.position.set(x, view.height, z + view.back);
			camera.lookAt(x, map.hull.height, z);
		}
		if (sun) {
			sun.position.set(x + 10, 20, z + 8);
			sun.target.position.set(x, 0, z);
			sun.target.updateMatrixWorld();
		}
	});

	// Ombres un peu plus larges que le plus grand bateau.
	$effect(() => {
		if (!sun) return;
		const shadow = sun.shadow.camera;
		shadow.left = shadow.bottom = -14;
		shadow.right = shadow.top = 14;
		shadow.updateProjectionMatrix();
		sun.shadow.mapSize.set(1024, 1024);
	});

	// Le bateau tangue doucement, d'autant moins qu'il est gros.
	const sway = $derived(0.5 / map.hull.length);
</script>

<T.PerspectiveCamera makeDefault fov={45} far={400} bind:ref={camera} />

<T.AmbientLight intensity={0.65} />
<T.DirectionalLight bind:ref={sun} intensity={1.6} castShadow />

<Water {zone} {ship} motion={game.motion} />
<World {ship} />

<T.Group position={[ship.x, 0, ship.z]}>
	<Gulls {zone} />
</T.Group>

<T.Group position={[ship.x, 0, ship.z]} rotation.y={ship.heading}>
	<T.Group
		position.y={Math.sin(time * 1.3) * 0.04}
		rotation.x={Math.sin(time * 1.1) * sway * 0.15}
		rotation.z={Math.sin(time * 0.8) * sway * 0.1}
	>
		{#key zone}
			<Boat {zone} />
			<BoatSplash size={map.hull.length} />
		{/key}
		<DeckGear {game} deckY={map.hull.height} />
		<Player {game} {fishing} deckY={map.hull.height} />
		<DiceOverHead {game} {fishing} deckY={map.hull.height} />
		<CatchFx {game} {fishing} deckY={map.hull.height} />
	</T.Group>
</T.Group>
