<script lang="ts">
	import type { Species } from '$lib/game/species';
	import { cachedThumbnail, fishThumbnail, THUMB_HEIGHT, THUMB_WIDTH } from './fishThumbnails';

	/** Vignette d'un poisson dans une liste : une simple image, rendue une fois par espèce. */
	/** `silhouette` : ombre sombre, pour un poisson pas encore trouvé. */
	let {
		species,
		width = THUMB_WIDTH / 2,
		height = THUMB_HEIGHT / 2,
		silhouette = false
	}: { species: Species; width?: number; height?: number; silhouette?: boolean } = $props();

	let loaded = $state<Record<string, string>>({});
	const url = $derived(loaded[species.id] ?? cachedThumbnail(species.id));

	$effect(() => {
		const current = species;
		if (cachedThumbnail(current.id) !== undefined) return;
		let alive = true;
		fishThumbnail(current).then((u) => {
			if (alive) loaded[current.id] = u;
		});
		return () => {
			alive = false;
		};
	});
</script>

{#if url}
	<img src={url} alt="" {width} {height} class:silhouette />
{:else}
	<span class="placeholder" style:width="{width}px" style:height="{height}px"></span>
{/if}

<style>
	.placeholder {
		display: inline-block;
	}
	.silhouette {
		filter: brightness(0) opacity(0.3);
	}
</style>
