<script lang="ts">
	import { T, useTask } from '@threlte/core';
	import type { Species } from '$lib/game/species';
	import { FISH_MATERIAL, SILHOUETTE_MATERIAL, acquireFishGeometry, releaseFishGeometry, type FishGeometry } from './fishGeometry';
	import { RUNIC_MATERIAL, tickRunic } from './runicMaterial';

	/**
	 * Un poisson 3D low poly. `length` est sa longueur totale en unités de la
	 * scène. `swim` agite la queue et fait onduler le corps (mouvement d'attente).
	 * `runic` ajoute le reflet violet des poissons runiques (seconde passe sur la
	 * même géométrie, matière partagée).
	 * La géométrie est partagée entre tous les poissons de la même espèce et
	 * libérée quand plus aucun ne l'affiche.
	 */
	let {
		species,
		length = 1,
		swim = true,
		silhouette = false,
		runic = false,
		castShadow = false
	}: { species: Species; length?: number; swim?: boolean; silhouette?: boolean; runic?: boolean; castShadow?: boolean } = $props();

	let geometry = $state<FishGeometry>();
	$effect(() => {
		const current = species;
		geometry = acquireFishGeometry(current);
		return () => releaseFishGeometry(current.id);
	});

	let time = $state(0);
	useTask((delta) => {
		time += delta;
		// Horloge commune : tous les poissons runiques (scène et fenêtres 3D) brillent en rythme.
		if (glint) tickRunic(performance.now() / 1000);
	});

	const archetype = $derived(geometry?.model.archetype);
	/** Les anguilles ondulent plus lentement et plus amplement, les raies battent doucement. */
	const beat = $derived(archetype === 'anguille' ? 4 : archetype === 'raie' ? 2 : 6);
	const tailSwing = $derived(swim ? Math.sin(time * beat) * (archetype === 'anguille' ? 0.55 : 0.4) : 0);
	const bodySwing = $derived(swim ? Math.sin(time * beat - 1.2) * 0.07 : 0);
	const material = $derived(silhouette ? SILHOUETTE_MATERIAL : FISH_MATERIAL);
	const glint = $derived(runic && !silhouette);
</script>

{#if geometry}
	<T.Group scale={length}>
		<T.Group rotation.y={bodySwing}>
			<T.Mesh geometry={geometry.body} {material} {castShadow} />
			{#if glint}<T.Mesh geometry={geometry.body} material={RUNIC_MATERIAL} renderOrder={1} />{/if}
			<T.Group position.x={geometry.tailX} rotation.y={archetype === 'raie' ? tailSwing * 0.5 : tailSwing}>
				<T.Mesh geometry={geometry.tail} {material} {castShadow} />
				{#if glint}<T.Mesh geometry={geometry.tail} material={RUNIC_MATERIAL} renderOrder={1} />{/if}
			</T.Group>
		</T.Group>
	</T.Group>
{/if}
