<script lang="ts">
	import { useTask } from '@threlte/core';
	import { WILDLIFE, animalPose, buildWildlife, type Animal, type AnimalPose } from '$lib/game/wildlife';
	import type { Ship } from '$lib/game/navigation';
	import AnimalModel from './Animal.svelte';

	/**
	 * Les animaux du monde (wildlife.ts). Seuls ceux qui sont près du bateau
	 * sont animés et dessinés ; les autres n'existent qu'en mémoire.
	 */
	let { ship }: { ship: Ship } = $props();

	const animals = buildWildlife();
	let time = $state(0);
	let shown = $state<{ id: number; animal: Animal; pose: AnimalPose }[]>([]);

	useTask((delta) => {
		time += delta;
		const list: typeof shown = [];
		for (let id = 0; id < animals.length; id++) {
			const animal = animals[id];
			const home = animal.center ?? animal.path[0];
			if (Math.hypot(home.x - ship.x, home.z - ship.z) > WILDLIFE.viewDistance[animal.kind] + (animal.radius ?? 0)) continue;
			list.push({ id, animal, pose: animalPose(animal, time) });
		}
		shown = list;
	});

	// En mode dev, la console peut lister les animaux proches et où ils sont par rapport au bateau : __wildlife()
	if (import.meta.env.DEV)
		(globalThis as { __wildlife?: () => unknown[] }).__wildlife = () =>
			shown.map(({ animal, pose }) => ({ kind: animal.kind, visible: pose.visible, dx: pose.x - ship.x, dz: pose.z - ship.z, y: pose.y, spout: pose.spout, tail: pose.tail }));
</script>

{#each shown as entry (entry.id)}
	<AnimalModel animal={entry.animal} pose={entry.pose} t={time} />
{/each}
