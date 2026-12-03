<script lang="ts">
	import { T } from '@threlte/core';
	import CuteEye from '../CuteEye.svelte';

	/**
	 * Un castor low poly, regardant vers +z : corps brun bien rond, museau clair,
	 * deux grandes dents, gros yeux du jeu, et une large queue plate quadrillée
	 * qui traîne derrière lui. Il se dandine quand il marche, et peut porter une bûche.
	 */
	let {
		walking = false,
		stride = 0,
		time = 0,
		log = false,
		blink = 0
	}: { walking?: boolean; stride?: number; time?: number; log?: boolean; blink?: number } = $props();

	const FUR = '#8a5a35';
	const FUR_DARK = '#6e4426';
	const CREAM = '#e6cba0';
	const TAIL = '#4b3526';

	const swing = $derived(walking ? Math.sin(stride) : 0);
	/** La queue bat doucement, plus fort quand il marche. */
	const wag = $derived(Math.sin(time * (walking ? 6 : 2)) * (walking ? 0.25 : 0.1));
</script>

<T.Group position.y={walking ? Math.abs(swing) * 0.05 : Math.sin(time * 2) * 0.01} rotation.z={swing * 0.09}>
	<!-- Pattes arrière, qui avancent l'une après l'autre -->
	{#each [-1, 1] as side (side)}
		<T.Mesh position={[side * 0.17, 0.05, 0.12 + side * swing * 0.12]} scale={[1, 0.45, 1.4]} castShadow>
			<T.SphereGeometry args={[0.1, 7, 5]} />
			<T.MeshStandardMaterial color={TAIL} flatShading />
		</T.Mesh>
	{/each}

	<!-- Corps et ventre -->
	<T.Mesh position.y={0.42} scale={[1, 1.1, 1.12]} castShadow>
		<T.SphereGeometry args={[0.38, 10, 8]} />
		<T.MeshStandardMaterial color={FUR} flatShading />
	</T.Mesh>
	<T.Mesh position={[0, 0.38, 0.18]} scale={[0.82, 1, 0.55]}>
		<T.SphereGeometry args={[0.3, 8, 6]} />
		<T.MeshStandardMaterial color={CREAM} flatShading />
	</T.Mesh>

	<!-- Queue plate, large comme une pagaie, avec son quadrillage -->
	<T.Group position={[0, 0.1, -0.32]} rotation={[0.12, wag, 0]}>
		<T.Mesh position.z={-0.38} scale={[1, 1, 1.25]} castShadow>
			<T.CylinderGeometry args={[0.24, 0.24, 0.07, 10]} />
			<T.MeshStandardMaterial color={TAIL} flatShading />
		</T.Mesh>
		{#each [-0.15, -0.05, 0.05, 0.15] as x (x)}
			<T.Mesh position={[x, 0.037, -0.38]}>
				<T.BoxGeometry args={[0.018, 0.01, 0.5]} />
				<T.MeshStandardMaterial color="#35251a" />
			</T.Mesh>
		{/each}
		{#each [-0.55, -0.42, -0.29, -0.16] as z (z)}
			<T.Mesh position={[0, 0.037, z]}>
				<T.BoxGeometry args={[0.4, 0.01, 0.018]} />
				<T.MeshStandardMaterial color="#35251a" />
			</T.Mesh>
		{/each}
	</T.Group>

	<!-- Pattes avant : elles tiennent la bûche, ou se balancent -->
	{#each [-1, 1] as side (side)}
		<T.Mesh
			position={[side * 0.27, log ? 0.58 : 0.45 - side * swing * 0.04, log ? 0.3 : 0.25]}
			rotation.x={log ? -1.1 : -0.4}
			scale={[0.6, 1, 0.6]}
			castShadow
		>
			<T.SphereGeometry args={[0.1, 6, 5]} />
			<T.MeshStandardMaterial color={FUR_DARK} flatShading />
		</T.Mesh>
	{/each}
	{#if log}
		<!-- Bûche portée dans les bras -->
		<T.Mesh position={[0, 0.62, 0.38]} rotation.z={Math.PI / 2} castShadow>
			<T.CylinderGeometry args={[0.09, 0.1, 0.8, 7]} />
			<T.MeshStandardMaterial color="#9c6b3c" flatShading />
		</T.Mesh>
		{#each [-1, 1] as side (side)}
			<T.Mesh position={[side * 0.405, 0.62, 0.38]} rotation.z={Math.PI / 2}>
				<T.CylinderGeometry args={[0.085, 0.085, 0.01, 7]} />
				<T.MeshStandardMaterial color="#e0bf86" />
			</T.Mesh>
		{/each}
	{/if}

	<!-- Tête -->
	<T.Group position={[0, 0.88, 0.1]} rotation.x={-0.15}>
		<T.Mesh castShadow>
			<T.SphereGeometry args={[0.28, 10, 8]} />
			<T.MeshStandardMaterial color={FUR} flatShading />
		</T.Mesh>
		<!-- Petites oreilles rondes -->
		{#each [-1, 1] as side (side)}
			<T.Mesh position={[side * 0.2, 0.2, -0.04]} scale={[1, 1, 0.6]}>
				<T.SphereGeometry args={[0.07, 6, 5]} />
				<T.MeshStandardMaterial color={FUR_DARK} flatShading />
			</T.Mesh>
		{/each}
		<!-- Museau clair, truffe, et les deux grandes dents qui dépassent -->
		<T.Mesh position={[0, -0.07, 0.22]} scale={[1.25, 0.85, 0.9]}>
			<T.SphereGeometry args={[0.14, 8, 6]} />
			<T.MeshStandardMaterial color={CREAM} flatShading />
		</T.Mesh>
		<T.Mesh position={[0, -0.01, 0.35]} scale={[1.3, 0.9, 1]}>
			<T.SphereGeometry args={[0.05, 6, 4]} />
			<T.MeshStandardMaterial color="#3a2418" />
		</T.Mesh>
		{#each [-1, 1] as side (side)}
			<T.Mesh position={[side * 0.03, -0.19, 0.31]} rotation.x={0.12}>
				<T.BoxGeometry args={[0.052, 0.1, 0.028]} />
				<T.MeshStandardMaterial color="#fffaf0" />
			</T.Mesh>
			<CuteEye position={[side * 0.11, 0.06, 0.22]} rotation={[0, side * 0.35, 0]} size={0.068} offset={blink} />
		{/each}
	</T.Group>
</T.Group>
