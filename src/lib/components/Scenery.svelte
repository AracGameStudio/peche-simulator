<script lang="ts">
	import { T, useTask } from '@threlte/core';
	import type { ZoneId } from '$lib/game/data';

	let { zone }: { zone: ZoneId } = $props();

	// Générateur pseudo-aléatoire fixe : le décor est le même à chaque visite.
	function seeded(seed: number) {
		return () => {
			seed = (seed * 16807) % 2147483647;
			return (seed - 1) / 2147483646;
		};
	}
	const rand = seeded(42);
	const range = <T,>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i));

	const riverTrees = range(26, (i) => i).map((i) => ({
		x: -40 + i * 3.2 + rand() * 1.5,
		z: i % 2 === 0 ? -6 - rand() * 4 : 7 + rand() * 4,
		s: 0.8 + rand() * 0.6
	}));
	const reeds = range(30, () => ({ x: -20 + rand() * 40, z: rand() < 0.5 ? -4.6 : 5.6, h: 0.5 + rand() * 0.5 }));

	const lakeTrees = range(60, (i) => {
		const a = (i / 60) * Math.PI * 2 + rand() * 0.05;
		const r = 15 + rand() * 5;
		return { x: Math.cos(a) * r, z: Math.sin(a) * r, s: 1 + rand() * 0.8 };
	});
	const mountains = range(14, (i) => {
		const a = (i / 14) * Math.PI * 2;
		return { x: Math.cos(a) * 42, z: Math.sin(a) * 42, h: 12 + rand() * 14, r: 10 + rand() * 6 };
	});
	const lilies = range(14, () => ({ x: -8 + rand() * 16, z: 2.5 + rand() * 5 }));

	const houses = range(18, (i) => ({
		x: -45 + i * 5.5 + rand() * 2,
		z: i % 2 === 0 ? -11 - rand() * 2.5 : 12.5 + rand() * 2.5,
		w: 2 + rand() * 1.5,
		h: 1.5 + rand() * 1.5,
		color: ['#e8d8b8', '#d9b99b', '#f0e6d2', '#c9a27e'][i % 4]
	}));

	const buoys = range(6, () => ({ x: -14 + rand() * 28, z: 4 + rand() * 6 }));
	const whitecaps = range(40, () => ({ x: -35 + rand() * 70, z: -25 + rand() * 50, phase: rand() * 6.28, s: 0.6 + rand() }));

	let time = $state(0);
	useTask((delta) => {
		time += delta;
	});
</script>

