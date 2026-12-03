<script lang="ts">
	import { T } from '@threlte/core';
	import type { House } from '$lib/game/village';

	/**
	 * Une maison en rondins de la ville des castors, dans son repère : façade le
	 * long de x, porte vers +z, posée en y = 0. Murs de bûches empilées qui
	 * dépassent aux coins, toit à deux pentes avec le pignon en façade, et un
	 * détail propre à chaque maison (aquarium vitré, auvent de la boutique...).
	 */
	let { house, time }: { house: House; time: number } = $props();

	const w = $derived(house.width);
	const d = $derived(house.depth);
	const big = $derived(house.kind === 'pingouin' || house.kind === 'aquarium');
	/** Hauteur des murs et du toit. */
	const wallH = $derived(big ? 2.8 : 2.4);
	const roofH = $derived(big ? 2.2 : 1.8);
	const R = 0.2;
	const rows = $derived(Math.round(wallH / (2 * R)));

	const LOGS = ['#a0703f', '#8f6236'];
	const ROOFS: Record<House['kind'], string> = {
		pingouin: '#5a3b22',
		aquarium: '#3f5a5e',
		boutique: '#6b4226',
		bateaux: '#4e3d2c',
		casino: '#7d2d36'
	};
	const DOORS: Record<House['kind'], string> = {
		pingouin: '#f5c518',
		aquarium: '#2f6f86',
		boutique: '#3f7a4a',
		bateaux: '#47586b',
		casino: '#a8323f'
	};

	const slope = $derived(Math.atan2(roofH, w / 2));
	const slab = $derived(Math.hypot(roofH, w / 2) + 0.5);
	/** Rayon du prisme du pignon (sa base fait toute la largeur). */
	const gable = $derived(w / Math.sqrt(3));
	const front = $derived(d / 2);
	const doorX = $derived(house.kind === 'aquarium' ? w * 0.36 : 0);

	/** Les poissons de l'aquarium, qui vont et viennent derrière la vitre. */
	const TANK_FISH = [
		{ color: '#f08a3c', y: 0.9, speed: 0.7, phase: 0 },
		{ color: '#4fb3e8', y: 1.35, speed: 0.5, phase: 2 },
		{ color: '#f2d64b', y: 1.7, speed: 0.9, phase: 4 },
		{ color: '#e85a7a', y: 1.15, speed: 0.6, phase: 1 },
		{ color: '#9be36a', y: 1.55, speed: 0.4, phase: 3 }
	];
</script>

