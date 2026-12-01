<script lang="ts">
	import { T } from '@threlte/core';
	import type { ZoneId } from '$lib/game/data';
	import { MAPS } from '$lib/game/world';

	let { zone }: { zone: ZoneId } = $props();

	const map = $derived(MAPS[zone]);
	const hull = $derived(map.hull);
	const deck = $derived(map.deck);

	const HULL_COLORS: Record<ZoneId, string> = {
		riviere: '#8b5a2b',
		lac: '#f2f2ee',
		fleuve: '#2f4f3a',
		mer: '#a8322d',
		ocean: '#2b5c8a',
		marecage: '#4f6b3a',
		tropiques: '#f4f1ea',
		pole: '#c0392b'
	};
	const DECK_COLORS: Record<ZoneId, string> = {
		riviere: '#b07a45',
		lac: '#c9a46a',
		fleuve: '#8c6a43',
		mer: '#6f7a80',
		ocean: '#9a8a6a',
		marecage: '#8a7a50',
		tropiques: '#c9a46a',
		pole: '#7a8a90'
	};
	const CONTAINER_COLORS = ['#d35400', '#2471a3', '#1e8449', '#b7950b', '#7d3c98', '#c0392b'];
</script>

{#if zone === 'tropiques'}
	<!-- Catamaran : deux flotteurs sous une plateforme. -->
	{#each [-1, 1] as side (side)}
		<T.Mesh position={[0, (hull.height - 0.35) / 2 - 0.1, side * (hull.width / 2 - 0.4)]} castShadow>
			<T.BoxGeometry args={[hull.length, hull.height + 0.15, 0.8]} />
			<T.MeshStandardMaterial color={HULL_COLORS[zone]} flatShading />
		</T.Mesh>
		<T.Mesh position={[hull.length / 2, (hull.height - 0.35) / 2 - 0.1, side * (hull.width / 2 - 0.4)]} rotation.y={Math.PI / 4} castShadow>
			<T.BoxGeometry args={[0.56, hull.height + 0.15, 0.56]} />
			<T.MeshStandardMaterial color={HULL_COLORS[zone]} flatShading />
		</T.Mesh>
	{/each}
{:else}
	<!-- Coque : dépasse un peu sous l'eau, le pont est sur le dessus (y = hull.height). -->
	<T.Mesh position.y={(hull.height - 0.35) / 2} castShadow receiveShadow>
		<T.BoxGeometry args={[hull.length, hull.height + 0.35, hull.width]} />
		<T.MeshStandardMaterial color={HULL_COLORS[zone]} flatShading />
	</T.Mesh>
	<!-- Proue en pointe, côté +x. -->
	<T.Mesh position={[hull.length / 2, (hull.height - 0.35) / 2, 0]} rotation.y={Math.PI / 4} castShadow>
		<T.BoxGeometry args={[hull.width / Math.SQRT2, hull.height + 0.35, hull.width / Math.SQRT2]} />
		<T.MeshStandardMaterial color={HULL_COLORS[zone]} flatShading />
	</T.Mesh>
{/if}
<!-- Pont -->
<T.Mesh position.y={hull.height + 0.01} receiveShadow>
	<T.BoxGeometry args={[hull.length - 0.1, 0.03, hull.width - 0.1]} />
	<T.MeshStandardMaterial color={DECK_COLORS[zone]} flatShading />
</T.Mesh>
<!-- Bande jaune le long du bastingage : c'est là qu'on pêche. -->
<T.Mesh position={[(deck.xMin + deck.xMax) / 2, hull.height + 0.03, deck.zMax + 0.12]}>
	<T.BoxGeometry args={[deck.xMax - deck.xMin, 0.02, 0.12]} />
	<T.MeshStandardMaterial color="#f0c040" />
</T.Mesh>

{#if zone === 'riviere'}
	<!-- Barque : un banc et deux rames. -->
	<T.Mesh position={[0.9, hull.height + 0.15, 0]} castShadow>
		<T.BoxGeometry args={[0.3, 0.06, hull.width - 0.1]} />
		<T.MeshStandardMaterial color="#6e4a26" flatShading />
	</T.Mesh>
	{#each [-1, 1] as side (side)}
		<T.Mesh position={[0.3, hull.height + 0.1, side * (hull.width / 2 + 0.3)]} rotation.y={side * 0.3} rotation.z={0.1} castShadow>
			<T.BoxGeometry args={[1.6, 0.04, 0.1]} />
			<T.MeshStandardMaterial color="#c49a6c" flatShading />
		</T.Mesh>
	{/each}
{:else if zone === 'lac'}
	<!-- Bateau à moteur : pare-brise à l'avant, moteur hors-bord à l'arrière. -->
	<T.Mesh position={[1.45, hull.height + 0.3, 0]} rotation.z={0.5}>
		<T.BoxGeometry args={[0.05, 0.6, hull.width - 0.2]} />
		<T.MeshStandardMaterial color="#9fd3e8" transparent opacity={0.6} />
	</T.Mesh>
	<T.Mesh position={[-hull.length / 2 - 0.15, hull.height + 0.1, 0]} castShadow>
		<T.BoxGeometry args={[0.35, 0.6, 0.35]} />
		<T.MeshStandardMaterial color="#222" flatShading />
	</T.Mesh>
	<T.Mesh position={[-hull.length / 2 + 0.05, hull.height + 0.06, 0]}>
		<T.BoxGeometry args={[0.1, 0.1, hull.width]} />
		<T.MeshStandardMaterial color="#1f6fb2" />
	</T.Mesh>
{:else if zone === 'fleuve'}
	<!-- Péniche : cabine à l'avant, bande rouge, pots de fleurs. -->
	<T.Mesh position={[3.2, hull.height + 0.55, 0]} castShadow>
		<T.BoxGeometry args={[2, 1.1, hull.width - 0.3]} />
		<T.MeshStandardMaterial color="#f3e9d2" flatShading />
	</T.Mesh>
	<T.Mesh position={[3.2, hull.height + 1.15, 0]} castShadow>
		<T.BoxGeometry args={[2.2, 0.1, hull.width - 0.1]} />
		<T.MeshStandardMaterial color="#2f4f3a" flatShading />
	</T.Mesh>
	<T.Mesh position={[0, hull.height - 0.15, hull.width / 2 + 0.01]}>
		<T.BoxGeometry args={[hull.length, 0.12, 0.02]} />
		<T.MeshStandardMaterial color="#b03a2e" />
	</T.Mesh>
	{#each [-3.3, -1.5, 0.5] as x (x)}
		<T.Group position={[x, hull.height, -hull.width / 2 + 0.25]}>
			<T.Mesh position.y={0.12} castShadow>
				<T.CylinderGeometry args={[0.15, 0.11, 0.24, 6]} />
				<T.MeshStandardMaterial color="#b5651d" flatShading />
			</T.Mesh>
			<T.Mesh position.y={0.32} castShadow>
				<T.DodecahedronGeometry args={[0.17, 0]} />
				<T.MeshStandardMaterial color={x > 0 ? '#e84a8a' : '#e8c23a'} flatShading />
			</T.Mesh>
		</T.Group>
	{/each}
{:else if zone === 'mer'}
	<!-- Cargo : conteneurs empilés à l'arrière du pont, passerelle à l'avant. -->
	{#each [-6.2, -4.6, -3, -1.4, 0.2, 1.8, 3.4] as x, i (x)}
		{#each [0, 1] as level (level)}
			{#if (i + level) % 3 !== 2}
				<T.Mesh position={[x, hull.height + 0.4 + level * 0.8, -1.05]} castShadow>
					<T.BoxGeometry args={[1.5, 0.78, 1.9]} />
					<T.MeshStandardMaterial color={CONTAINER_COLORS[(i * 2 + level) % CONTAINER_COLORS.length]} flatShading />
				</T.Mesh>
			{/if}
		{/each}
	{/each}
	<T.Mesh position={[5.6, hull.height + 1.4, 0]} castShadow>
		<T.BoxGeometry args={[2, 2.8, hull.width - 0.4]} />
		<T.MeshStandardMaterial color="#f2f2ee" flatShading />
	</T.Mesh>
	<T.Mesh position={[5.6, hull.height + 2.6, 0]}>
		<T.BoxGeometry args={[2.05, 0.35, hull.width - 0.3]} />
		<T.MeshStandardMaterial color="#2b3a42" />
	</T.Mesh>
	<T.Mesh position={[5.2, hull.height + 3.4, 0]} castShadow>
		<T.CylinderGeometry args={[0.35, 0.4, 1.2, 8]} />
		<T.MeshStandardMaterial color="#a8322d" flatShading />
	</T.Mesh>
{:else if zone === 'ocean'}
	<!-- Chalutier : timonerie à l'avant, portique et filet à l'arrière. -->
	<T.Mesh position={[3.4, hull.height + 0.8, 0]} castShadow>
		<T.BoxGeometry args={[2.4, 1.6, hull.width - 0.5]} />
		<T.MeshStandardMaterial color="#f2f2ee" flatShading />
	</T.Mesh>
	<T.Mesh position={[3.4, hull.height + 1.3, hull.width / 2 - 0.24]}>
		<T.BoxGeometry args={[2, 0.4, 0.02]} />
		<T.MeshStandardMaterial color="#2b3a42" />
	</T.Mesh>
	<T.Mesh position={[3.6, hull.height + 2.3, 0]}>
		<T.CylinderGeometry args={[0.05, 0.05, 1.4, 5]} />
		<T.MeshStandardMaterial color="#555" />
	</T.Mesh>
	{#each [-1, 1] as side (side)}
		<T.Mesh position={[-hull.length / 2 + 0.3, hull.height + 1, side * (hull.width / 2 - 0.2)]} castShadow>
			<T.BoxGeometry args={[0.15, 2, 0.15]} />
			<T.MeshStandardMaterial color="#e67e22" flatShading />
		</T.Mesh>
	{/each}
	<T.Mesh position={[-hull.length / 2 + 0.3, hull.height + 2, 0]} castShadow>
		<T.BoxGeometry args={[0.15, 0.15, hull.width - 0.25]} />
		<T.MeshStandardMaterial color="#e67e22" flatShading />
	</T.Mesh>
	<T.Mesh position={[-4.2, hull.height + 0.2, -0.9]} castShadow>
		<T.DodecahedronGeometry args={[0.4, 0]} />
		<T.MeshStandardMaterial color="#3d6b4f" flatShading />
	</T.Mesh>
{:else if zone === 'marecage'}
	<!-- Hydroglisseur : grande hélice dans une cage à l'arrière, siège surélevé. -->
	<T.Group position={[-hull.length / 2 + 0.2, hull.height + 0.75, 0]}>
		<T.Mesh rotation.z={Math.PI / 2}>
			<T.TorusGeometry args={[0.6, 0.05, 4, 12]} />
			<T.MeshStandardMaterial color="#d8d8d0" metalness={0.5} />
		</T.Mesh>
		{#each [0, 1, 2] as i (i)}
			<T.Mesh rotation.x={(i / 3) * Math.PI * 2}>
				<T.BoxGeometry args={[0.04, 1.05, 0.12]} />
				<T.MeshStandardMaterial color="#3a3a3a" />
			</T.Mesh>
		{/each}
	</T.Group>
	<T.Mesh position={[-hull.length / 2 + 0.75, hull.height + 0.35, 0]} castShadow>
		<T.BoxGeometry args={[0.5, 0.7, 0.6]} />
		<T.MeshStandardMaterial color="#2b2b2b" flatShading />
	</T.Mesh>
	<T.Mesh position={[0.9, hull.height + 0.35, 0]} castShadow>
		<T.BoxGeometry args={[0.45, 0.5, 0.7]} />
		<T.MeshStandardMaterial color="#c8a13a" flatShading />
	</T.Mesh>
{:else if zone === 'tropiques'}
	<!-- Catamaran : mât et grande voile blanche. -->
	<T.Mesh position={[0.6, hull.height + 2.5, 0]} castShadow>
		<T.CylinderGeometry args={[0.06, 0.08, 5, 6]} />
		<T.MeshStandardMaterial color="#d8d8d0" metalness={0.4} />
	</T.Mesh>
	<T.Mesh position={[-0.4, hull.height + 2.3, 0]} castShadow>
		<T.BoxGeometry args={[1.9, 3.8, 0.04]} />
		<T.MeshStandardMaterial color="#fbfbf6" flatShading />
	</T.Mesh>
	<T.Mesh position={[-1.6, hull.height + 0.3, -hull.width / 2 + 0.5]} castShadow>
		<T.BoxGeometry args={[0.8, 0.12, 0.8]} />
		<T.MeshStandardMaterial color="#e84a8a" flatShading />
	</T.Mesh>
{:else if zone === 'pole'}
	<!-- Brise-glace : étrave renforcée, superstructure blanche et cheminée jaune. -->
	<T.Mesh position={[hull.length / 2 - 0.4, hull.height - 0.5, 0]}>
		<T.BoxGeometry args={[1.2, 0.3, hull.width + 0.05]} />
		<T.MeshStandardMaterial color="#2b2b2b" flatShading />
	</T.Mesh>
	<T.Mesh position={[2.6, hull.height + 1, 0]} castShadow>
		<T.BoxGeometry args={[3.2, 2, hull.width - 0.5]} />
		<T.MeshStandardMaterial color="#f2f2ee" flatShading />
	</T.Mesh>
	<T.Mesh position={[2.6, hull.height + 1.6, hull.width / 2 - 0.24]}>
		<T.BoxGeometry args={[2.8, 0.4, 0.02]} />
		<T.MeshStandardMaterial color="#2b3a42" />
	</T.Mesh>
	<T.Mesh position={[1.4, hull.height + 2.6, 0]} castShadow>
		<T.CylinderGeometry args={[0.4, 0.45, 1.4, 8]} />
		<T.MeshStandardMaterial color="#f0c040" flatShading />
	</T.Mesh>
{/if}
