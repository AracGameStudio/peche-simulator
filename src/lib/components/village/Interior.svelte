<script module lang="ts">
	/**
	 * Caméra fixe des intérieurs (la pièce est dessinée autour de l'origine,
	 * le monde extérieur est caché). Décalée à droite : le panneau de la
	 * boutique occupe la droite de l'écran, la pièce reste visible à gauche.
	 */
	export const INTERIOR_CAMERA = { position: [2.6, 7.4, 11] as const, target: [2.6, 1.2, -0.6] as const };
	/** Une salle d'aquarium par zone, dans l'ordre (voir AQUARIUM_ROOMS). */
	export const BOAT_ZONES = ['riviere', 'lac', 'fleuve', 'mer', 'ocean'] as const;
</script>

<script lang="ts">
	import { T, useTask } from '@threlte/core';
	import Beaver from './Beaver.svelte';
	import Penguin from '../Penguin.svelte';
	import Boat from '../Boat.svelte';
	import DieModel from '../DieModel.svelte';
	import FishMesh from '../fish/FishMesh.svelte';
	import { MAPS } from '$lib/game/world';
	import { BOATS } from '$lib/game/data';
	import { ROD_LOOKS } from '$lib/game/gear';
	import { displayLength } from '$lib/game/fishModel';
	import { AQUARIUM_ROOMS, roomSpecies } from '$lib/game/aquarium';
	import type { Game } from '$lib/game/game.svelte';

	let { game }: { game: Game } = $props();

	const kind = $derived(game.interior!);
	let time = $state(0);
	useTask((delta) => {
		time += delta;
	});

	/** Pièce : 14 de large, 9 de profondeur, murs en rondins au fond et sur les côtés. */
	const W = 14;
	const D = 9;
	const WALL_H = 4.8;
	const R = 0.22;
	const rows = Math.round(WALL_H / (2 * R));
	const LOGS = ['#a0703f', '#8f6236'];

	const FLOORS: Record<string, string> = {
		pingouin: '#b98a55',
		aquarium: '#7d8d93',
		boutique: '#b07c48',
		bateaux: '#9c7a52',
		casino: '#7a2732'
	};

	/** Le bateau exposé au chantier : le prochain à acheter (ou le plus grand, si on les a tous). */
	const shownBoat = $derived(Math.min(game.data.boat + 1, BOATS.length - 1));
	const boatZone = $derived(BOAT_ZONES[shownBoat]);
	const boatScale = $derived(4.2 / MAPS[boatZone].hull.length);

	/** Les poissons donnés qui nagent dans le bassin de la salle affichée. */
	const room = $derived(AQUARIUM_ROOMS[game.aquariumRoom]);
	const tank = $derived(roomSpecies(game.data, room).filter((f) => f.donation));

	/** Trajet d'un poisson dans le bassin : un huit allongé, chacun à son rythme. */
	function swim(i: number, n: number) {
		const speed = 0.35 + ((i * 37) % 10) / 40;
		const phase = i * 2.4;
		const t = time * speed + phase;
		const x = Math.sin(t) * 4.4;
		const z = Math.sin(2 * t) * 0.45;
		const y = 1.3 + ((i % Math.max(1, Math.min(n, 4))) / 4) * 2 + Math.sin(t * 1.7) * 0.15;
		const dx = Math.cos(t) * 4.4;
		const dz = Math.cos(2 * t) * 0.9;
		return { x, y, z, heading: Math.atan2(-dz, dx) };
	}
	const tankLength = (cm: number) => Math.min(2.4, Math.max(0.9, displayLength(cm) * 2.2));
</script>

<!-- Plancher, murs en rondins, fenêtre -->
<T.Mesh position.y={-0.05} receiveShadow>
	<T.BoxGeometry args={[W, 0.1, D]} />
	<T.MeshStandardMaterial color={FLOORS[kind]} flatShading />
