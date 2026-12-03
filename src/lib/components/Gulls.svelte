<script lang="ts">
	import { T, useTask } from '@threlte/core';
	import type { ZoneId } from '$lib/game/data';
	import CuteEye from './CuteEye.svelte';

	/** Mouettes qui tournent au-dessus du bateau, plus nombreuses en mer. */
	let { zone }: { zone: ZoneId } = $props();

	const COUNT: Record<ZoneId, number> = { riviere: 2, lac: 2, fleuve: 3, mer: 6, ocean: 5, marecage: 1, tropiques: 4, pole: 3 };

	const birds = Array.from({ length: 6 }, (_, i) => ({
		radius: 5 + (i % 3) * 2.5,
		height: 5 + (i % 4) * 0.9,
		speed: (0.25 + (i % 3) * 0.08) * (i % 2 ? 1 : -1),
		phase: i * 1.7,
		flap: 6 + (i % 3)
	}));

	let time = $state(0);
	useTask((delta) => {
		time += delta;
	});

	const visible = $derived(birds.slice(0, COUNT[zone]));
</script>

{#each visible as bird, i (i)}
	{@const a = bird.phase + time * bird.speed}
	{@const glide = Math.sin(time * 0.7 + i) > 0.3}
	{@const wing = glide ? 0.15 : Math.sin(time * bird.flap + i) * 0.6}
	<!-- Le corps suit le cercle ; l'oiseau regarde dans le sens du vol. -->
	<T.Group
		position={[Math.cos(a) * bird.radius, bird.height + Math.sin(time * 1.3 + i) * 0.3, Math.sin(a) * bird.radius - 2]}
		rotation.y={-a + (bird.speed > 0 ? 0 : Math.PI)}
		rotation.z={bird.speed > 0 ? -0.2 : 0.2}
	>
		<T.Mesh scale={[0.5, 0.35, 1]}>
			<T.SphereGeometry args={[0.28, 6, 4]} />
			<T.MeshStandardMaterial color="#f4f6f7" flatShading />
		</T.Mesh>
		<T.Mesh position={[0, 0.04, 0.3]} scale={[0.6, 0.6, 0.6]}>
			<T.SphereGeometry args={[0.18, 6, 4]} />
			<T.MeshStandardMaterial color="#f4f6f7" flatShading />
		</T.Mesh>
		{#each [-1, 1] as side (side)}
			<CuteEye position={[side * 0.065, 0.08, 0.35]} rotation={[-0.3, side * 0.75, 0]} size={0.055} offset={i * 1.3} simple />
		{/each}
		<T.Mesh position={[0, 0.02, 0.45]} rotation.x={Math.PI / 2}>
			<T.ConeGeometry args={[0.035, 0.14, 4]} />
			<T.MeshStandardMaterial color="#f0a830" />
		</T.Mesh>
		{#each [-1, 1] as side (side)}
			<!--
				L'aile blanche s'arrête où commence le bout noir, et le bout est un peu plus fin :
				aucune face des deux boîtes n'est dans le même plan, donc plus de clignotement
				(z-fighting) quand la carte graphique hésite entre les deux.
			-->
			<T.Group position={[side * 0.1, 0.05, 0]} rotation.z={side * wing}>
				<T.Mesh position={[side * 0.37, 0, 0]} scale={[1, 0.08, 0.35]}>
					<T.BoxGeometry args={[0.7, 0.3, 0.6]} />
					<T.MeshStandardMaterial color="#c9d1d6" flatShading />
				</T.Mesh>
				<T.Mesh position={[side * 0.815, 0, -0.02]} scale={[0.5, 0.06, 0.3]}>
					<T.BoxGeometry args={[0.4, 0.3, 0.5]} />
					<T.MeshStandardMaterial color="#3a3f45" flatShading />
				</T.Mesh>
			</T.Group>
		{/each}
	</T.Group>
{/each}
