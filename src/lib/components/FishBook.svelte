<script lang="ts">
	import { untrack } from 'svelte';
	/** Carnet des poissons : les 160 espèces, leurs mensurations de référence, tes records et tes dernières prises. */
	import { RARITY_INFO, ZONES, OPEN_ZONE_IDS, type ZoneId } from '$lib/game/data';
	import { SPECIES, SPECIES_BY_ID, speciesIn } from '$lib/game/species';
	import FishThumb from './fish/FishThumb.svelte';
	import FishViewer from './fish/FishViewer.svelte';
	import { MAPS } from '$lib/game/world';
	import { SEX_LABEL, SEX_SYMBOL, formatLength, formatWeight } from '$lib/game/measures';
	import type { Game } from '$lib/game/game.svelte';

	let { game, onclose }: { game: Game; onclose: () => void } = $props();

	let zone = $state<ZoneId>(untrack(() => game.data.zone));
	let selected = $state<string | null>(null);

	const found = $derived(SPECIES.filter((s) => game.data.journal[s.id]).length);
	const detail = $derived(selected ? SPECIES_BY_ID[selected] : null);
	const caught = $derived(detail ? (game.data.journal[detail.id] ?? 0) : 0);
	const stats = $derived(detail ? game.data.stats[detail.id] : undefined);
	const log = $derived(detail ? [...(game.data.log[detail.id] ?? [])].reverse().slice(0, 10) : []);

	const date = (at: number) =>
		new Date(at).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

	function onkeydown(e: KeyboardEvent) {
		if (e.code === 'Escape') {
			e.stopPropagation();
			if (selected) selected = null;
			else onclose();
		}
	}
</script>

<svelte:window {onkeydown} />

