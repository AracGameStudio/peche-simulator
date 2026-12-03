<script lang="ts">
	import { T, useTask } from '@threlte/core';
	import { onDestroy } from 'svelte';
	import { CatmullRomCurve3, MeshStandardMaterial, TubeGeometry, Vector3 } from 'three';
	import { DOCKS, dockDeckY } from '$lib/game/docks';
	import { ropeAmount } from '$lib/game/mooring';
	import { toLocal, toWorld } from '$lib/game/hull';
	import { MAPS } from '$lib/game/world';
	import type { Game } from '$lib/game/game.svelte';

	/**
	 * Les amarres : deux cordes, de l'avant et de l'arrière du bateau aux deux
	 * bittes du ponton. À l'attache, chaque corde vole en arc jusqu'à sa bitte
	 * puis se tend ; au largage, elle revient à bord. Le tube de la corde n'est
	 * reconstruit que quand il change (pendant l'animation), jamais une fois amarré.
	 */
	let { game }: { game: Game } = $props();

	const material = new MeshStandardMaterial({ color: '#d8c08a', roughness: 0.9 });
	let geometries = $state<[TubeGeometry | null, TubeGeometry | null]>([null, null]);
	let signature = '';

	const a = new Vector3();
	const b = new Vector3();

	/** Courbe d'une corde : du taquet `a` vers la bitte `b`, lancée jusqu'à `k` (0 à 1). */
	function rope(k: number): Vector3[] {
		const tip = new Vector3().lerpVectors(a, b, k);
		tip.y += Math.sin(k * Math.PI) * 1.4;
		const points: Vector3[] = [];
		const sag = 0.25 + (1 - k) * 0.35;
		for (let i = 0; i <= 10; i++) {
			const s = i / 10;
			const p = new Vector3().lerpVectors(a, tip, s);
			p.y -= Math.sin(s * Math.PI) * sag * a.distanceTo(tip) * 0.25;
			points.push(p);
		}
		return points;
	}

	function rebuild(i: 0 | 1, points: Vector3[] | null) {
		geometries[i]?.dispose();
		const next: [TubeGeometry | null, TubeGeometry | null] = [...geometries];
		next[i] = points ? new TubeGeometry(new CatmullRomCurve3(points), 20, 0.05, 5, false) : null;
		geometries = next;
	}

	useTask(() => {
		const state = game.mooring;
		const amount = ropeAmount(state);
		const ship = game.data.ship;
		const key = `${state.dock}|${amount.toFixed(3)}|${ship.x.toFixed(2)}|${ship.z.toFixed(2)}|${ship.heading.toFixed(3)}`;
		if (key === signature) return;
		signature = key;
		if (!state.dock || amount <= 0) {
			if (geometries[0] || geometries[1]) {
				rebuild(0, null);
				rebuild(1, null);
			}
			return;
		}
		const dock = DOCKS[state.dock];
		const hull = MAPS[game.data.zone].hull;
		const boat = { x: ship.x, z: ship.z, angle: ship.heading };
		// Le flanc du bateau tourné vers le ponton.
		const head = dock.boxes[dock.boxes.length - 1];
		const side = Math.sign(toLocal(boat, head).z) || 1;
		const cleats = [hull.length * 0.32, -hull.length * 0.32].map((lx) => toWorld(boat, lx, side * (hull.width / 2 - 0.1)));
		// Chaque taquet va à la bitte la plus proche (l'avant à l'une, l'arrière à l'autre).
		const [b0, b1] = dock.bollards;
		const near0 = Math.hypot(cleats[0].x - b0.x, cleats[0].z - b0.z) <= Math.hypot(cleats[0].x - b1.x, cleats[0].z - b1.z);
		const pairs = near0 ? [b0, b1] : [b1, b0];
		const top = dockDeckY(dock) + 0.38;
		for (const i of [0, 1] as const) {
			// Les deux cordes partent l'une après l'autre.
			const k = Math.min(1, Math.max(0, amount * 1.6 - i * 0.6));
			a.set(cleats[i].x, hull.height + 0.2, cleats[i].z);
			b.set(pairs[i].x, top, pairs[i].z);
			rebuild(i, k > 0.01 ? rope(k) : null);
		}
	});

	onDestroy(() => {
		geometries[0]?.dispose();
		geometries[1]?.dispose();
		material.dispose();
	});
</script>

{#each geometries as geometry, i (i)}
	{#if geometry}
		<T.Mesh {geometry} {material} castShadow />
	{/if}
{/each}
