<script lang="ts">
	import { T, useTask } from '@threlte/core';
	import { CanvasTexture, SRGBColorSpace } from 'three';
	import {
		ICE,
		ICEBERGS,
		ISLAND,
		REEF,
		REGIONS,
		TOWN,
		WORLD_DEPTH,
		WORLD_WIDTH,
		PORTS,
		type Shape
	} from '$lib/game/map';
	import { buildDecor, chunkDecor, chunksAround, type Decor } from '$lib/game/decor';
	import type { Ship } from '$lib/game/navigation';
	import Port from './Port.svelte';

	/**
	 * Le monde ouvert : un grand terrain plat peint d'après la carte (l'eau y est
	 * découpée, l'eau animée passe en dessous), le décor proche du bateau et les ports.
	 */
	let { ship }: { ship: Ship } = $props();

	/** Hauteur du terrain au-dessus de l'eau. */
	const LAND_Y = 0.45;
	/** Pixels de texture par unité de jeu. */
	const RES = 4;

	function trace(ctx: CanvasRenderingContext2D, shape: Shape, grow = 0) {
		ctx.beginPath();
		switch (shape.kind) {
			case 'polygon':
				shape.points.forEach((q, i) => (i ? ctx.lineTo(q.x, q.z) : ctx.moveTo(q.x, q.z)));
				ctx.closePath();
				ctx.fill();
				if (grow) {
					ctx.lineWidth = grow * 2;
					ctx.stroke();
				}
				break;
			case 'ellipse':
				ctx.ellipse(shape.center.x, shape.center.z, shape.rx + grow, shape.rz + grow, 0, 0, Math.PI * 2);
				ctx.fill();
				break;
			case 'circle':
				ctx.arc(shape.center.x, shape.center.z, shape.r + grow, 0, Math.PI * 2);
				ctx.fill();
				break;
			case 'river':
				shape.points.forEach((q, i) => (i ? ctx.lineTo(q.x, q.z) : ctx.moveTo(q.x, q.z)));
				ctx.lineWidth = shape.width + grow * 2;
				ctx.stroke();
				break;
		}
	}

	function paintTerrain(): CanvasTexture {
		const canvas = document.createElement('canvas');
		canvas.width = Math.round(WORLD_WIDTH * RES);
		canvas.height = Math.round(WORLD_DEPTH * RES);
		const ctx = canvas.getContext('2d')!;
		ctx.scale(RES, RES);
		ctx.lineJoin = 'round';
		ctx.lineCap = 'round';

		// Herbe, avec des taches plus sombres pour casser l'uniformité.
		ctx.fillStyle = '#7cbd57';
		ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_DEPTH);
		let seed = 7;
		const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
		for (let i = 0; i < 260; i++) {
			ctx.fillStyle = i % 2 ? 'rgba(80, 140, 60, 0.25)' : 'rgba(150, 200, 100, 0.2)';
			ctx.beginPath();
			ctx.arc(rand() * WORLD_WIDTH, rand() * WORLD_DEPTH, 3 + rand() * 8, 0, Math.PI * 2);
			ctx.fill();
		}

		// La ville : une place pavée.
		ctx.fillStyle = '#cdbfa6';
		ctx.fillRect(TOWN.min.x, TOWN.min.z, TOWN.max.x - TOWN.min.x, TOWN.max.z - TOWN.min.z);

		// Rive boueuse et herbes hautes autour du marécage.
		ctx.fillStyle = ctx.strokeStyle = '#6f8a45';
		for (const region of REGIONS) if (region.zone === 'marecage') trace(ctx, region.shape, 14);
		ctx.fillStyle = ctx.strokeStyle = '#7a7048';
		for (const region of REGIONS) if (region.zone === 'marecage') trace(ctx, region.shape, 5);

		// Plages et berges : l'eau un peu élargie, en sable.
		ctx.fillStyle = ctx.strokeStyle = '#e2cf98';
		for (const region of REGIONS) if (region.zone !== 'marecage') trace(ctx, region.shape, 1.6);

		// On découpe l'eau : l'eau animée, en dessous, apparaît par les trous.
		ctx.globalCompositeOperation = 'destination-out';
		ctx.fillStyle = ctx.strokeStyle = '#000';
		for (const region of REGIONS) trace(ctx, region.shape);
		ctx.globalCompositeOperation = 'source-over';

		// Les terres au milieu de l'eau.
		ctx.fillStyle = ctx.strokeStyle = '#eef4f8';
		trace(ctx, ICE);
		ctx.fillStyle = '#e8d49a';
		trace(ctx, ISLAND);
		ctx.fillStyle = '#62ad48';
		if (ISLAND.kind === 'ellipse') trace(ctx, { ...ISLAND, rx: ISLAND.rx * 0.8, rz: ISLAND.rz * 0.55 });
		ctx.fillStyle = '#8b9096';
		for (const rock of REEF) trace(ctx, rock);
		ctx.fillStyle = '#f4f9fc';
		for (const berg of ICEBERGS) trace(ctx, berg);

		const texture = new CanvasTexture(canvas);
		texture.colorSpace = SRGBColorSpace;
		texture.anisotropy = 4;
		return texture;
	}

	const terrain = paintTerrain();

	const { chunks, always } = chunkDecor(buildDecor());
	const chunkKeys = $derived(chunksAround(ship.x, ship.z).join('|'));
	const nearby = $derived(chunkKeys.split('|').flatMap((key) => chunks.get(key) ?? []));

	let time = $state(0);
	useTask((delta) => {
		time += delta;
	});

	const TREE_COLORS = ['#3f8f3a', '#57a843', '#4c9a3c'];
	const HOUSE_COLORS = ['#e8d8b8', '#d9b99b', '#f0e6d2', '#c9a27e'];
	const ROOF_COLORS = ['#b5523b', '#7a4e3a', '#4f6d8a', '#b5523b'];