<div class="backdrop" role="presentation" onclick={onclose}>
	<div class="book" role="dialog" aria-label="Carnet des poissons" tabindex="-1" onclick={(e) => e.stopPropagation()} onkeydown={() => {}}>
		<header>
			<h2>📖 Carnet des poissons <small>{found} / {SPECIES.length}</small></h2>
			<button class="close" onclick={onclose} aria-label="Fermer">✕</button>
		</header>

		{#if detail}
			{@const info = RARITY_INFO[detail.rarity]}
			<div class="detail" style:--rarity={info.color}>
				<button class="back" onclick={() => (selected = null)}>← Retour</button>
				<div class="hero">
					<!-- Modèle 3D complet, seulement pour le poisson ouvert ; ombre chinoise s'il n'est pas encore pêché. -->
					<div class="hero-fish"><FishViewer species={detail} silhouette={!caught} /></div>
					<div>
						<span class="tag">{info.label}</span>
						<h3>{caught ? detail.name : '???'}</h3>
						<p class="muted">{ZONES[detail.zone].label} · {MAPS[detail.zone].boatName}</p>
					</div>
				</div>

				<div class="cards">
					<div class="card">
						<h4>Référence</h4>
						<p>{formatLength(detail.reference.length)} · {formatWeight(detail.reference.weight)}</p>
						<p class="muted">Adulte typique</p>
					</div>
					<div class="card">
						<h4>Pêchés</h4>
						<p>{caught}</p>
						{#if stats}<p class="muted">{SEX_SYMBOL.male} {stats.males} · {SEX_SYMBOL.femelle} {stats.females}</p>{/if}
					</div>
					<div class="card">
						<h4>Prix</h4>
						<p>🪙 {detail.value}</p>
					</div>
				</div>

				{#if stats}
					<h4>Records</h4>
					<div class="cards records">
						<div class="card"><span>📏 Le plus long</span><strong>{formatLength(stats.maxLength)}</strong></div>
						<div class="card"><span>🤏 Le plus court</span><strong>{formatLength(stats.minLength)}</strong></div>
						<div class="card"><span>⚖️ Le plus lourd</span><strong>{formatWeight(stats.maxWeight)}</strong></div>
						<div class="card"><span>🪶 Le plus léger</span><strong>{formatWeight(stats.minWeight)}</strong></div>
					</div>

					<h4>Dernières prises</h4>
					<table>
						<tbody>
							{#each log as entry, i (i)}
								<tr>
									<td class="muted">{date(entry.at)}</td>
									<td title={SEX_LABEL[entry.sex]}>{SEX_SYMBOL[entry.sex]}</td>
									<td>{formatLength(entry.length)}</td>
									<td>{formatWeight(entry.weight)}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				{:else}
					<p class="muted">Pas encore pêché. On le trouve en {ZONES[detail.zone].label.toLowerCase()}, rareté {info.label.toLowerCase()}.</p>
				{/if}
			</div>
		{:else}
			<nav class="tabs">
				{#each OPEN_ZONE_IDS as z (z)}
					<button class:current={z === zone} onclick={() => (zone = z)}>
						{ZONES[z].label} <small>{speciesIn(z).filter((s) => game.data.journal[s.id]).length}/20</small>
					</button>
				{/each}
			</nav>
			<div class="grid">
				{#each speciesIn(zone) as s (s.id)}
					{@const n = game.data.journal[s.id] ?? 0}
					<button class="entry" class:unknown={!n} style:--rarity={RARITY_INFO[s.rarity].color} onclick={() => (selected = s.id)}>
						<FishThumb species={s} width={96} height={58} />
						<span>{n ? s.name : '???'}</span>
					</button>
				{/each}
			</div>
		{/if}
	</div>
</div>

<style>
	.backdrop {
		position: fixed;
		inset: 0;
		z-index: 30;
		display: grid;
		place-items: center;
		padding: 16px;
		background: rgba(10, 30, 45, 0.55);
	}
	.book {
		width: min(860px, 100%);
		max-height: calc(100vh - 32px);
		overflow: auto;
		background: #fffaf0;
		color: #3a3226;
		border-radius: 24px;
		border: 4px solid #2b2b38;
		box-shadow: 0 8px 0 rgba(0, 0, 0, 0.2);
		padding: 16px 20px 20px;
		animation: open 0.3s cubic-bezier(0.2, 1.4, 0.5, 1);
	}
	header {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}
	h2 {
		margin: 0;
		font-size: 1.4rem;
	}
	h2 small {
		white-space: nowrap;
	}
	h2 small,
	.muted,
	.tabs small {
		color: #8a8070;
		font-weight: 400;
	}
	button {
		font: inherit;
		border: 0;
		cursor: pointer;
		color: inherit;
	}
	.close,
	.back {
		background: #efe6d2;
		border-radius: 999px;
		padding: 6px 12px;
	}
	.tabs {
		display: flex;
		gap: 6px;
		flex-wrap: wrap;
		margin: 12px 0;
	}
	.tabs button {
		background: #efe6d2;
		border-radius: 999px;
		padding: 6px 12px;
	}
	.tabs button.current {
		background: #f5c518;
		font-weight: 800;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
		gap: 8px;
	}
	.entry {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 4px;
		padding: 8px 4px;
		border-radius: 14px;
		background: #f6eedc;
		border-bottom: 4px solid var(--rarity);
		font-size: 0.85rem;
		font-weight: 700;
		transition: transform 0.1s;
	}
	.entry:hover {
		transform: translateY(-2px);
	}
	.hero-fish {
		flex: none;
		width: 220px;
		height: 132px;
	}
	.unknown :global(img) {
		filter: brightness(0) opacity(0.3);
	}
	.entry.unknown span {
		color: #a89f8c;
	}
	.detail {
		margin-top: 12px;
	}
	.hero {
		display: flex;
		align-items: center;
		gap: 16px;
		flex-wrap: wrap;
		margin: 8px 0 12px;
	}
	.hero h3 {
		margin: 4px 0;
		font-size: 1.8rem;
	}
	.tag {
		padding: 2px 10px;
		border-radius: 999px;
		background: var(--rarity);
		color: #fff;
		font-weight: 800;
		font-size: 0.75rem;
		text-transform: uppercase;
	}
	h4 {
		margin: 14px 0 6px;
	}
	.cards {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
		gap: 8px;
	}
	.card {
		background: #f6eedc;
		border-radius: 14px;
		padding: 10px 12px;
	}
	.card h4 {
		margin: 0 0 4px;
		font-size: 0.85rem;
		color: #8a8070;
	}
	.card p {
		margin: 0;
		font-weight: 800;
	}
	.card .muted {
		font-weight: 400;
		font-size: 0.85rem;
	}
	.records .card {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.records span {
		font-size: 0.85rem;
		color: #8a8070;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.9rem;
	}
	td {
		padding: 6px 8px;
		border-top: 1px solid #efe6d2;
	}
	@keyframes open {
		from {
			opacity: 0;
			transform: scale(0.94);
		}
	}
</style>