{#if zone === 'riviere'}
	<!-- Rivière étroite qui coule le long de l'axe x, berges herbeuses. -->
	{#each [-1, 1] as side (side)}
		<T.Mesh position={[0, 0.1, side * (side < 0 ? 12 : 13)]} receiveShadow>
			<T.BoxGeometry args={[200, 0.6, 16]} />
			<T.MeshStandardMaterial color="#6fae4f" flatShading />
		</T.Mesh>
		<T.Mesh position={[0, 0.02, side * (side < 0 ? 4.4 : 5.4)]} rotation.x={side * 0.4} receiveShadow>
			<T.BoxGeometry args={[200, 0.3, 1.2]} />
			<T.MeshStandardMaterial color="#c8b07a" flatShading />
		</T.Mesh>
	{/each}
	{#each riverTrees as tree, i (i)}
		<T.Group position={[tree.x, 0.4, tree.z]} scale={tree.s}>
			<T.Mesh position.y={0.6} castShadow>
				<T.CylinderGeometry args={[0.12, 0.18, 1.2, 5]} />
				<T.MeshStandardMaterial color="#7a5230" flatShading />
			</T.Mesh>
			<T.Mesh position.y={1.6} castShadow>
				<T.DodecahedronGeometry args={[0.9, 0]} />
				<T.MeshStandardMaterial color={i % 3 ? '#3f8f3a' : '#57a843'} flatShading />
			</T.Mesh>
		</T.Group>
	{/each}
	{#each reeds as reed, i (i)}
		<T.Mesh position={[reed.x, reed.h / 2, reed.z]}>
			<T.CylinderGeometry args={[0.02, 0.03, reed.h, 4]} />
			<T.MeshStandardMaterial color="#6b8e23" />
		</T.Mesh>
	{/each}
{:else if zone === 'lac'}
	<!-- Grand lac entouré de sapins et de montagnes. -->
	<T.Mesh rotation.x={-Math.PI / 2} position.y={0.05}>
		<T.RingGeometry args={[14, 120, 48]} />
		<T.MeshStandardMaterial color="#5f9a48" flatShading />
	</T.Mesh>
	{#each lakeTrees as tree, i (i)}
		<T.Mesh position={[tree.x, tree.s * 1.2, tree.z]} castShadow>
			<T.ConeGeometry args={[0.7 * tree.s, 2.4 * tree.s, 6]} />
			<T.MeshStandardMaterial color={i % 2 ? '#2d6b3a' : '#3a7d45'} flatShading />
		</T.Mesh>
	{/each}
	{#each mountains as m, i (i)}
		<T.Mesh position={[m.x, m.h / 2, m.z]}>
			<T.ConeGeometry args={[m.r, m.h, 5]} />
			<T.MeshStandardMaterial color="#8a96a3" flatShading />
		</T.Mesh>
		<T.Mesh position={[m.x, m.h * 0.85, m.z]}>
			<T.ConeGeometry args={[m.r * 0.3, m.h * 0.3, 5]} />
			<T.MeshStandardMaterial color="#f4f7f8" flatShading />
		</T.Mesh>
	{/each}
	{#each lilies as lily, i (i)}
		<T.Mesh position={[lily.x, 0.01, lily.z]} rotation.x={-Math.PI / 2}>
			<T.CircleGeometry args={[0.25, 7, 0.4, Math.PI * 1.8]} />
			<T.MeshStandardMaterial color="#4f9a3a" />
		</T.Mesh>
	{/each}
{:else if zone === 'fleuve'}
	<!-- Fleuve large, quais et maisons sur les deux rives, un pont au loin. -->
	{#each [-1, 1] as side (side)}
		<T.Mesh position={[0, 0.3, side * (side < 0 ? 17 : 18)]} receiveShadow>
			<T.BoxGeometry args={[220, 1, 16]} />
			<T.MeshStandardMaterial color="#9a9a8e" flatShading />
		</T.Mesh>
	{/each}
	{#each houses as h, i (i)}
		<T.Group position={[h.x, 0.8, h.z]}>
			<T.Mesh position.y={h.h / 2} castShadow>
				<T.BoxGeometry args={[h.w, h.h, 2]} />
				<T.MeshStandardMaterial color={h.color} flatShading />
			</T.Mesh>
			<T.Mesh position.y={h.h + 0.5} rotation.y={Math.PI / 4} castShadow>
				<T.ConeGeometry args={[h.w * 0.85, 1, 4]} />
				<T.MeshStandardMaterial color="#9c4a32" flatShading />
			</T.Mesh>
		</T.Group>
	{/each}
	<T.Group position.x={-22}>
		<T.Mesh position.y={2.4} castShadow>
			<T.BoxGeometry args={[3, 0.5, 30]} />
			<T.MeshStandardMaterial color="#b8a88a" flatShading />
		</T.Mesh>
		{#each [-7, 0, 7] as z (z)}
			<T.Mesh position={[0, 1, z]}>
				<T.BoxGeometry args={[2, 2.6, 1.2]} />
				<T.MeshStandardMaterial color="#a89878" flatShading />
			</T.Mesh>
		{/each}
	</T.Group>
{:else if zone === 'mer'}
	<!-- Pleine mer : une île avec un phare à l'horizon, des bouées. -->
	<T.Group position={[-20, 0, -28]}>
		<T.Mesh position.y={0.5}>
			<T.CylinderGeometry args={[9, 11, 2, 10]} />
			<T.MeshStandardMaterial color="#c8b07a" flatShading />
		</T.Mesh>
		<T.Mesh position.y={5}>
			<T.CylinderGeometry args={[0.9, 1.3, 8, 8]} />
			<T.MeshStandardMaterial color="#f2f2ee" flatShading />
		</T.Mesh>
		<T.Mesh position.y={6.5}>
			<T.CylinderGeometry args={[1.05, 1.15, 1.2, 8]} />
			<T.MeshStandardMaterial color="#c0392b" flatShading />
		</T.Mesh>
		<T.Mesh position.y={9.4}>
			<T.ConeGeometry args={[1.1, 1.2, 8]} />
			<T.MeshStandardMaterial color="#c0392b" flatShading emissive="#f5d76e" emissiveIntensity={0.3} />
		</T.Mesh>
	</T.Group>
	{#each buoys as b, i (i)}
		<T.Group position={[b.x, Math.sin(time * 1.5 + i) * 0.1, b.z]} rotation.z={Math.sin(time + i) * 0.15}>
			<T.Mesh position.y={0.3}>
				<T.CylinderGeometry args={[0.25, 0.35, 0.7, 8]} />
				<T.MeshStandardMaterial color={i % 2 ? '#e74c3c' : '#2ecc71'} flatShading />
			</T.Mesh>
		</T.Group>
	{/each}
{:else if zone === 'ocean'}
	<!-- Océan : rien à l'horizon, juste la houle et l'écume. -->
	{#each whitecaps as cap, i (i)}
		<T.Mesh
			position={[cap.x + Math.sin(time * 0.3 + cap.phase) * 0.8, 0.02, cap.z]}
			rotation.x={-Math.PI / 2}
			scale={[cap.s * (0.8 + 0.4 * Math.sin(time * 1.2 + cap.phase)), cap.s * 0.12, 1]}
		>
			<T.CircleGeometry args={[1, 6]} />
			<T.MeshBasicMaterial color="#e8f4f8" transparent opacity={0.3} />
		</T.Mesh>
	{/each}
{/if}