</script>

<!-- Terrain : plan peint, troué là où il y a de l'eau. -->
<T.Mesh position={[WORLD_WIDTH / 2, LAND_Y, WORLD_DEPTH / 2]} rotation.x={-Math.PI / 2} receiveShadow>
	<T.PlaneGeometry args={[WORLD_WIDTH, WORLD_DEPTH]} />
	<T.MeshStandardMaterial map={terrain} alphaTest={0.5} roughness={1} />
</T.Mesh>
<!-- Bord du terrain : une tranche de terre sous l'herbe, pour l'épaisseur des rives. -->
<T.Mesh position={[WORLD_WIDTH / 2, LAND_Y - 0.2, WORLD_DEPTH / 2]} rotation.x={-Math.PI / 2}>
	<T.PlaneGeometry args={[WORLD_WIDTH, WORLD_DEPTH]} />
	<T.MeshStandardMaterial map={terrain} alphaTest={0.5} color="#a08a60" roughness={1} />
</T.Mesh>

{#each Object.values(PORTS) as port (port.zone)}
	<Port {port} landY={LAND_Y} />
{/each}

{#snippet prop(d: Decor)}
	{#if d.kind === 'tree'}
		<T.Group position={[d.x, LAND_Y, d.z]} scale={d.s} rotation.y={d.rot}>
			<T.Mesh position.y={0.6} castShadow>
				<T.CylinderGeometry args={[0.12, 0.18, 1.2, 5]} />
				<T.MeshStandardMaterial color="#7a5230" flatShading />
			</T.Mesh>
			<T.Mesh position.y={1.6} castShadow>
				<T.DodecahedronGeometry args={[0.9, 0]} />
				<T.MeshStandardMaterial color={TREE_COLORS[d.v]} flatShading />
			</T.Mesh>
		</T.Group>
	{:else if d.kind === 'pine'}
		<T.Group position={[d.x, LAND_Y, d.z]} scale={d.s}>
			<T.Mesh position.y={0.3}>
				<T.CylinderGeometry args={[0.1, 0.14, 0.6, 5]} />
				<T.MeshStandardMaterial color="#6b4a2b" flatShading />
			</T.Mesh>
			<T.Mesh position.y={1.4} castShadow>
				<T.ConeGeometry args={[0.75, 2.2, 6]} />
				<T.MeshStandardMaterial color="#2f6f3a" flatShading />
			</T.Mesh>
		</T.Group>
	{:else if d.kind === 'palm'}
		<T.Group position={[d.x, LAND_Y, d.z]} scale={d.s} rotation.y={d.rot}>
			<T.Mesh position={[0.15, 0.9, 0]} rotation.z={-0.2} castShadow>
				<T.CylinderGeometry args={[0.08, 0.13, 1.8, 5]} />
				<T.MeshStandardMaterial color="#9a7448" flatShading />
			</T.Mesh>
			{#each [0, 1, 2, 3, 4] as i (i)}
				<T.Mesh position={[0.32, 1.8, 0]} rotation={[0, (i / 5) * Math.PI * 2, 0.5]} castShadow>
					<T.BoxGeometry args={[1.3, 0.04, 0.3]} />
					<T.MeshStandardMaterial color="#3e9a3a" flatShading />
				</T.Mesh>
			{/each}
		</T.Group>
	{:else if d.kind === 'reed'}
		<T.Group position={[d.x, LAND_Y - 0.1, d.z]} scale={d.s} rotation.y={d.rot}>
			{#each [-0.12, 0, 0.12] as dx, i (i)}
				<T.Mesh position={[dx, 0.35, i * 0.05]} rotation.z={dx * 1.5}>
					<T.CylinderGeometry args={[0.02, 0.03, 0.7, 4]} />
					<T.MeshStandardMaterial color="#6b8e23" />
				</T.Mesh>
			{/each}
		</T.Group>
	{:else if d.kind === 'house'}
		<T.Group position={[d.x, LAND_Y, d.z]} scale={d.s}>
			<T.Mesh position.y={0.8} castShadow receiveShadow>
				<T.BoxGeometry args={[3, 1.6, 2.4]} />
				<T.MeshStandardMaterial color={HOUSE_COLORS[d.v]} flatShading />
			</T.Mesh>
			<T.Mesh position.y={2} rotation.y={Math.PI / 4} castShadow>
				<T.ConeGeometry args={[2.2, 1.2, 4]} />
				<T.MeshStandardMaterial color={ROOF_COLORS[d.v]} flatShading />
			</T.Mesh>
			<T.Mesh position={[0, 0.5, 1.21]}>
				<T.BoxGeometry args={[0.6, 1, 0.02]} />
				<T.MeshStandardMaterial color="#6e4a26" />
			</T.Mesh>
		</T.Group>
	{:else if d.kind === 'rock'}
		<T.Mesh position={[d.x, 0.2, d.z]} rotation.y={d.rot} scale={[d.s * 0.9, d.s * 0.35, d.s * 0.9]} castShadow>
			<T.DodecahedronGeometry args={[1, 0]} />
			<T.MeshStandardMaterial color="#7d8288" flatShading />
		</T.Mesh>
	{:else if d.kind === 'iceberg'}
		<T.Mesh position={[d.x, 0.4, d.z]} rotation.y={d.rot} scale={[d.s, d.s * 0.45, d.s * 0.85]} castShadow>
			<T.DodecahedronGeometry args={[1, 0]} />
			<T.MeshStandardMaterial color="#f2f8fc" flatShading />
		</T.Mesh>
	{:else if d.kind === 'snow'}
		<T.Mesh position={[d.x, LAND_Y, d.z]} scale={[d.s, d.s * 0.5, d.s]}>
			<T.SphereGeometry args={[1, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2]} />
			<T.MeshStandardMaterial color="#ffffff" flatShading />
		</T.Mesh>
	{:else if d.kind === 'buoy'}
		<T.Group position={[d.x, Math.sin(time * 1.5 + d.x) * 0.1, d.z]}>
			<T.Mesh position.y={0.3} castShadow>
				<T.ConeGeometry args={[0.4, 1, 8]} />
				<T.MeshStandardMaterial color={d.v ? '#e74c3c' : '#2e9b4f'} flatShading />
			</T.Mesh>
			<T.Mesh position.y={0.25}>
				<T.CylinderGeometry args={[0.36, 0.36, 0.15, 8]} />
				<T.MeshStandardMaterial color="#f4f4f4" />
			</T.Mesh>
		</T.Group>
	{:else if d.kind === 'lighthouse'}
		<T.Group position={[d.x, LAND_Y, d.z]}>
			<T.Mesh position.y={2.5} castShadow>
				<T.CylinderGeometry args={[0.6, 0.9, 5, 8]} />
				<T.MeshStandardMaterial color="#f4f1ea" flatShading />
			</T.Mesh>
			{#each [1.2, 3.2] as y (y)}
				<T.Mesh position.y={y}>
					<T.CylinderGeometry args={[0.83 - y * 0.05, 0.86 - y * 0.05, 0.6, 8]} />
					<T.MeshStandardMaterial color="#c0392b" flatShading />
				</T.Mesh>
			{/each}
			<T.Mesh position.y={5.4}>
				<T.SphereGeometry args={[0.45, 8, 6]} />
				<T.MeshStandardMaterial color="#fff2a8" emissive="#ffd84a" emissiveIntensity={0.6 + Math.sin(time * 2) * 0.4} />
			</T.Mesh>
			<T.Mesh position.y={5.9}>
				<T.ConeGeometry args={[0.6, 0.6, 8]} />
				<T.MeshStandardMaterial color="#c0392b" flatShading />
			</T.Mesh>
		</T.Group>
	{:else if d.kind === 'gate'}
		<!-- Écluse : une porte de chaque côté de la rivière, sur la rive du fleuve. -->
		<T.Group position={[d.x, 0, d.z]}>
			{#each [-1, 1] as side (side)}
				<T.Mesh position={[0, 0.9, side * 4.6]} castShadow>
					<T.BoxGeometry args={[0.6, 1.8, 0.6]} />
					<T.MeshStandardMaterial color="#8a8f96" flatShading />
				</T.Mesh>
			{/each}
			<T.Mesh position={[0, 1.9, 0]} castShadow>
				<T.BoxGeometry args={[0.4, 0.25, 9.8]} />
				<T.MeshStandardMaterial color="#6e4a26" flatShading />
			</T.Mesh>
		</T.Group>
	{:else if d.kind === 'deadtree'}
		<!-- Arbre mort du marécage : tronc gris et deux branches nues. -->
		<T.Group position={[d.x, LAND_Y, d.z]} scale={d.s} rotation.y={d.rot}>
			<T.Mesh position.y={0.9} rotation.z={0.08} castShadow>
				<T.CylinderGeometry args={[0.08, 0.16, 1.8, 5]} />
				<T.MeshStandardMaterial color="#7a7266" flatShading />
			</T.Mesh>
			{#each [-1, 1] as side (side)}
				<T.Mesh position={[side * 0.25, 1.35 + side * 0.15, 0]} rotation.z={side * -0.8}>
					<T.CylinderGeometry args={[0.03, 0.06, 0.7, 4]} />
					<T.MeshStandardMaterial color="#6a6258" flatShading />
				</T.Mesh>
			{/each}
		</T.Group>
	{:else if d.kind === 'lily'}
		<T.Group position={[d.x, 0.05, d.z]} rotation.y={d.rot} scale={d.s}>
			<T.Mesh>
				<T.CylinderGeometry args={[0.45, 0.45, 0.03, 9, 1, false, 0.4, Math.PI * 2 - 0.4]} />
				<T.MeshStandardMaterial color="#4f8f3a" flatShading />
			</T.Mesh>
			{#if d.v}
				<T.Mesh position={[0.1, 0.1, 0.05]}>
					<T.DodecahedronGeometry args={[0.13, 0]} />
					<T.MeshStandardMaterial color="#f4a8c8" flatShading />
				</T.Mesh>
			{/if}
		</T.Group>
	{:else if d.kind === 'hut'}
		<!-- Paillote des tropiques. -->
		<T.Group position={[d.x, LAND_Y, d.z]} scale={d.s} rotation.y={d.rot}>
			<T.Mesh position.y={0.6} castShadow>
				<T.CylinderGeometry args={[0.9, 0.9, 1.2, 8]} />
				<T.MeshStandardMaterial color="#c9a46a" flatShading />
			</T.Mesh>
			<T.Mesh position.y={1.6} castShadow>
				<T.ConeGeometry args={[1.5, 1.2, 8]} />
				<T.MeshStandardMaterial color="#d8b860" flatShading />
			</T.Mesh>
			<T.Mesh position={[0, 0.45, 0.89]}>
				<T.BoxGeometry args={[0.5, 0.9, 0.04]} />
				<T.MeshStandardMaterial color="#6e4a26" />
			</T.Mesh>
		</T.Group>
	{:else if d.kind === 'penguin'}
		<!-- Petits manchots de la banquise (des cousins du héros, sans ciré). -->
		<T.Group position={[d.x, LAND_Y, d.z]} scale={d.s * 0.6} rotation.y={Math.sin(time * 0.5 + d.x) * 0.4}>
			<T.Mesh position.y={0.5} scale={[1, 1.3, 0.9]} castShadow>
				<T.SphereGeometry args={[0.35, 8, 6]} />
				<T.MeshStandardMaterial color="#23263a" flatShading />
			</T.Mesh>
			<T.Mesh position={[0, 0.48, 0.2]} scale={[0.8, 1.1, 0.5]}>
				<T.SphereGeometry args={[0.3, 8, 6]} />
				<T.MeshStandardMaterial color="#f4f1ea" flatShading />
			</T.Mesh>
			<T.Mesh position.y={1.02} castShadow>
				<T.SphereGeometry args={[0.24, 8, 6]} />
				<T.MeshStandardMaterial color="#23263a" flatShading />
			</T.Mesh>
			<T.Mesh position={[0, 0.98, 0.25]} rotation.x={Math.PI / 2}>
				<T.ConeGeometry args={[0.06, 0.15, 5]} />
				<T.MeshStandardMaterial color="#f39c32" />
			</T.Mesh>
		</T.Group>
	{:else if d.kind === 'mountain'}
		<T.Mesh position={[d.x, LAND_Y + d.s * 0.6, d.z]} rotation.y={d.rot}>
			<T.ConeGeometry args={[d.s, d.s * 1.2, 7]} />
			<T.MeshStandardMaterial color="#7d8a7a" flatShading />
		</T.Mesh>
		<T.Mesh position={[d.x, LAND_Y + d.s * 1.02, d.z]} rotation.y={d.rot}>
			<T.ConeGeometry args={[d.s * 0.3, d.s * 0.36, 7]} />
			<T.MeshStandardMaterial color="#f4f6f7" flatShading />
		</T.Mesh>
	{/if}
{/snippet}

{#each always as d, i (i)}
	{@render prop(d)}
{/each}
{#each nearby as d (d)}
	{@render prop(d)}
{/each}
