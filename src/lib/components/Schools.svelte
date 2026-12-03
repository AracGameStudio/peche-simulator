<script lang="ts">
	import { T, useTask } from '@threlte/core';
	import Splash from './wildlife/Splash.svelte';
	import { RARITY_INFO } from '$lib/game/data';
	import type { Game } from '$lib/game/game.svelte';

	/**
	 * Les bancs de poissons de la zone (visibles seulement avec une boussole) :
	 * une tache d'eau plus sombre, des ombres de poissons qui tournent, des bulles
	 * et, de temps en temps, un poisson qui saute. Avec la boussole graduée, la
	 * tache prend la couleur de la rareté du banc.
	 */
	let { game }: { game: Game } = $props();

	const VIEW_DISTANCE = 70;
	const SHADOWS = 9;
	/** Un poisson saute toutes les JUMP_EVERY secondes (décalé selon le banc). */
	const JUMP_EVERY = 3.2;
	const JUMP_TIME = 0.9;

	let time = $state(0);
	useTask((delta) => {
		time += delta;
	});

	const near = $derived(
		game.schools.filter((s) => Math.hypot(s.x - game.data.ship.x, s.z - game.data.ship.z) < VIEW_DISTANCE + s.radius)
	);
	const tint = (rarity: keyof typeof RARITY_INFO) => (game.data.compass >= 2 ? RARITY_INFO[rarity].color : '#7fd3e6');

	/** Valeur fixe entre 0 et 1 pour (banc, i) : chaque banc a ses propres poissons. */
	function noise(seed: string, i: number): number {
		let h = 2166136261 ^ i;
		for (let k = 0; k < seed.length; k++) h = Math.imul(h ^ seed.charCodeAt(k), 16777619);
		return ((h >>> 0) % 10000) / 10000;
	}
</script>

{#each near as school (school.id)}
	{@const r = school.radius}
	{@const color = tint(school.rarity)}
	{@const inside = game.school?.id === school.id}
	<T.Group position={[school.x, 0, school.z]}>
		<!-- Tache d'eau sombre et anneau qui respire -->
		<T.Mesh position.y={0.035} rotation.x={-Math.PI / 2}>
			<T.CircleGeometry args={[r, 32]} />
			<T.MeshBasicMaterial color="#0b3550" transparent opacity={0.22} depthWrite={false} />
		</T.Mesh>
		<T.Mesh position.y={0.05} rotation.x={-Math.PI / 2} scale={1 + Math.sin(time * 1.6) * 0.03}>
			<T.RingGeometry args={[r * 0.93, r, 40]} />
			<T.MeshBasicMaterial {color} transparent opacity={inside ? 0.85 : 0.5} depthWrite={false} />
		</T.Mesh>

		<!-- Ombres des poissons qui tournent -->
		{#each { length: SHADOWS } as _, i (i)}
			{@const orbit = r * (0.25 + 0.6 * noise(school.id, i))}
			{@const speed = (0.35 + 0.5 * noise(school.id, i + 50)) * (i % 2 ? 1 : -1)}
			{@const a = time * speed * (3 / Math.max(orbit, 1)) + noise(school.id, i + 99) * Math.PI * 2}
			{@const size = 0.6 + 0.5 * noise(school.id, i + 7)}
			<T.Mesh
				position={[Math.cos(a) * orbit, 0.045, Math.sin(a) * orbit]}
				rotation.y={-a + (speed > 0 ? Math.PI : 0)}
				scale={[0.22 * size, 0.04, 0.6 * size]}
			>
				<T.SphereGeometry args={[1, 8, 4]} />
				<T.MeshBasicMaterial color="#0a2233" transparent opacity={0.45} depthWrite={false} />
			</T.Mesh>
		{/each}

		<!-- Bulles qui montent et éclatent -->
		{#each { length: 5 } as _, i (i)}
			{@const phase = (time * 0.55 + noise(school.id, i + 20)) % 1}
			{@const a = noise(school.id, i + 30) * Math.PI * 2}
			{@const d = r * 0.7 * noise(school.id, i + 40)}
			<T.Mesh position={[Math.cos(a) * d, 0.06 + phase * 0.12, Math.sin(a) * d]} scale={0.06 + phase * 0.1}>
				<T.SphereGeometry args={[1, 6, 4]} />
				<T.MeshBasicMaterial color="#e9fbff" transparent opacity={0.8 * (1 - phase)} depthWrite={false} />
			</T.Mesh>
		{/each}

		<!-- Un poisson saute de temps en temps -->
		{@const cycle = time + noise(school.id, 77) * JUMP_EVERY}
		{@const jump = cycle % JUMP_EVERY}
		{@const n = Math.floor(cycle / JUMP_EVERY)}
		{@const ja = noise(school.id, n) * Math.PI * 2}
		{@const jd = r * 0.55 * noise(school.id, n + 500)}
		{@const jx = Math.cos(ja) * jd}
		{@const jz = Math.sin(ja) * jd}
		{#if jump < JUMP_TIME}
			{@const t = jump / JUMP_TIME}
			<T.Group position={[jx + (t - 0.5) * 1.2, Math.sin(t * Math.PI) * 1.3, jz]} rotation.z={(0.5 - t) * 2.2}>
				<T.Mesh rotation.z={Math.PI / 2} scale={[0.18, 0.45, 0.14]}>
					<T.SphereGeometry args={[1, 8, 5]} />
					<T.MeshStandardMaterial color="#b8c9d6" metalness={0.3} roughness={0.4} flatShading />
				</T.Mesh>
				<T.Mesh position.x={-0.5} rotation.z={-Math.PI / 2} scale={[0.6, 0.5, 0.2]}>
					<T.ConeGeometry args={[0.25, 0.3, 4]} />
					<T.MeshStandardMaterial {color} flatShading />
				</T.Mesh>
			</T.Group>
		{/if}
		{#if jump < JUMP_TIME + 0.7}
			{#if jump > 0.05 && jump < 0.75}
				<Splash x={jx - 0.6} z={jz} age={(jump - 0.05) / 0.7} size={1.1} />
			{/if}
			{#if jump > JUMP_TIME - 0.05}
				<Splash x={jx + 0.6} z={jz} age={Math.min(1, (jump - JUMP_TIME + 0.05) / 0.7)} size={1.1} />
			{/if}
		{/if}
	</T.Group>
{/each}
