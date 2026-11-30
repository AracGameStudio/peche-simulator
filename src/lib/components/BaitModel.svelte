<script lang="ts">
	import { T } from '@threlte/core';
	import type { BaitKind } from '$lib/game/gear';

	/** Petit modèle d'appât, centré sur l'origine (environ 0,2 de large). */
	let { kind }: { kind: BaitKind } = $props();

	const worms = [
		[-0.05, 0.3],
		[0.04, -0.4],
		[0.0, 1.2]
	];
</script>

{#if kind === 'pain'}
	<T.Mesh scale={[1, 0.7, 0.8]}>
		<T.DodecahedronGeometry args={[0.08, 0]} />
		<T.MeshStandardMaterial color="#e8c88a" flatShading />
	</T.Mesh>
{:else if kind === 'asticots' || kind === 'vers'}
	{#each worms as [x, r], i (i)}
		<T.Mesh position={[x, i * 0.02, (i - 1) * 0.04]} rotation.y={r} rotation.z={Math.PI / 2}>
			<T.CapsuleGeometry args={[kind === 'vers' ? 0.022 : 0.018, kind === 'vers' ? 0.14 : 0.06, 3, 6]} />
			<T.MeshStandardMaterial color={kind === 'vers' ? '#d97a86' : '#f3ecd6'} flatShading />
		</T.Mesh>
	{/each}
{:else if kind === 'leurre'}
	<T.Mesh rotation.z={Math.PI / 2} scale={[1, 1, 0.8]}>
		<T.CapsuleGeometry args={[0.035, 0.12, 3, 6]} />
		<T.MeshStandardMaterial color="#ff6fae" flatShading />
	</T.Mesh>
	<T.Mesh position={[-0.11, 0, 0]} rotation.z={-Math.PI / 2}>
		<T.ConeGeometry args={[0.04, 0.07, 4]} />
		<T.MeshStandardMaterial color="#ff6fae" flatShading />
	</T.Mesh>
{:else}
	<T.Mesh scale={[1.4, 0.25, 0.8]}>
		<T.SphereGeometry args={[0.07, 8, 6]} />
		<T.MeshStandardMaterial color="#f5c84a" metalness={0.9} roughness={0.2} emissive="#a07010" emissiveIntensity={0.35} />
	</T.Mesh>
{/if}