<!-- Murs : bûches empilées, plus longues que les murs (les bouts dépassent aux coins) -->
{#each { length: rows } as _, i (i)}
	{#each [-1, 1] as side (side)}
		<T.Mesh position={[0, R + i * 2 * R, side * front]} rotation.z={Math.PI / 2} castShadow receiveShadow>
			<T.CylinderGeometry args={[R, R, w + 0.5, 7]} />
			<T.MeshStandardMaterial color={LOGS[(i + (side > 0 ? 0 : 1)) % 2]} flatShading />
		</T.Mesh>
		<T.Mesh position={[side * (w / 2), R + i * 2 * R + 0.06, 0]} rotation.x={Math.PI / 2} castShadow>
			<T.CylinderGeometry args={[R * 0.95, R * 0.95, d + 0.5, 7]} />
			<T.MeshStandardMaterial color={LOGS[(i + 1) % 2]} flatShading />
		</T.Mesh>
	{/each}
{/each}
<!-- Bouts des bûches en façade : cernes clairs -->
{#each { length: rows } as _, i (i)}
	{#each [-1, 1] as side (side)}
		<T.Mesh position={[side * (w / 2 + 0.25), R + i * 2 * R, front]} rotation.z={Math.PI / 2}>
			<T.CylinderGeometry args={[R * 0.8, R * 0.8, 0.02, 7]} />
			<T.MeshStandardMaterial color="#e0bf86" />
		</T.Mesh>
	{/each}
{/each}

<!-- Pignon (prisme triangulaire) et toit à deux pentes -->
<T.Mesh position={[0, wallH + gable * 0.5 * (roofH / (1.5 * gable)), 0]} rotation.x={Math.PI / 2} scale={[1, 1, roofH / (1.5 * gable)]} castShadow>
	<T.CylinderGeometry args={[gable, gable, d, 3, 1, false, Math.PI]} />
	<T.MeshStandardMaterial color="#b98a55" flatShading />
</T.Mesh>
{#each [-1, 1] as side (side)}
	<T.Mesh position={[side * (w / 4), wallH + roofH / 2 + 0.1, 0]} rotation.z={-side * slope} castShadow receiveShadow>
		<T.BoxGeometry args={[slab, 0.18, d + 0.9]} />
		<T.MeshStandardMaterial color={ROOFS[house.kind]} flatShading />
	</T.Mesh>
{/each}
<!-- Bûche faîtière -->
<T.Mesh position={[0, wallH + roofH + 0.2, 0]} rotation.x={Math.PI / 2} castShadow>
	<T.CylinderGeometry args={[0.16, 0.16, d + 1, 7]} />
	<T.MeshStandardMaterial color="#7a5230" flatShading />
</T.Mesh>

<!-- Porte, poignée, marche -->
<T.Mesh position={[doorX, 0.9, front + R + 0.04]} castShadow>
	<T.BoxGeometry args={[1.05, 1.8, 0.1]} />
	<T.MeshStandardMaterial color={DOORS[house.kind]} flatShading />
</T.Mesh>
<T.Mesh position={[doorX + 0.32, 0.9, front + R + 0.12]}>
	<T.SphereGeometry args={[0.06, 6, 4]} />
	<T.MeshStandardMaterial color="#e8c24a" metalness={0.6} roughness={0.3} />
</T.Mesh>
<T.Mesh position={[doorX, 0.06, front + R + 0.45]} receiveShadow>
	<T.BoxGeometry args={[1.5, 0.12, 0.7]} />
	<T.MeshStandardMaterial color="#7a5230" flatShading />
</T.Mesh>

<!-- Fenêtres éclairées de part et d'autre de la porte -->
{#if house.kind !== 'aquarium'}
	{#each [-1, 1] as side (side)}
		<T.Group position={[side * w * 0.3, 1.45, front + R + 0.03]}>
			<T.Mesh>
				<T.BoxGeometry args={[0.85, 0.75, 0.06]} />
				<T.MeshStandardMaterial color="#ffe7a3" emissive="#f5b94a" emissiveIntensity={0.45} />
			</T.Mesh>
			<T.Mesh position.z={0.04}>
				<T.BoxGeometry args={[0.07, 0.8, 0.04]} />
				<T.MeshStandardMaterial color="#5a3b22" />
			</T.Mesh>
			<T.Mesh position.z={0.04}>
				<T.BoxGeometry args={[0.9, 0.07, 0.04]} />
				<T.MeshStandardMaterial color="#5a3b22" />
			</T.Mesh>
			<!-- Jardinière -->
			<T.Mesh position={[0, -0.48, 0.12]}>
				<T.BoxGeometry args={[0.9, 0.18, 0.25]} />
				<T.MeshStandardMaterial color="#7a5230" flatShading />
			</T.Mesh>
			{#each [-0.28, 0, 0.28] as fx (fx)}
				<T.Mesh position={[fx, -0.33, 0.14]}>
					<T.IcosahedronGeometry args={[0.09, 0]} />
					<T.MeshStandardMaterial color={fx === 0 ? '#f29bb0' : '#f5d84a'} flatShading />
				</T.Mesh>
			{/each}
		</T.Group>
	{/each}
{/if}

{#if house.kind === 'pingouin'}
	<!-- Hublot rond dans le pignon, cheminée qui fume, drapeau jaune, boîte aux lettres -->
	<T.Mesh position={[0, wallH + roofH * 0.38, front + 0.02]} rotation.x={Math.PI / 2}>
		<T.CylinderGeometry args={[0.42, 0.42, 0.08, 14]} />
		<T.MeshStandardMaterial color="#ffe7a3" emissive="#f5b94a" emissiveIntensity={0.45} />
	</T.Mesh>
	<T.Mesh position={[0, wallH + roofH * 0.38, front + 0.04]} rotation.x={Math.PI / 2}>
		<T.TorusGeometry args={[0.44, 0.07, 6, 14]} />
		<T.MeshStandardMaterial color="#f5c518" flatShading />
	</T.Mesh>
	<T.Mesh position={[w * 0.27, wallH + roofH * 0.75, -d * 0.2]} castShadow>
		<T.BoxGeometry args={[0.6, 1.8, 0.6]} />
		<T.MeshStandardMaterial color="#8d8a84" flatShading />
	</T.Mesh>
	{#each [0, 1, 2] as i (i)}
		{@const k = (time * 0.35 + i / 3) % 1}
		<T.Mesh position={[w * 0.27 + k * 0.4, wallH + roofH * 0.75 + 1 + k * 2.2, -d * 0.2]} scale={0.18 + k * 0.35}>
			<T.IcosahedronGeometry args={[1, 0]} />
			<T.MeshStandardMaterial color="#f2f0ec" transparent opacity={0.75 * (1 - k)} flatShading depthWrite={false} />
		</T.Mesh>
	{/each}
	<T.Group position={[-w / 2 - 1, 0, front + 0.6]}>
		<T.Mesh position.y={1.9} castShadow>
			<T.CylinderGeometry args={[0.06, 0.06, 3.8, 6]} />
			<T.MeshStandardMaterial color="#7a5230" />
		</T.Mesh>
		<T.Mesh position={[0.55, 3.35, 0]} rotation.y={Math.sin(time * 2) * 0.15} castShadow>
			<T.BoxGeometry args={[1, 0.65, 0.04]} />
			<T.MeshStandardMaterial color="#f5c518" flatShading />
		</T.Mesh>
	</T.Group>
	<T.Group position={[w / 2 + 0.7, 0, front + 1]}>
		<T.Mesh position.y={0.5}>
			<T.BoxGeometry args={[0.1, 1, 0.1]} />
			<T.MeshStandardMaterial color="#7a5230" />
		</T.Mesh>
		<T.Mesh position.y={1.1} castShadow>
			<T.BoxGeometry args={[0.45, 0.35, 0.6]} />
			<T.MeshStandardMaterial color="#3567b5" flatShading />
		</T.Mesh>
	</T.Group>
{:else if house.kind === 'aquarium'}
	<!-- Grande vitre et ses poissons -->
	<T.Group position={[-w * 0.12, 1.35, front + R + 0.05]}>
		<T.Mesh>
			<T.BoxGeometry args={[w * 0.62, 2, 0.16]} />
			<T.MeshStandardMaterial color="#6cc9e0" transparent opacity={0.55} emissive="#2a8fb0" emissiveIntensity={0.35} />
		</T.Mesh>
		<T.Mesh position.y={-1.08}>
			<T.BoxGeometry args={[w * 0.66, 0.16, 0.3]} />
			<T.MeshStandardMaterial color="#7a5230" flatShading />
		</T.Mesh>
		<T.Mesh position.y={1.08}>
			<T.BoxGeometry args={[w * 0.66, 0.16, 0.3]} />
			<T.MeshStandardMaterial color="#7a5230" flatShading />
		</T.Mesh>
		{#each TANK_FISH as fish, i (i)}
			{@const s = Math.sin(time * fish.speed + fish.phase)}
			<T.Group position={[s * w * 0.25, fish.y - 1.35, 0.1]} rotation.y={Math.cos(time * fish.speed + fish.phase) > 0 ? 0 : Math.PI}>
				<T.Mesh scale={[0.22, 0.12, 0.06]}>
					<T.SphereGeometry args={[1, 7, 5]} />
					<T.MeshStandardMaterial color={fish.color} flatShading />
				</T.Mesh>
				<T.Mesh position.x={-0.25} rotation.z={-Math.PI / 2} scale={[1, 1, 0.3]}>
					<T.ConeGeometry args={[0.1, 0.14, 4]} />
					<T.MeshStandardMaterial color={fish.color} flatShading />
				</T.Mesh>
			</T.Group>
		{/each}
		<!-- Bulles -->
		{#each [0, 1, 2, 3] as i (i)}
			{@const k = (time * 0.4 + i / 4) % 1}
			<T.Mesh position={[(i - 1.5) * w * 0.13, -0.9 + k * 1.8, 0.1]} scale={0.04 + k * 0.03}>
				<T.SphereGeometry args={[1, 5, 4]} />
				<T.MeshStandardMaterial color="#ffffff" transparent opacity={0.8} />
			</T.Mesh>
		{/each}
	</T.Group>
	<!-- Enseigne en forme de poisson dans le pignon -->
	<T.Group position={[0, wallH + roofH * 0.38, front + 0.12]}>
		<T.Mesh scale={[0.6, 0.32, 0.1]}>
			<T.SphereGeometry args={[1, 8, 6]} />
			<T.MeshStandardMaterial color="#f08a3c" flatShading />
		</T.Mesh>
		<T.Mesh position.x={-0.72} rotation.z={-Math.PI / 2} scale={[1, 1, 0.3]}>
			<T.ConeGeometry args={[0.3, 0.4, 4]} />
			<T.MeshStandardMaterial color="#f08a3c" flatShading />
		</T.Mesh>
	</T.Group>
{:else if house.kind === 'boutique'}
	<!-- Auvent rayé, caisses et tonneau -->
	{#each { length: 7 } as _, i (i)}
		<T.Mesh position={[(i - 3) * 0.32, 2.15, front + 0.75]} rotation.x={0.45} castShadow>
			<T.BoxGeometry args={[0.32, 0.06, 1.2]} />
			<T.MeshStandardMaterial color={i % 2 ? '#f7efe0' : '#d8423a'} flatShading />
		</T.Mesh>
	{/each}
	<T.Mesh position={[w / 2 + 0.6, 0.35, front + 0.3]} rotation.y={0.3} castShadow>
		<T.BoxGeometry args={[0.7, 0.7, 0.7]} />
		<T.MeshStandardMaterial color="#b98a55" flatShading />
	</T.Mesh>
	<T.Mesh position={[w / 2 + 0.6, 0.95, front + 0.3]} rotation.y={0.9} castShadow>
		<T.BoxGeometry args={[0.5, 0.5, 0.5]} />
		<T.MeshStandardMaterial color="#a0703f" flatShading />
	</T.Mesh>
	<T.Mesh position={[-w / 2 - 0.6, 0.45, front + 0.4]} castShadow>
		<T.CylinderGeometry args={[0.35, 0.3, 0.9, 9]} />
		<T.MeshStandardMaterial color="#8f6236" flatShading />
	</T.Mesh>
	<!-- Une grosse pièce d'or dans le pignon -->
	<T.Mesh position={[0, wallH + roofH * 0.38, front + 0.1]} rotation.x={Math.PI / 2}>
		<T.CylinderGeometry args={[0.45, 0.45, 0.12, 14]} />
		<T.MeshStandardMaterial color="#e8b93a" metalness={0.6} roughness={0.3} flatShading />
	</T.Mesh>
{:else if house.kind === 'bateaux'}
	<!-- Ancre dans le pignon, barque sur tréteaux à côté -->
	<T.Group position={[0, wallH + roofH * 0.38, front + 0.1]}>
		<T.Mesh><T.BoxGeometry args={[0.1, 0.8, 0.06]} /><T.MeshStandardMaterial color="#3d4650" /></T.Mesh>
		<T.Mesh position.y={0.22}><T.BoxGeometry args={[0.5, 0.08, 0.06]} /><T.MeshStandardMaterial color="#3d4650" /></T.Mesh>
		<T.Mesh position.y={-0.25} rotation.z={Math.PI}><T.TorusGeometry args={[0.3, 0.05, 5, 10, Math.PI]} /><T.MeshStandardMaterial color="#3d4650" /></T.Mesh>
		<T.Mesh position.y={0.47} rotation.x={Math.PI / 2}><T.TorusGeometry args={[0.09, 0.03, 5, 8]} /><T.MeshStandardMaterial color="#3d4650" /></T.Mesh>
	</T.Group>
	<T.Group position={[w / 2 + 1.8, 0, 0.5]} rotation.y={Math.PI / 2}>
		{#each [-0.9, 0.9] as x (x)}
			<T.Mesh position={[x, 0.35, 0]}><T.BoxGeometry args={[0.12, 0.7, 0.9]} /><T.MeshStandardMaterial color="#7a5230" /></T.Mesh>
		{/each}
		<T.Mesh position.y={0.95} castShadow>
			<T.BoxGeometry args={[2.4, 0.45, 1]} />
			<T.MeshStandardMaterial color="#d9583b" flatShading />
		</T.Mesh>
		<T.Mesh position={[1.45, 0.95, 0]} rotation.z={-Math.PI / 2} scale={[1, 1, 0.45]} castShadow>
			<T.ConeGeometry args={[0.5, 0.6, 4]} />
			<T.MeshStandardMaterial color="#d9583b" flatShading />
		</T.Mesh>
		<T.Mesh position.y={1.2}>
			<T.BoxGeometry args={[2.3, 0.06, 0.9]} />
			<T.MeshStandardMaterial color="#f2e6cc" flatShading />
		</T.Mesh>
	</T.Group>
	<T.Mesh position={[-w / 2 - 0.5, 0.12, front + 0.5]} rotation.x={Math.PI / 2}>
		<T.TorusGeometry args={[0.35, 0.1, 5, 12]} />
		<T.MeshStandardMaterial color="#d8c08a" flatShading />
	</T.Mesh>
{:else if house.kind === 'casino'}
	<!-- Un gros dé sur le toit et des guirlandes qui clignotent -->
	<T.Group position={[0, wallH + roofH + 0.75, front - 0.3]} rotation={[0.5, time * 0.6, 0.3]}>
		<T.Mesh castShadow>
			<T.BoxGeometry args={[0.9, 0.9, 0.9]} />
			<T.MeshStandardMaterial color="#fbf7ee" flatShading />
		</T.Mesh>
		{#each [[0, 0, 0.46], [0.46, 0.2, -0.2], [0.46, -0.2, 0.2], [-0.2, 0.46, 0.2], [0.2, 0.46, -0.2]] as p, i (i)}
			<T.Mesh position={p as [number, number, number]}>
				<T.SphereGeometry args={[0.09, 6, 4]} />
				<T.MeshStandardMaterial color="#a8323f" />
			</T.Mesh>
		{/each}
	</T.Group>
	{#each { length: 9 } as _, i (i)}
		{@const on = Math.floor(time * 3 + i) % 2 === 0}
		<T.Mesh position={[(i - 4) * (w / 9), wallH - 0.05 - Math.sin((i / 8) * Math.PI) * 0.25, front + R + 0.1]}>
			<T.SphereGeometry args={[0.09, 6, 4]} />
			<T.MeshStandardMaterial color={on ? '#ffe36b' : '#c0563f'} emissive={on ? '#ffcc33' : '#000000'} emissiveIntensity={on ? 1 : 0} />
		</T.Mesh>
	{/each}
	<T.Mesh position={[0, 1.85, front + R + 0.1]}>
		<T.BoxGeometry args={[1.3, 0.12, 0.08]} />
		<T.MeshStandardMaterial color="#e8b93a" metalness={0.6} roughness={0.3} />
	</T.Mesh>
{/if}
