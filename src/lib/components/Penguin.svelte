<script lang="ts">
	import { T } from '@threlte/core';
	import CuteEye from './CuteEye.svelte';
	import type { Outfit } from '$lib/game/wardrobe';

	/**
	 * Le pingouin et ses habits, regardant vers +z, les pieds en y = 0.
	 * Utilisé par le pêcheur sur le bateau et par l'aperçu de l'inventaire.
	 */
	let { outfit, flipperLift = 0 }: { outfit: Outfit; flipperLift?: number } = $props();

	const BLACK = '#23263a';
	const WHITE = '#f4f1ea';
	const BEAK = '#f39c32';

	/** Couleurs du vêtement du corps (null = pingouin tout nu, nageoires noires). */
	const TOPS: Record<string, { main: string; sleeve: string; trim?: string }> = {
		cire: { main: '#f5c518', sleeve: '#f5c518' },
		mariniere: { main: '#f7f4ec', sleeve: '#f7f4ec', trim: '#2a3f7a' },
		pull: { main: '#b8473a', sleeve: '#b8473a', trim: '#8e3329' },
		gilet: { main: '#f07a24', sleeve: BLACK, trim: '#2b2b38' }
	};
	const top = $derived(outfit.body ? TOPS[outfit.body] : undefined);
	/** Le gilet laisse voir le ventre et les nageoires ; les autres couvrent tout le corps. */
	const covered = $derived(!!top && outfit.body !== 'gilet');
</script>

