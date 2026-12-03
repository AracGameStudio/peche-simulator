<script lang="ts">
	import { T } from '@threlte/core';
	import { dieLook } from '$lib/game/gear';

	let { faces, size = 0.14 }: { faces: number; size?: number } = $props();
	const look = $derived(dieLook(faces));
</script>

{#if look.shape === 'coin'}
	<!-- Pièce : un disque doré avec un rebord -->
	<T.Mesh rotation.x={0.35} castShadow><T.CylinderGeometry args={[size * 0.95, size * 0.95, size * 0.22, 16]} /><T.MeshStandardMaterial color={look.color} flatShading metalness={0.5} roughness={0.35} /></T.Mesh>
	<T.Mesh rotation.x={0.35} position.y={0.001}><T.CylinderGeometry args={[size * 0.62, size * 0.62, size * 0.24, 16]} /><T.MeshStandardMaterial color="#c48d2c" flatShading metalness={0.5} roughness={0.35} /></T.Mesh>
{:else if look.shape === 'tetra'}
	<T.Mesh castShadow><T.TetrahedronGeometry args={[size * 1.2, 0]} /><T.MeshStandardMaterial color={look.color} flatShading /></T.Mesh>
{:else if look.shape === 'cube'}
	<T.Mesh castShadow><T.BoxGeometry args={[size * 1.3, size * 1.3, size * 1.3]} /><T.MeshStandardMaterial color={look.color} flatShading /></T.Mesh>
{:else if look.shape === 'octa'}
	<T.Mesh castShadow><T.OctahedronGeometry args={[size, 0]} /><T.MeshStandardMaterial color={look.color} flatShading /></T.Mesh>
{:else if look.shape === 'deca'}
	<!-- d10 : deux pyramides pentagonales collées -->
	<T.Mesh position.y={size * 0.35} castShadow><T.ConeGeometry args={[size, size * 0.7, 5]} /><T.MeshStandardMaterial color={look.color} flatShading /></T.Mesh>
	<T.Mesh position.y={-size * 0.35} rotation.x={Math.PI} castShadow><T.ConeGeometry args={[size, size * 0.7, 5]} /><T.MeshStandardMaterial color={look.color} flatShading /></T.Mesh>
{:else if look.shape === 'dodeca'}
	<T.Mesh castShadow><T.DodecahedronGeometry args={[size, 0]} /><T.MeshStandardMaterial color={look.color} flatShading /></T.Mesh>
{:else}
	<T.Mesh castShadow><T.IcosahedronGeometry args={[size * 1.1, 0]} /><T.MeshStandardMaterial color={look.color} flatShading metalness={0.3} /></T.Mesh>
{/if}