</T.Mesh>
{#each { length: 7 } as _, i (i)}
	<T.Mesh position={[-W / 2 + (i + 0.5) * (W / 7), 0.005, 0]} receiveShadow>
		<T.BoxGeometry args={[0.04, 0.01, D]} />
		<T.MeshStandardMaterial color="#000000" transparent opacity={0.15} />
	</T.Mesh>
{/each}
{#each { length: rows } as _, i (i)}
	<T.Mesh position={[0, R + i * 2 * R, -D / 2]} rotation.z={Math.PI / 2} castShadow receiveShadow>
		<T.CylinderGeometry args={[R, R, W + 0.6, 8]} />
		<T.MeshStandardMaterial color={LOGS[i % 2]} flatShading />
	</T.Mesh>
	{#each [-1, 1] as side (side)}
		<T.Mesh position={[side * (W / 2), R + i * 2 * R + 0.07, 0]} rotation.x={Math.PI / 2} receiveShadow>
			<T.CylinderGeometry args={[R * 0.95, R * 0.95, D + 0.6, 8]} />
			<T.MeshStandardMaterial color={LOGS[(i + 1) % 2]} flatShading />
		</T.Mesh>
	{/each}
{/each}

{#if kind !== 'aquarium'}
	<!-- Fenêtre lumineuse au fond -->
	<T.Group position={[-4, 2.8, -D / 2 + 0.28]}>
		<T.Mesh>
			<T.BoxGeometry args={[1.8, 1.4, 0.05]} />
			<T.MeshStandardMaterial color="#cdeefa" emissive="#9fd8ef" emissiveIntensity={0.5} />
		</T.Mesh>
		<T.Mesh position.z={0.04}><T.BoxGeometry args={[0.1, 1.5, 0.06]} /><T.MeshStandardMaterial color="#5a3b22" /></T.Mesh>
		<T.Mesh position.z={0.04}><T.BoxGeometry args={[1.9, 0.1, 0.06]} /><T.MeshStandardMaterial color="#5a3b22" /></T.Mesh>
	</T.Group>
{/if}

<!-- Le pingouin, entré par la porte (côté caméra) -->
<T.Group position={kind === 'pingouin' ? [0.5, 0, 1.6] : kind === 'aquarium' ? [1.4, 0, 2.2] : [-2, 0, 2.2]} rotation.y={kind === 'pingouin' ? 0.3 : 2.6}>
	<Penguin outfit={game.data.wardrobe.worn} flipperLift={0.15 + Math.max(0, Math.sin(time * 2)) * 0.1} />
</T.Group>

{#if kind === 'bateaux' || kind === 'boutique' || kind === 'casino'}
	<!-- Comptoir et le castor qui tient la boutique -->
	<T.Mesh position={[1.5, 0.55, -1.6]} castShadow receiveShadow>
		<T.BoxGeometry args={[4.6, 1.1, 1.1]} />
		<T.MeshStandardMaterial color={kind === 'casino' ? '#5a1f28' : '#8a5a35'} flatShading />
	</T.Mesh>
	<T.Mesh position={[1.5, 1.14, -1.6]} castShadow>
		<T.BoxGeometry args={[4.8, 0.1, 1.25]} />
		<T.MeshStandardMaterial color={kind === 'casino' ? '#e8b93a' : '#c49a62'} flatShading metalness={kind === 'casino' ? 0.5 : 0} />
	</T.Mesh>
	<T.Group position={[1.5, 0.4, -2.7]} scale={1.35}>
		<Beaver {time} walking={false} log={false} blink={0.3} />
	</T.Group>
{/if}

{#if kind === 'bateaux'}
	<!-- Le prochain bateau, en maquette sur son ber, outils et cordages -->
	<T.Group position={[-3.6, 0, -0.6]}>
		{#each [-1.2, 1.2] as x (x)}
			<T.Mesh position={[x, 0.35, 0]} castShadow><T.BoxGeometry args={[0.2, 0.7, 1.4]} /><T.MeshStandardMaterial color="#6e4426" /></T.Mesh>
		{/each}
		<T.Group position.y={0.75} rotation.y={0.5 + Math.sin(time * 0.4) * 0.15} scale={boatScale}>
			{#key boatZone}
				<Boat zone={boatZone} />
			{/key}
		</T.Group>
	</T.Group>
	<T.Group position={[4.8, 2.2, -D / 2 + 0.35]}>
		<T.Mesh position={[-0.8, 0, 0]} rotation.z={0.6}><T.BoxGeometry args={[1.2, 0.3, 0.05]} /><T.MeshStandardMaterial color="#b8c2c9" metalness={0.5} /></T.Mesh>
		<T.Mesh position={[0.6, 0.2, 0]}><T.BoxGeometry args={[0.12, 1, 0.08]} /><T.MeshStandardMaterial color="#7a5230" /></T.Mesh>
		<T.Mesh position={[0.6, 0.72, 0]}><T.BoxGeometry args={[0.45, 0.22, 0.12]} /><T.MeshStandardMaterial color="#5b6670" /></T.Mesh>
	</T.Group>
	<T.Mesh position={[5.5, 0.12, 2.6]} rotation.x={Math.PI / 2}><T.TorusGeometry args={[0.5, 0.13, 6, 14]} /><T.MeshStandardMaterial color="#d8c08a" flatShading /></T.Mesh>
	{#each [0, 1, 2] as k (k)}
		<T.Mesh position={[-5.6, 0.12 + k * 0.22, 2.4]} rotation.y={0.1 * k} castShadow><T.BoxGeometry args={[2.2, 0.2, 0.5]} /><T.MeshStandardMaterial color={LOGS[k % 2]} flatShading /></T.Mesh>
	{/each}
{:else if kind === 'boutique'}
	<!-- Râtelier de cannes, étagère d'appâts, filet au mur, boussole sur le comptoir -->
	<T.Group position={[-4.5, 0, -D / 2 + 0.6]}>
		<T.Mesh position.y={0.25}><T.BoxGeometry args={[3.2, 0.5, 0.5]} /><T.MeshStandardMaterial color="#6e4426" flatShading /></T.Mesh>
		{#each ROD_LOOKS as look, i (i)}
			<T.Mesh position={[-1.3 + i * 0.52, 1.9, 0.05]} rotation.z={0.08} castShadow>
				<T.CylinderGeometry args={[0.03, 0.05, 3.2, 5]} />
				<T.MeshStandardMaterial color={look.color} />
			</T.Mesh>
		{/each}
	</T.Group>
	<T.Group position={[4.6, 0, -D / 2 + 0.55]}>
		{#each [0.9, 2] as y (y)}
			<T.Mesh position.y={y}><T.BoxGeometry args={[3, 0.1, 0.6]} /><T.MeshStandardMaterial color="#7a5230" flatShading /></T.Mesh>
		{/each}
		{#each ['#c9a27a', '#e8a0a8', '#8a5a35', '#7fb3e6', '#f2c94c', '#9be36a'] as color, i (i)}
			<T.Group position={[-1.1 + (i % 3) * 1.1, i < 3 ? 1.25 : 2.35, 0]}>
				<T.Mesh><T.CylinderGeometry args={[0.22, 0.22, 0.5, 9]} /><T.MeshStandardMaterial color="#e9f6fb" transparent opacity={0.5} /></T.Mesh>
				<T.Mesh position.y={-0.07}><T.CylinderGeometry args={[0.18, 0.18, 0.3, 9]} /><T.MeshStandardMaterial {color} flatShading /></T.Mesh>
				<T.Mesh position.y={0.29}><T.CylinderGeometry args={[0.24, 0.24, 0.08, 9]} /><T.MeshStandardMaterial color="#a0703f" /></T.Mesh>
			</T.Group>
		{/each}
	</T.Group>
	<T.Mesh position={[0, 3.3, -D / 2 + 0.3]}><T.BoxGeometry args={[2.4, 1.2, 0.04]} /><T.MeshStandardMaterial color="#d8c08a" wireframe /></T.Mesh>
	<T.Group position={[2.6, 1.24, -1.4]} rotation.x={-0.2}>
		<T.Mesh><T.CylinderGeometry args={[0.28, 0.28, 0.08, 14]} /><T.MeshStandardMaterial color="#e8b93a" metalness={0.6} roughness={0.3} /></T.Mesh>
		<T.Mesh position.y={0.05} rotation.y={Math.sin(time * 1.3) * 0.6}><T.BoxGeometry args={[0.04, 0.02, 0.4]} /><T.MeshStandardMaterial color="#d8423a" /></T.Mesh>
	</T.Group>
	<T.Mesh position={[-5.4, 0.5, 2]} castShadow><T.CylinderGeometry args={[0.45, 0.4, 1, 10]} /><T.MeshStandardMaterial color="#8f6236" flatShading /></T.Mesh>
{:else if kind === 'casino'}
	<!-- Tapis vert, dés et piles de pièces, rideau rouge, lustres -->
	<T.Mesh position={[0, 3, -D / 2 + 0.3]}><T.BoxGeometry args={[W - 1, 3.6, 0.1]} /><T.MeshStandardMaterial color="#a8323f" flatShading /></T.Mesh>
	{#each { length: 9 } as _, i (i)}
		<T.Mesh position={[-6 + i * 1.5, 3, -D / 2 + 0.38]}><T.CylinderGeometry args={[0.1, 0.1, 3.6, 5]} /><T.MeshStandardMaterial color="#8e2631" flatShading /></T.Mesh>
	{/each}
	<T.Group position={[-3.8, 0, 0.6]}>
		<T.Mesh position.y={0.8} castShadow><T.CylinderGeometry args={[1.6, 1.4, 0.2, 16]} /><T.MeshStandardMaterial color="#2f7a46" flatShading /></T.Mesh>
		<T.Mesh position.y={0.4}><T.CylinderGeometry args={[0.25, 0.4, 0.8, 8]} /><T.MeshStandardMaterial color="#5a1f28" /></T.Mesh>
		{#each [2, 6, 12, 20] as faces, i (i)}
			<T.Group position={[Math.cos(i * 1.6) * 0.8, 1.1, Math.sin(i * 1.6) * 0.6]} rotation={[time * (0.5 + i * 0.2), time * 0.7, 0]}>
				<DieModel {faces} size={0.22} />
			</T.Group>
		{/each}
	</T.Group>
	{#each [[1.8, -1.3], [2.3, -1.5], [0.9, -1.4]] as [x, z], i (i)}
		{#each { length: 3 + i } as _, k (k)}
			<T.Mesh position={[x, 1.24 + k * 0.07, z]}><T.CylinderGeometry args={[0.16, 0.16, 0.06, 12]} /><T.MeshStandardMaterial color="#e8b93a" metalness={0.6} roughness={0.3} /></T.Mesh>
		{/each}
	{/each}
	{#each [-3, 3] as x (x)}
		<T.Mesh position={[x, 4.2, 0]}>
			<T.SphereGeometry args={[0.3, 8, 6]} />
			<T.MeshStandardMaterial color="#ffe36b" emissive="#ffcc33" emissiveIntensity={0.8 + Math.sin(time * 4 + x) * 0.2} />
		</T.Mesh>
	{/each}
{:else if kind === 'pingouin'}
	<!-- Chez soi : lit, cheminée qui crépite, tapis rond, table, étagère, tableau d'un poisson -->
	<T.Group position={[-4.4, 0, -2.4]}>
		<T.Mesh position.y={0.35} castShadow><T.BoxGeometry args={[2.4, 0.7, 3.4]} /><T.MeshStandardMaterial color="#7a5230" flatShading /></T.Mesh>
		<T.Mesh position={[0, 0.78, 0.35]} castShadow><T.BoxGeometry args={[2.3, 0.2, 2.6]} /><T.MeshStandardMaterial color="#3567b5" flatShading /></T.Mesh>
		<T.Mesh position={[0, 0.85, -1.3]}><T.BoxGeometry args={[1.6, 0.3, 0.6]} /><T.MeshStandardMaterial color="#f7f4ec" flatShading /></T.Mesh>
	</T.Group>
	<T.Group position={[3, 0, -D / 2 + 0.6]}>
		<T.Mesh position.y={1.3} castShadow><T.BoxGeometry args={[2.6, 2.6, 0.8]} /><T.MeshStandardMaterial color="#8d8a84" flatShading /></T.Mesh>
		<T.Mesh position={[0, 0.7, 0.35]}><T.BoxGeometry args={[1.5, 1.1, 0.2]} /><T.MeshStandardMaterial color="#2a1d14" /></T.Mesh>
		{#each [0, 1, 2] as k (k)}
			<T.Mesh position={[(k - 1) * 0.35, 0.55 + Math.abs(Math.sin(time * 6 + k)) * 0.15, 0.45]} scale={[0.25, 0.45 + Math.sin(time * 8 + k * 2) * 0.1, 0.25]}>
				<T.ConeGeometry args={[0.6, 1, 5]} />
				<T.MeshStandardMaterial color={k === 1 ? '#ffd34d' : '#ff8a3d'} emissive={k === 1 ? '#ffb000' : '#ff5a1f'} emissiveIntensity={1.2} />
			</T.Mesh>
		{/each}
	</T.Group>
	<T.Mesh position={[0.3, 0.02, 0.8]} receiveShadow><T.CylinderGeometry args={[2.2, 2.2, 0.04, 20]} /><T.MeshStandardMaterial color="#d8423a" flatShading /></T.Mesh>
	<T.Mesh position={[0.3, 0.03, 0.8]}><T.CylinderGeometry args={[1.5, 1.5, 0.04, 20]} /><T.MeshStandardMaterial color="#f5c518" flatShading /></T.Mesh>
	<T.Group position={[4.8, 0, 1.6]}>
		<T.Mesh position.y={0.9} castShadow><T.CylinderGeometry args={[0.9, 0.9, 0.12, 12]} /><T.MeshStandardMaterial color="#a0703f" flatShading /></T.Mesh>
		<T.Mesh position.y={0.45}><T.CylinderGeometry args={[0.15, 0.25, 0.9, 6]} /><T.MeshStandardMaterial color="#7a5230" /></T.Mesh>
		<T.Mesh position={[0.2, 1.05, 0]}><T.CylinderGeometry args={[0.15, 0.12, 0.2, 8]} /><T.MeshStandardMaterial color="#f7f4ec" /></T.Mesh>
	</T.Group>
	<T.Group position={[-1.2, 2.9, -D / 2 + 0.3]}>
		<T.Mesh><T.BoxGeometry args={[1.8, 1.2, 0.08]} /><T.MeshStandardMaterial color="#e9f6fb" /></T.Mesh>
		<T.Mesh position.z={0.05} scale={[0.55, 0.25, 0.05]}><T.SphereGeometry args={[1, 8, 6]} /><T.MeshStandardMaterial color="#f08a3c" flatShading /></T.Mesh>
		<T.Mesh position={[-0.62, 0, 0.05]} rotation.z={-Math.PI / 2} scale={[1, 1, 0.2]}><T.ConeGeometry args={[0.22, 0.3, 4]} /><T.MeshStandardMaterial color="#f08a3c" flatShading /></T.Mesh>
	</T.Group>
	<T.Mesh position={[-5.9, 0.55, 2.6]} castShadow><T.CylinderGeometry args={[0.35, 0.28, 0.5, 8]} /><T.MeshStandardMaterial color="#b8473a" flatShading /></T.Mesh>
	<T.Mesh position={[-5.9, 1.2, 2.6]} castShadow><T.IcosahedronGeometry args={[0.55, 0]} /><T.MeshStandardMaterial color="#4f9a4a" flatShading /></T.Mesh>
{:else if kind === 'aquarium'}
	<!-- Le bassin de la salle : vitre, sable, plantes, rochers et les poissons donnés -->
	<T.Group position={[0, 0, -2.6]}>
		<T.Mesh position.y={0.25} castShadow><T.BoxGeometry args={[11.4, 0.5, 2.6]} /><T.MeshStandardMaterial color="#6e4426" flatShading /></T.Mesh>
		<T.Mesh position.y={0.58}><T.BoxGeometry args={[11, 0.16, 2.2]} /><T.MeshStandardMaterial color="#e2cf98" flatShading /></T.Mesh>
		<!-- Fond du bassin, bleu et lumineux, pour bien voir les poissons -->
		<T.Mesh position={[0, 2.35, -1.05]}>
			<T.BoxGeometry args={[11, 3.4, 0.06]} />
			<T.MeshStandardMaterial color="#8fdcf0" emissive="#3aa7cf" emissiveIntensity={0.55} />
		</T.Mesh>
		<!-- L'eau et la vitre de devant -->
		<T.Mesh position.y={2.2}>
			<T.BoxGeometry args={[11, 3.1, 2.2]} />
			<T.MeshStandardMaterial color="#5cc0dd" transparent opacity={0.16} depthWrite={false} />
		</T.Mesh>
		<T.Mesh position={[0, 3.78, 0]} rotation.x={-Math.PI / 2}>
			<T.PlaneGeometry args={[11, 2.2]} />
			<T.MeshStandardMaterial color="#bdf0ff" transparent opacity={0.35 + Math.sin(time * 1.5) * 0.05} depthWrite={false} />
		</T.Mesh>
		{#each [-1.12, 1.12] as z (z)}
			<T.Mesh position={[0, 4.12, z]}><T.BoxGeometry args={[11.4, 0.14, 0.14]} /><T.MeshStandardMaterial color="#6e4426" flatShading /></T.Mesh>
		{/each}
		{#each [-5.6, 5.6] as x (x)}
			<T.Mesh position={[x, 2.35, 1.12]}><T.BoxGeometry args={[0.18, 3.6, 0.12]} /><T.MeshStandardMaterial color="#6e4426" flatShading /></T.Mesh>
		{/each}
		{#each [-4.2, -2.6, 1.5, 3.8] as x, i (i)}
			<T.Mesh position={[x, 1.1 + (i % 2) * 0.3, -0.6]} rotation.z={Math.sin(time + i) * 0.08}>
				<T.ConeGeometry args={[0.25, 1.1 + (i % 2) * 0.6, 5]} />
				<T.MeshStandardMaterial color="#3f9a5a" flatShading />
			</T.Mesh>
		{/each}
		{#each [-1, 2.8] as x (x)}
			<T.Mesh position={[x, 0.75, -0.3]}><T.DodecahedronGeometry args={[0.35, 0]} /><T.MeshStandardMaterial color="#8b9096" flatShading /></T.Mesh>
		{/each}
		{#each tank as fish, i (fish.species.id)}
			{@const p = swim(i, tank.length)}
			<T.Group position={[p.x, p.y, p.z]} rotation.y={p.heading}>
				<FishMesh species={fish.species} length={tankLength(fish.species.reference.length)} runic={fish.donation?.runic ?? false} />
			</T.Group>
		{/each}
		<!-- Bulles -->
		{#each [0, 1, 2, 3, 4, 5] as i (i)}
			{@const k = (time * 0.3 + i / 6) % 1}
			<T.Mesh position={[-4.5 + i * 1.8, 0.7 + k * 3.2, -0.2 + (i % 2) * 0.4]} scale={0.05 + k * 0.05}>
				<T.SphereGeometry args={[1, 5, 4]} />
				<T.MeshStandardMaterial color="#ffffff" transparent opacity={0.7} />
			</T.Mesh>
		{/each}
	</T.Group>
	<!-- La conservatrice, à côté du bassin -->
	<T.Group position={[-4.6, 0, 1.6]} rotation.y={0.5} scale={1.25}>
		<Beaver {time} walking={false} log={false} blink={0.6} />
	</T.Group>
{/if}
