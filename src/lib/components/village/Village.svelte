<script lang="ts">
	import { T, useTask } from '@threlte/core';
	import { HTML } from '@threlte/extras';
	import LogHouse from './LogHouse.svelte';
	import Beaver from './Beaver.svelte';
	import { LAND_Y } from '$lib/game/decor';
	import { BEAVERS, HOUSES, PATH, PATH_HALF_WIDTH, PLAZA, beaverPose, inPlaza } from '$lib/game/village';

	/**
	 * La ville des castors : cinq maisons en rondins autour d'une place, un totem
	 * au milieu, une palissade, des lanternes le long du chemin, des souches
	 * rongées, des piles de bûches et des castors qui se promènent.
	 * Dessinée seulement quand la caméra est assez près.
	 */
	let { focus }: { focus: { x: number; z: number } } = $props();

	const VIEW_DISTANCE = 110;
	/** Les noms des maisons s'affichent quand on est sur la place ou tout près. */
	const LABEL_DISTANCE = 34;

	let time = $state(0);
	useTask((delta) => {
		time += delta;
	});

	const near = $derived(Math.hypot(focus.x - PLAZA.x, focus.z - PLAZA.z) < VIEW_DISTANCE);
	const labels = $derived(Math.hypot(focus.x - PLAZA.x, focus.z - PLAZA.z) < LABEL_DISTANCE);

	/** Lanternes tous les ~11 pas le long du chemin, du côté nord. */
	const lanterns = (() => {
		const list: { x: number; z: number }[] = [];
		let carry = 4;
		for (let i = 1; i < PATH.length; i++) {
			const a = PATH[i - 1];
			const b = PATH[i];
			const len = Math.hypot(b.x - a.x, b.z - a.z);
			const nx = (b.z - a.z) / len;
			const nz = -(b.x - a.x) / len;
			// Normale côté nord (z plus petit) : derrière le promeneur, pas devant la caméra.
			const side = nz < 0 ? 1 : -1;
			for (let t = carry; t < len; t += 11) {
				const q = { x: a.x + ((b.x - a.x) * t) / len, z: a.z + ((b.z - a.z) * t) / len };
				// Pas de lanterne sur la place ni tout contre le ponton.
				if (!inPlaza(q, 2) && q.z < 51) list.push({ x: a.x + ((b.x - a.x) * t) / len + nx * side * (PATH_HALF_WIDTH + 0.9), z: a.z + ((b.z - a.z) * t) / len + nz * side * (PATH_HALF_WIDTH + 0.9) });
				carry = t + 11 - len;
			}
			if (carry >= len) carry -= len;
		}
		return list;
	})();

	/** Angle (sur l'ellipse de la place) par lequel le chemin arrive. */
	const entry = (() => {
		const q = PATH[PATH.length - 2];
		return Math.atan2((q.z - PLAZA.z) / PLAZA.rz, (q.x - PLAZA.x) / PLAZA.rx);
	})();
	/** Palissade basse autour de la place, ouverte au sud (le chemin) et au nord (les maisons). */
	const fence = (() => {
		const posts: { x: number; z: number; a: number }[] = [];
		const rx = PLAZA.rx + 1.6;
		const rz = PLAZA.rz + 1.6;
		for (let a = 0.12; a < Math.PI - 0.1; a += 0.09) {
			// Côté sud seulement (a entre 0 et π : z > centre), en laissant l'entrée.
			// Entrée du chemin.
			if (Math.abs(a - entry) < 0.42) continue;
			posts.push({ x: PLAZA.x + Math.cos(a) * rx, z: PLAZA.z + Math.sin(a) * rz, a });
		}
		return posts;
	})();

	/** Souches rongées en pointe et piles de bûches autour du village. */
	const at = (dx: number, dz: number) => ({ x: PLAZA.x + dx, z: PLAZA.z + dz });
	const STUMPS = [at(-21, 8), at(21, 8.5), at(-24, -7), at(24, -7), at(-13, 14), at(9, 14)];
	const PILES = [
		{ ...at(-16, 9.5), a: 0.4 },
		{ ...at(16, 10), a: -0.3 }
	];
</script>

