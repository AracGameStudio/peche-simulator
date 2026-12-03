<script lang="ts">
	import { T, useTask, useThrelte } from '@threlte/core';
	import { Color, Fog, type DirectionalLight, type PerspectiveCamera } from 'three';
	import { shadowBounds } from './shadowFit';
	import Player from './Player.svelte';
	import DiceOverHead from './DiceOverHead.svelte';
	import CatchFx from './CatchFx.svelte';
	import Water from './Water.svelte';
	import Gulls from './Gulls.svelte';
	import DeckGear from './DeckGear.svelte';
	import Boat from './Boat.svelte';
	import World from './World.svelte';
	import BoatSplash from './BoatSplash.svelte';
	import Weather from './Weather.svelte';
	import MooringRopes from './MooringRopes.svelte';
	import Wildlife from './wildlife/Wildlife.svelte';
	import Schools from './Schools.svelte';
	import Village from './village/Village.svelte';
	import WalkingPenguin from './village/WalkingPenguin.svelte';
	import Interior, { INTERIOR_CAMERA } from './village/Interior.svelte';
	import { LAND_Y } from '$lib/game/decor';
	import { MAPS } from '$lib/game/world';
	import { SHIP_BOUNCE } from '$lib/game/data';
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
	/**
	 * Ce que suit la caméra : le bateau, ou le pingouin quand il marche dans la
	 * ville des castors. Le décor, les animaux et l'eau se chargent autour de lui.
	 */
	const focus = $derived(game.walker ? { x: game.walker.x, z: game.walker.z, heading: ship.heading } : ship);
	/** Caméra plus proche quand on est à pied. */
	const WALK_CAMERA = { height: 15, back: 12 };
	/** Fond des intérieurs (derrière les murs, on ne voit rien du dehors). */
	const INTERIOR_SKY = '#2b1e15';
	/** À pied, la caméra regarde un peu devant (au nord) : on voit les façades. */
	const WALK_LOOK_AHEAD = 4;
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
	const follow = { x: 0, z: 0 };
	const switchMode = { walking: false, at: -10, from: { x: 0, z: 0 } };

	useTask((delta) => {
		time += delta;
		// Pendant une pêche ou dans un menu, on lâche la barre : le bateau s'arrête.
		if (game.walker) {
			game.sail(NO_INPUT, delta);
			game.walk(sailing && !game.interior ? keyboard.state : NO_INPUT, delta);
		} else game.sail(sailing && !fishing.busy ? keyboard.state : NO_INPUT, delta);
		updateShake();

		const k = firstFrame ? 1 : 1 - Math.exp(-delta * 2);
		if (game.interior) {
			// Dans une maison : plus de ciel ni de brume, caméra fixe sur la pièce.
			sky.set(INTERIOR_SKY);
			fog.color.copy(sky);
			fog.near = 300;
			fog.far = 600;
			if (camera) {
				camera.position.set(...INTERIOR_CAMERA.position);
				camera.lookAt(...INTERIOR_CAMERA.target);
			}
			if (sun) {
				sun.position.set(6, 16, 10);
				sun.target.position.set(0, 0, -1);
				sun.target.updateMatrixWorld();
				if (camera) fitShadow(sun, camera);
			}
			return;
		}
		fog.near = 70;
		fog.far = 170;
		sky.lerp(skyTarget.set(map.sky), k);
		fog.color.copy(sky);
		const wanted = game.walker ? WALK_CAMERA : map.camera;
		view.height += (wanted.height - view.height) * k;
		view.back += (wanted.back - view.back) * k;

		// La caméra suit exactement le bateau ou le pingouin ; en descendant à terre
		// (ou en remontant), elle glisse de l'un à l'autre au lieu de sauter.
		const target = game.walker ? { x: game.walker.x, z: game.walker.z - WALK_LOOK_AHEAD } : game.data.ship;
		const walking = !!game.walker;
		if (walking !== switchMode.walking) Object.assign(switchMode, { walking, at: time, from: { ...follow } });
		const blend = Math.min(1, (time - switchMode.at) / 0.6);
		const ease = blend * blend * (3 - 2 * blend);
		follow.x = firstFrame ? target.x : switchMode.from.x + (target.x - switchMode.from.x) * ease;
		follow.z = firstFrame ? target.z : switchMode.from.z + (target.z - switchMode.from.z) * ease;
		const { x, z } = follow;
		if (camera) {
			camera.position.set(x, view.height, z + view.back);
			camera.lookAt(x, game.walker ? LAND_Y + 0.6 : map.hull.height, z);
		}
		firstFrame = false;
		if (sun) {
			sun.position.set(x + 10, 20, z + 8);
			sun.target.position.set(x, 0, z);
			sun.target.updateMatrixWorld();
			if (camera) fitShadow(sun, camera);
		}
	});

	/**
	 * Ombres : elles couvrent exactement ce que voit la caméra (shadowFit.ts).
	 * Plus la caméra monte (cargo, chalutier, brise-glace), plus la zone grandit :
	 * on ne voit plus jamais sa limite. Le cadrage ne dépend que de la caméra de la
	 * zone et de la taille de l'écran : il ne change pas quand le bateau avance.
	 */
	let shadowBox = '';
	function fitShadow(light: DirectionalLight, view: PerspectiveCamera) {
		const shadowCamera = light.shadow.camera;
		shadowCamera.position.copy(light.position);
		shadowCamera.lookAt(light.target.position);
		const box = shadowBounds(view, shadowCamera);
		const key = box.join(',');
		if (key === shadowBox) return;
		shadowBox = key;
		[shadowCamera.left, shadowCamera.right, shadowCamera.bottom, shadowCamera.top] = box;
		shadowCamera.updateProjectionMatrix();
	}

	// Carte d'ombre plus fine : la zone couverte est plus grande qu'avant.
	$effect(() => {
		if (!sun) return;
		sun.shadow.mapSize.set(2048, 2048);
	});

	// Le bateau tangue doucement, d'autant moins qu'il est gros.
	const sway = $derived(0.5 / map.hull.length);

	/**
	 * Choc contre la terre : le bateau oscille en s'écartant de la rive, de moins
	 * en moins pendant SHIP_BOUNCE.animTime. On ramène la direction du choc dans le
	 * repère du bateau pour savoir s'il pique du nez ou gîte sur le côté.
	 */
	let shake = $state({ pitch: 0, roll: 0, lift: 0 });
	function updateShake() {
		const bump = game.bump;
		const t = bump ? (performance.now() - bump.time) / 1000 : Infinity;
		if (!bump || t > SHIP_BOUNCE.animTime) {
			if (shake.pitch !== 0 || shake.roll !== 0 || shake.lift !== 0) shake = { pitch: 0, roll: 0, lift: 0 };
			return;
		}
		const decay = Math.pow(1 - t / SHIP_BOUNCE.animTime, 2) * Math.min(1, 0.4 + bump.strength);
		const wobble = Math.sin(t * 24) * decay * SHIP_BOUNCE.tilt;
		const { heading } = game.data.ship;
		const along = bump.normal.x * Math.cos(heading) - bump.normal.z * Math.sin(heading);
		const across = bump.normal.x * Math.sin(heading) + bump.normal.z * Math.cos(heading);
		shake = { pitch: along * wobble, roll: -across * wobble, lift: Math.abs(wobble) * 0.3 };
	}