<!-- Pattes -->
{#each [-1, 1] as side (side)}
	<T.Mesh position={[side * 0.15, 0.05, 0.12]} scale={[1, 0.45, 1.5]} castShadow>
		<T.SphereGeometry args={[0.1, 8, 6]} />
		<T.MeshStandardMaterial color={BEAK} flatShading />
	</T.Mesh>
{/each}
<!-- Corps noir -->
<T.Mesh position.y={0.55} scale={[1, 1.25, 0.95]} castShadow>
	<T.SphereGeometry args={[0.36, 10, 8]} />
	<T.MeshStandardMaterial color={BLACK} flatShading />
</T.Mesh>

{#if covered && top}
	<!-- Vêtement long (ciré, marinière, pull) : un peu évasé en bas -->
	<T.Mesh position.y={0.42} castShadow>
		<T.CylinderGeometry args={[0.35, 0.44, 0.58, 10]} />
		<T.MeshStandardMaterial color={top.main} flatShading />
	</T.Mesh>
	<T.Mesh position.y={0.7} castShadow>
		<T.SphereGeometry args={[0.355, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
		<T.MeshStandardMaterial color={top.main} flatShading />
	</T.Mesh>
	{#if outfit.body === 'mariniere' && top.trim}
		<!-- Rayures bleues de la marinière -->
		{#each [0.2, 0.34, 0.48, 0.62] as y (y)}
			<T.Mesh position.y={y}>
				<T.CylinderGeometry args={[0.44 - (y - 0.11) * 0.155 + 0.008, 0.44 - (y - 0.13) * 0.155 + 0.008, 0.045, 10]} />
				<T.MeshStandardMaterial color={top.trim} flatShading />
			</T.Mesh>
		{/each}
	{:else if outfit.body === 'pull' && top.trim}
		<!-- Bas côtelé et col roulé du pull -->
		<T.Mesh position.y={0.16}>
			<T.CylinderGeometry args={[0.44, 0.45, 0.08, 10]} />
			<T.MeshStandardMaterial color={top.trim} flatShading />
		</T.Mesh>
		<T.Mesh position.y={0.95} rotation.x={Math.PI / 2}>
			<T.TorusGeometry args={[0.2, 0.06, 6, 12]} />
			<T.MeshStandardMaterial color={top.trim} flatShading />
		</T.Mesh>
	{/if}
	{#if outfit.body === 'cire'}
		<!-- Ventre blanc qui dépasse de l'ouverture du ciré, et boutons -->
		<T.Mesh position={[0, 0.62, 0.27]} scale={[0.7, 1, 0.4]}>
			<T.SphereGeometry args={[0.2, 8, 6]} />
			<T.MeshStandardMaterial color={WHITE} flatShading />
		</T.Mesh>
		{#each [0.36, 0.24] as y (y)}
			<T.Mesh position={[0.13, y, 0.37]}>
				<T.SphereGeometry args={[0.03, 6, 4]} />
				<T.MeshStandardMaterial color="#2b2b38" />
			</T.Mesh>
		{/each}
	{/if}
{:else}
	<!-- Ventre blanc de pingouin -->
	<T.Mesh position={[0, 0.5, 0.13]} scale={[0.82, 1.1, 0.75]}>
		<T.SphereGeometry args={[0.3, 10, 8]} />
		<T.MeshStandardMaterial color={WHITE} flatShading />
	</T.Mesh>
	{#if outfit.body === 'gilet' && top}
		<!-- Gilet de sauvetage : deux gros pans orange et des sangles -->
		{#each [-1, 1] as side (side)}
			<T.Mesh position={[side * 0.25, 0.6, 0.1]} rotation.y={side * 0.7} scale={[0.75, 1.15, 0.9]} castShadow>
				<T.BoxGeometry args={[0.24, 0.42, 0.22]} />
				<T.MeshStandardMaterial color={top.main} flatShading />
			</T.Mesh>
		{/each}
		<T.Mesh position={[0, 0.62, -0.13]} castShadow>
			<T.BoxGeometry args={[0.5, 0.48, 0.2]} />
			<T.MeshStandardMaterial color={top.main} flatShading />
		</T.Mesh>
		{#each [0.5, 0.68] as y (y)}
			<T.Mesh position={[0, y, 0.24]}>
				<T.BoxGeometry args={[0.36, 0.035, 0.03]} />
				<T.MeshStandardMaterial color={top.trim} />
			</T.Mesh>
		{/each}
	{/if}
{/if}

<!-- Nageoires (dans des manches si le vêtement en a) ; pivot à l'épaule -->
{#each [-1, 1] as side (side)}
	<T.Group position={[side * 0.34, 0.78, 0]} rotation.z={side * (0.25 + flipperLift)}>
		<T.Mesh position.y={-0.2} scale={[0.35, 1, 0.7]} castShadow>
			<T.SphereGeometry args={[0.2, 8, 6]} />
			<T.MeshStandardMaterial color={covered && top ? top.sleeve : BLACK} flatShading />
		</T.Mesh>
		<T.Mesh position.y={-0.38} scale={[0.3, 0.6, 0.6]}>
			<T.SphereGeometry args={[0.16, 8, 6]} />
			<T.MeshStandardMaterial color={BLACK} flatShading />
		</T.Mesh>
	</T.Group>
{/each}

{#if outfit.neck === 'echarpe'}
	<!-- Écharpe rouge et blanche, un pan qui pend devant -->
	<T.Mesh position.y={0.9} rotation.x={Math.PI / 2}>
		<T.TorusGeometry args={[0.22, 0.065, 6, 12]} />
		<T.MeshStandardMaterial color="#d8423a" flatShading />
	</T.Mesh>
	<T.Mesh position={[0.12, 0.74, 0.27]} rotation={[0.25, 0, -0.15]}>
		<T.BoxGeometry args={[0.1, 0.28, 0.04]} />
		<T.MeshStandardMaterial color="#d8423a" flatShading />
	</T.Mesh>
	<T.Mesh position={[0.135, 0.62, 0.3]} rotation={[0.25, 0, -0.15]}>
		<T.BoxGeometry args={[0.105, 0.04, 0.045]} />
		<T.MeshStandardMaterial color={WHITE} flatShading />
	</T.Mesh>
{:else if outfit.neck === 'noeud'}
	<!-- Nœud papillon -->
	{#each [-1, 1] as side (side)}
		<T.Mesh position={[side * 0.07, 0.9, 0.3]} rotation.z={side * Math.PI / 2}>
			<T.ConeGeometry args={[0.06, 0.12, 4]} />
			<T.MeshStandardMaterial color="#c2304f" flatShading />
		</T.Mesh>
	{/each}
	<T.Mesh position={[0, 0.9, 0.31]}>
		<T.SphereGeometry args={[0.035, 6, 4]} />
		<T.MeshStandardMaterial color="#9b2240" />
	</T.Mesh>
{/if}

<!-- Tête, un peu levée vers la caméra pour qu'on voie le visage sous le chapeau -->
<T.Group position.y={1.08} rotation.x={-0.45}>
	<T.Mesh castShadow>
		<T.SphereGeometry args={[0.27, 10, 8]} />
		<T.MeshStandardMaterial color={BLACK} flatShading />
	</T.Mesh>
	<!-- Visage blanc -->
	<T.Mesh position={[0, -0.03, 0.14]} scale={[1, 0.85, 0.6]}>
		<T.SphereGeometry args={[0.2, 10, 8]} />
		<T.MeshStandardMaterial color={WHITE} flatShading />
	</T.Mesh>
	<!-- Gros yeux ronds qui clignent -->
	{#each [-1, 1] as side (side)}
		<CuteEye position={[side * 0.092, 0.035, 0.215]} rotation={[0, side * 0.32, 0]} size={0.078} offset={0.7} />
		<!-- Joues roses -->
		<T.Mesh position={[side * 0.16, -0.075, 0.2]} scale={[1, 0.6, 0.4]}>
			<T.SphereGeometry args={[0.04, 6, 4]} />
			<T.MeshStandardMaterial color="#f29bb0" />
		</T.Mesh>
	{/each}
	<!-- Bec -->
	<T.Mesh position={[0, -0.075, 0.3]} rotation.x={Math.PI / 2} scale={[1.3, 1, 0.7]}>
		<T.ConeGeometry args={[0.06, 0.14, 6]} />
		<T.MeshStandardMaterial color={BEAK} flatShading />
	</T.Mesh>

	{#if outfit.head === 'chapeau-marin'}
		<!-- Chapeau de marin jaune : dôme + large bord, plus long derrière -->
		<T.Mesh position={[0, 0.12, -0.04]} rotation.x={-0.25} castShadow>
			<T.SphereGeometry args={[0.24, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
			<T.MeshStandardMaterial color="#f5c518" flatShading />
		</T.Mesh>
		<T.Mesh position={[0, 0.13, -0.08]} rotation.x={-0.3} scale={[1, 1, 1.2]} castShadow>
			<T.CylinderGeometry args={[0.31, 0.33, 0.03, 12]} />
			<T.MeshStandardMaterial color="#f5c518" flatShading />
		</T.Mesh>
	{:else if outfit.head === 'bonnet'}
		<!-- Bonnet de laine à revers et pompon -->
		<T.Group position={[0, 0.1, -0.04]} rotation.x={-0.25}>
			<T.Mesh castShadow>
				<T.SphereGeometry args={[0.255, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
				<T.MeshStandardMaterial color="#2f8f8a" flatShading />
			</T.Mesh>
			<T.Mesh position.y={0.03}>
				<T.CylinderGeometry args={[0.265, 0.27, 0.09, 12]} />
				<T.MeshStandardMaterial color="#246f6b" flatShading />
			</T.Mesh>
			<T.Mesh position.y={0.29} castShadow>
				<T.IcosahedronGeometry args={[0.075, 0]} />
				<T.MeshStandardMaterial color={WHITE} flatShading />
			</T.Mesh>
		</T.Group>
	{:else if outfit.head === 'casquette'}
		<!-- Casquette bleue, visière vers l'avant -->
		<T.Group position={[0, 0.12, -0.03]} rotation.x={-0.2}>
			<T.Mesh castShadow>
				<T.SphereGeometry args={[0.245, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
				<T.MeshStandardMaterial color="#3567b5" flatShading />
			</T.Mesh>
			<!-- Visière : un disque aplati dont l'arrière se cache sous la calotte -->
			<T.Mesh position={[0, 0.02, 0.2]} rotation.x={0.3} scale={[1, 1, 0.85]} castShadow>
				<T.CylinderGeometry args={[0.18, 0.18, 0.025, 12]} />
				<T.MeshStandardMaterial color="#2a5296" flatShading />
			</T.Mesh>
			<T.Mesh position.y={0.245}>
				<T.SphereGeometry args={[0.03, 6, 4]} />
				<T.MeshStandardMaterial color="#2a5296" />
			</T.Mesh>
		</T.Group>
	{:else if outfit.head === 'chapeau-paille'}
		<!-- Chapeau de paille à ruban rouge -->
		<T.Group position={[0, 0.17, -0.04]} rotation.x={-0.25}>
			<T.Mesh castShadow>
				<T.CylinderGeometry args={[0.42, 0.42, 0.025, 14]} />
				<T.MeshStandardMaterial color="#e8c876" flatShading />
			</T.Mesh>
			<T.Mesh position.y={0.08} castShadow>
				<T.CylinderGeometry args={[0.19, 0.22, 0.16, 12]} />
				<T.MeshStandardMaterial color="#e8c876" flatShading />
			</T.Mesh>
			<T.Mesh position.y={0.03}>
				<T.CylinderGeometry args={[0.225, 0.225, 0.05, 12]} />
				<T.MeshStandardMaterial color="#c9393a" flatShading />
			</T.Mesh>
		</T.Group>
	{/if}
</T.Group>
