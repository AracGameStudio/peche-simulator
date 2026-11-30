<script lang="ts">
	import { T } from '@threlte/core';
	import type { PerspectiveCamera } from 'three';
	import Player from './Player.svelte';
	import DiceOverHead from './DiceOverHead.svelte';
	import { ISLAND_RADIUS, PIER, WATER_SIZE } from '$lib/game/world';
	import type { Game } from '$lib/game/game.svelte';
	import type { Keyboard } from '$lib/game/input.svelte';
	import type { Fishing } from '$lib/game/fishing.svelte';

	let { game, keyboard, fishing }: { game: Game; keyboard: Keyboard; fishing: Fishing } = $props();

	// Caméra au-dessus et un peu en arrière du perso, qui le suit.
	const CAMERA_OFFSET = { y: 14, z: 8 };
	let camera = $state<PerspectiveCamera>();

	$effect(() => {
		const { x, z } = game.data.player;
		if (!camera) return;
		camera.position.set(x, CAMERA_OFFSET.y, z + CAMERA_OFFSET.z);
		camera.lookAt(x, 0, z);
	});

	// Quelques palmiers et rochers fixes pour se repérer.
	const palms = [
		{ x: -3, z: -2.5 },
		{ x: 3.5, z: -1 },
		{ x: 1, z: 3.6 }
	];
	const rocks = [
		{ x: -2, z: 2.5, s: 0.5 },
		{ x: 4, z: 2.5, s: 0.35 },
		{ x: 0.5, z: -4, s: 0.45 }
	];
</script>

<T.PerspectiveCamera makeDefault fov={45} bind:ref={camera} />

<T.AmbientLight intensity={0.6} />
<T.DirectionalLight position={[8, 15, 6]} intensity={1.6} castShadow />

<!-- Eau -->
<T.Mesh rotation.x={-Math.PI / 2} position.y={-0.05} receiveShadow>
	<T.PlaneGeometry args={[WATER_SIZE, WATER_SIZE]} />
	<T.MeshStandardMaterial color="#2a8fbd" roughness={0.4} />
</T.Mesh>

<!-- Île : sable + herbe -->
<T.Mesh position.y={-0.1} receiveShadow>
	<T.CylinderGeometry args={[ISLAND_RADIUS, ISLAND_RADIUS + 0.6, 0.3, 12]} />
	<T.MeshStandardMaterial color="#e8d39a" flatShading />
</T.Mesh>
<T.Mesh position.y={0.06} receiveShadow>
	<T.CylinderGeometry args={[ISLAND_RADIUS - 1.6, ISLAND_RADIUS - 1.2, 0.04, 10]} />
	<T.MeshStandardMaterial color="#7fb85a" flatShading />
</T.Mesh>

{#each palms as palm (palm.x)}
	<T.Group position={[palm.x, 0, palm.z]}>
		<T.Mesh position.y={1} castShadow>
			<T.CylinderGeometry args={[0.1, 0.15, 2, 5]} />
			<T.MeshStandardMaterial color="#8b5a2b" flatShading />
		</T.Mesh>
		<T.Mesh position.y={2.1} castShadow>
			<T.ConeGeometry args={[0.9, 0.6, 6]} />
			<T.MeshStandardMaterial color="#2f8f3a" flatShading />
		</T.Mesh>
	</T.Group>
{/each}

{#each rocks as rock (rock.x)}
	<T.Mesh position={[rock.x, rock.s * 0.4, rock.z]} castShadow>
		<T.DodecahedronGeometry args={[rock.s, 0]} />
		<T.MeshStandardMaterial color="#8a8f94" flatShading />
	</T.Mesh>
{/each}

<!-- Ponton : on peut y marcher, et pêcher au bout. -->
<T.Group position.z={PIER.zEnd - PIER.length / 2 + 0.2}>
	<T.Mesh position.y={0.05} castShadow receiveShadow>
		<T.BoxGeometry args={[PIER.width, 0.1, PIER.length]} />
		<T.MeshStandardMaterial color="#a0703c" flatShading />
	</T.Mesh>
	{#each [-1, 1] as side (side)}
		{#each [-0.9, 0.9] as along (along)}
			<T.Mesh position={[side * (PIER.width / 2 - 0.08), -0.2, along]}>
				<T.CylinderGeometry args={[0.07, 0.07, 0.6, 6]} />
				<T.MeshStandardMaterial color="#6e4a26" flatShading />
			</T.Mesh>
		{/each}
	{/each}
</T.Group>

<Player {game} {keyboard} {fishing} />
<DiceOverHead {game} {fishing} />