</script>

<T.PerspectiveCamera makeDefault fov={45} far={400} bind:ref={camera} />

<T.AmbientLight intensity={0.65} />
<T.DirectionalLight bind:ref={sun} intensity={1.6} castShadow />

<!-- Dans une maison, on ne voit plus que l'intérieur : le dehors est caché (pas détruit). -->
{#if game.interior}
	<Interior {game} />
{/if}
<T.Group visible={!game.interior}>
<Water {zone} {ship} center={focus} />
<World ship={focus} />
<Wildlife ship={focus} />
<Schools {game} />
<Village {focus} />
{#if game.walker}
	<WalkingPenguin walker={game.walker} outfit={game.data.wardrobe.worn} />
{/if}
<Weather {zone} ship={focus} />
<MooringRopes {game} />

<T.Group position={[focus.x, 0, focus.z]}>
	<Gulls {zone} />
</T.Group>

<!-- Gerbe d'écume là où la coque a touché la rive. -->
{#if game.bump}
	{#key game.bump.id}
		<T.Group position={[game.bump.at.x, 0, game.bump.at.z]}>
			<BoatSplash size={2.4} />
		</T.Group>
	{/key}
{/if}

<T.Group position={[ship.x, 0, ship.z]} rotation.y={ship.heading}>
	<T.Group
		position.y={Math.sin(time * 1.3) * 0.04 + shake.lift}
		rotation.x={Math.sin(time * 1.1) * sway * 0.15 + shake.roll}
		rotation.z={Math.sin(time * 0.8) * sway * 0.1 + shake.pitch}
	>
		{#key zone}
			<Boat {zone} />
			<BoatSplash size={map.hull.length} />
		{/key}
		<DeckGear {game} deckY={map.hull.height} />
		{#if !game.walker}
			<Player {game} {fishing} deckY={map.hull.height} />
		{/if}
		<DiceOverHead {game} {fishing} deckY={map.hull.height} />
		<CatchFx {game} {fishing} deckY={map.hull.height} />
	</T.Group>
</T.Group>
</T.Group>
