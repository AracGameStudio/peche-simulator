<script lang="ts">
	import { T, useTask } from '@threlte/core';
	import { facingAngle, inputDirection, step } from '$lib/game/movement';
	import { PLAYER_SPEED, WALKABLE_RADIUS } from '$lib/game/world';
	import type { Game } from '$lib/game/game.svelte';
	import type { Keyboard } from '$lib/game/input.svelte';

	let { game, keyboard }: { game: Game; keyboard: Keyboard } = $props();

	let rotation = $state(0);
	let bob = $state(0);

	useTask((delta) => {
		const direction = inputDirection(keyboard.state);
		const angle = facingAngle(direction);
		if (angle === null) {
			bob = 0;
			return;
		}
		rotation = angle;
		bob += delta * 12;
		game.data.player = step(game.data.player, keyboard.state, PLAYER_SPEED, delta, WALKABLE_RADIUS);
	});
</script>

<!-- Perso provisoire : formes simples, remplacées par un modèle low-poly à l'étape 4. -->
<T.Group
	position={[game.data.player.x, Math.abs(Math.sin(bob)) * 0.08, game.data.player.z]}
	rotation.y={rotation}
>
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
</T.Group>
