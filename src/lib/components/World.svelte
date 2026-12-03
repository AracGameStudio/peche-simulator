<script lang="ts">
	import { T, useTask, useThrelte } from '@threlte/core';
	import { onDestroy } from 'svelte';
	import { CanvasTexture, SRGBColorSpace, type BufferGeometry } from 'three';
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
	import { LAND_Y, getDecor, chunkDecor, chunksAround, type Decor } from '$lib/game/decor';
	import { ANIMATED_KINDS, DECOR_DEPTH_MATERIAL, DECOR_MATERIAL, buildDecorGeometry } from './decorMeshes';
	import type { Ship } from '$lib/game/navigation';
	import Port from './Port.svelte';
	import { DOCKS } from '$lib/game/docks';
	import CuteEye from './CuteEye.svelte';
	import { PATH, PATH_HALF_WIDTH, PLAZA } from '$lib/game/village';

	/**
	 * Le monde ouvert : un grand terrain plat peint d'après la carte (l'eau y est
	 * découpée, l'eau animée passe en dessous), le décor proche du bateau et les ports.
	 */
	let { ship }: { ship: Ship } = $props();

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

		// Ville des castors : place en terre battue semée de copeaux, et le chemin depuis le ponton.
		ctx.strokeStyle = '#a9824f';
		ctx.lineWidth = PATH_HALF_WIDTH * 2 + 0.9;
		ctx.beginPath();
		PATH.forEach((q, i) => (i ? ctx.lineTo(q.x, q.z) : ctx.moveTo(q.x, q.z)));
		ctx.stroke();
		ctx.strokeStyle = '#c4a06a';
		ctx.lineWidth = PATH_HALF_WIDTH * 2;
		ctx.stroke();
		ctx.fillStyle = '#a9824f';
		ctx.beginPath();
		ctx.ellipse(PLAZA.x, PLAZA.z, PLAZA.rx + 0.6, PLAZA.rz + 0.6, 0, 0, Math.PI * 2);
		ctx.fill();
		ctx.fillStyle = '#c9a46e';
		ctx.beginPath();
		ctx.ellipse(PLAZA.x, PLAZA.z, PLAZA.rx, PLAZA.rz, 0, 0, Math.PI * 2);
		ctx.fill();
		for (let i = 0; i < 260; i++) {
			const a = rand() * Math.PI * 2;
			const r = Math.sqrt(rand());
			ctx.fillStyle = i % 3 ? 'rgba(235, 205, 150, 0.7)' : 'rgba(140, 100, 60, 0.45)';
			ctx.fillRect(PLAZA.x + Math.cos(a) * r * PLAZA.rx, PLAZA.z + Math.sin(a) * r * PLAZA.rz, 0.35, 0.15);
		}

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

	const decor = getDecor();
	// Le décor immobile est fusionné par carré de carte (un maillage par carré, decorMeshes.ts) ;
	// seuls les éléments animés restent des objets à part.
	const animated = chunkDecor(decor.filter((d) => ANIMATED_KINDS.includes(d.kind)));
	const still = chunkDecor(decor.filter((d) => !ANIMATED_KINDS.includes(d.kind)));
	/** Les montagnes, visibles de loin, forment un maillage toujours affiché. */
	const alwaysGeometry = buildDecorGeometry(still.always, LAND_Y);

	const chunkKeys = $derived(chunksAround(ship.x, ship.z).join('|'));
	const nearbyAnimated = $derived(chunkKeys.split('|').flatMap((key) => animated.chunks.get(key) ?? []));

	/** Maillages des carrés déjà construits ; ceux qui s'éloignent trop du bateau sont libérés. */
	const tileCache = new Map<string, BufferGeometry>();
	const tiles = $derived(
		chunkKeys
			.split('|')
			.filter((key) => still.chunks.has(key))
			.map((key) => {
				let geometry = tileCache.get(key);
				if (!geometry) {
					geometry = buildDecorGeometry(still.chunks.get(key)!, LAND_Y);
					tileCache.set(key, geometry);
				}
				return { key, geometry };
			})
	);
	$effect(() => {
		// Un carré à plus de 4 carrés du bateau est libéré (il sera reconstruit si l'on revient).
		const keep = new Set(chunksAround(ship.x, ship.z, 4));
		void chunkKeys;
		for (const [key, geometry] of tileCache) {
			if (!keep.has(key)) {
				geometry.dispose();
				tileCache.delete(key);
			}
		}
	});
	onDestroy(() => {
		for (const geometry of tileCache.values()) geometry.dispose();
		tileCache.clear();
		alwaysGeometry.dispose();
	});

	// En mode dev, la console peut vérifier le décor en mémoire (__decorTiles) et le coût d'une image (__renderInfo).
	const { renderer } = useThrelte();
	if (import.meta.env.DEV)
		(globalThis as { __renderInfo?: () => { calls: number; triangles: number } }).__renderInfo = () => ({
			calls: renderer.info.render.calls,
			triangles: renderer.info.render.triangles
		});
	if (import.meta.env.DEV)
		(globalThis as { __decorTiles?: () => { tiles: number; vertices: number } }).__decorTiles = () => ({
			tiles: tileCache.size,
			vertices: [...tileCache.values()].reduce((n, g) => n + g.getAttribute('position').count, 0)
		});

	let time = $state(0);
	useTask((delta) => {
		time += delta;
	});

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

{#each Object.values(DOCKS) as dock (dock.zone)}
	<Port {dock} landY={LAND_Y} />
{/each}

{#snippet prop(d: Decor)}
	{#if d.kind === 'buoy'}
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
			{#each [-1, 1] as side (side)}
				<CuteEye position={[side * 0.09, 1.08, 0.17]} rotation={[0, side * 0.4, 0]} size={0.075} offset={d.x % 5} simple />
			{/each}
		</T.Group>
		{/if}
{/snippet}

<!-- Décor immobile : un maillage fusionné par carré proche du bateau, plus les montagnes. -->
<T.Mesh geometry={alwaysGeometry} material={DECOR_MATERIAL} />
{#each tiles as tile (tile.key)}
	<T.Mesh geometry={tile.geometry} material={DECOR_MATERIAL} customDepthMaterial={DECOR_DEPTH_MATERIAL} castShadow />
{/each}

{#each animated.always as d, i (i)}
	{@render prop(d)}
{/each}
{#each nearbyAnimated as d (d)}
	{@render prop(d)}
{/each}