{#if near}
	{#each HOUSES as house (house.kind)}
		<T.Group position={[house.x, LAND_Y, house.z]} rotation.y={house.angle}>
			<LogHouse {house} {time} />
		</T.Group>
		{#if labels}
			<HTML position={[house.x, LAND_Y + (house.kind === 'pingouin' || house.kind === 'aquarium' ? 6.2 : 5.3), house.z]} center pointerEvents="none" zIndexRange={[5, 0]}>
				<div class="label" class:home={house.kind === 'pingouin'}>{house.label}</div>
			</HTML>
		{/if}
	{/each}

	<!-- Le totem de la place : rondins sculptés empilés, une queue de castor au sommet -->
	<T.Group position={[PLAZA.x, LAND_Y, PLAZA.z]}>
		<T.Mesh position.y={0.15} receiveShadow>
			<T.CylinderGeometry args={[1.5, 1.7, 0.3, 14]} />
			<T.MeshStandardMaterial color="#8f8a80" flatShading />
		</T.Mesh>
		{#each [['#9c6b3c', 0.75, 1.1], ['#b98a55', 0.65, 0.9], ['#8a5a35', 0.7, 1], ['#c49a62', 0.55, 0.8]] as [color, r, h], i (i)}
			<T.Mesh position.y={0.3 + [0, 1.1, 2, 3][i] + (h as number) / 2} castShadow>
				<T.CylinderGeometry args={[r as number, (r as number) * 1.08, h as number, 9]} />
				<T.MeshStandardMaterial color={color as string} flatShading />
			</T.Mesh>
		{/each}
		<!-- Visage sculpté du castor sur le totem (yeux, dents) -->
		{#each [-1, 1] as side (side)}
			<T.Mesh position={[side * 0.25, 2.85, 0.62]}>
				<T.SphereGeometry args={[0.12, 6, 4]} />
				<T.MeshStandardMaterial color="#2f2219" />
			</T.Mesh>
			<T.Mesh position={[side * 0.07, 2.5, 0.68]}>
				<T.BoxGeometry args={[0.12, 0.26, 0.06]} />
				<T.MeshStandardMaterial color="#fff6e0" />
			</T.Mesh>
		{/each}
		<T.Mesh position={[0, 4.55, 0]} rotation.x={0.25} scale={[1, 1, 1.3]} castShadow>
			<T.CylinderGeometry args={[0.6, 0.6, 0.14, 10]} />
			<T.MeshStandardMaterial color="#4b3526" flatShading />
		</T.Mesh>
		<!-- Bancs en rondins autour -->
		{#each [0.6, 2.2, 3.8, 5.3] as a (a)}
			<T.Mesh position={[Math.cos(a) * 3, 0.25, Math.sin(a) * 2.6]} rotation.y={-a} rotation.z={Math.PI / 2} castShadow>
				<T.CylinderGeometry args={[0.25, 0.25, 1.6, 7]} />
				<T.MeshStandardMaterial color="#9c6b3c" flatShading />
			</T.Mesh>
		{/each}
	</T.Group>

	<!-- Palissade -->
	{#each fence as post, i (i)}
		<T.Mesh position={[post.x, LAND_Y + 0.45, post.z]} castShadow>
			<T.CylinderGeometry args={[0.12, 0.14, 0.9, 6]} />
			<T.MeshStandardMaterial color="#8f6236" flatShading />
		</T.Mesh>
		{#if i > 0 && Math.abs(fence[i - 1].a - post.a) < 0.1}
			{@const prev = fence[i - 1]}
			{@const len = Math.hypot(post.x - prev.x, post.z - prev.z)}
			<T.Mesh
				position={[(post.x + prev.x) / 2, LAND_Y + 0.6, (post.z + prev.z) / 2]}
				rotation.y={-Math.atan2(post.z - prev.z, post.x - prev.x)}
				rotation.z={Math.PI / 2}
			>
				<T.CylinderGeometry args={[0.07, 0.07, len, 5]} />
				<T.MeshStandardMaterial color="#a0703f" flatShading />
			</T.Mesh>
		{/if}
	{/each}

	<!-- Lanternes le long du chemin -->
	{#each lanterns as l, i (i)}
		<T.Group position={[l.x, LAND_Y, l.z]}>
			<T.Mesh position.y={0.9} castShadow>
				<T.CylinderGeometry args={[0.08, 0.1, 1.8, 6]} />
				<T.MeshStandardMaterial color="#6e4426" flatShading />
			</T.Mesh>
			<T.Mesh position.y={1.95}>
				<T.BoxGeometry args={[0.32, 0.36, 0.32]} />
				<T.MeshStandardMaterial color="#ffe08a" emissive="#ffb84a" emissiveIntensity={0.8 + Math.sin(time * 3 + i) * 0.15} />
			</T.Mesh>
			<T.Mesh position.y={2.2}>
				<T.ConeGeometry args={[0.28, 0.2, 4]} />
				<T.MeshStandardMaterial color="#4b3526" flatShading />
			</T.Mesh>
		</T.Group>
	{/each}

	<!-- Panneau au début du chemin, près du ponton -->
	<T.Group position={[PATH[1].x - 2.6, LAND_Y, PATH[1].z - 0.6]}>
		<T.Mesh position.y={0.8} castShadow>
			<T.BoxGeometry args={[0.14, 1.6, 0.14]} />
			<T.MeshStandardMaterial color="#6e4426" />
		</T.Mesh>
		<T.Mesh position={[0.35, 1.35, 0.05]} castShadow>
			<T.BoxGeometry args={[1.5, 0.5, 0.08]} />
			<T.MeshStandardMaterial color="#c49a62" flatShading />
		</T.Mesh>
	</T.Group>
	{#if Math.hypot(focus.x - PATH[1].x, focus.z - PATH[1].z) < 25}
		<HTML position={[PATH[1].x - 2.2, LAND_Y + 2.1, PATH[1].z - 0.5]} center pointerEvents="none" zIndexRange={[5, 0]}>
			<div class="label sign">Ville des castors ↑</div>
		</HTML>
	{/if}

	<!-- Souches rongées en pointe, piles de bûches -->
	{#each STUMPS as s, i (i)}
		<T.Group position={[s.x, LAND_Y, s.z]}>
			<T.Mesh position.y={0.3} castShadow>
				<T.CylinderGeometry args={[0.35, 0.42, 0.6, 8]} />
				<T.MeshStandardMaterial color="#8a5a35" flatShading />
			</T.Mesh>
			<T.Mesh position.y={0.78}>
				<T.ConeGeometry args={[0.35, 0.4, 8]} />
				<T.MeshStandardMaterial color="#e0bf86" flatShading />
			</T.Mesh>
			{#each [0, 1, 2] as k (k)}
				<T.Mesh position={[Math.cos(k * 2.1 + i) * 0.7, 0.04, Math.sin(k * 2.1 + i) * 0.6]} rotation.y={k + i}>
					<T.BoxGeometry args={[0.16, 0.05, 0.1]} />
					<T.MeshStandardMaterial color="#e0bf86" />
				</T.Mesh>
			{/each}
		</T.Group>
	{/each}
	{#each PILES as pile, i (i)}
		<T.Group position={[pile.x, LAND_Y, pile.z]} rotation.y={pile.a}>
			{#each [[-0.42, 0.22], [0, 0.22], [0.42, 0.22], [-0.21, 0.58], [0.21, 0.58], [0, 0.94]] as [x, y], k (k)}
				<T.Mesh position={[x, y, 0]} rotation.x={Math.PI / 2} castShadow>
					<T.CylinderGeometry args={[0.2, 0.2, 1.8, 7]} />
					<T.MeshStandardMaterial color={k % 2 ? '#9c6b3c' : '#8a5a35'} flatShading />
				</T.Mesh>
			{/each}
		</T.Group>
	{/each}

	<!-- Les castors -->
	{#each BEAVERS as beaver, i (i)}
		{@const pose = beaverPose(beaver, time)}
		<T.Group position={[pose.x, LAND_Y, pose.z]} rotation.y={pose.heading} scale={beaver.size}>
			<Beaver walking={pose.walking} stride={pose.stride} {time} log={beaver.log} blink={i * 0.37} />
		</T.Group>
	{/each}
{/if}

<style>
	.label {
		padding: 3px 10px;
		border-radius: 999px;
		background: rgba(255, 250, 240, 0.92);
		color: #5a3b22;
		font-weight: 800;
		font-size: 0.85rem;
		white-space: nowrap;
		box-shadow: 0 2px 0 rgba(0, 0, 0, 0.2);
		user-select: none;
	}
	.label.home {
		background: #f5c518;
		color: #3a3226;
	}
	.label.sign {
		background: #c49a62;
		color: #fffaf0;
	}
</style>
