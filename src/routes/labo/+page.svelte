<script lang="ts">
	/**
	 * Labo d'équilibrage : on joue la boucle de pêche sans 3D, sur la même
	 * sauvegarde que le jeu. Ce qu'on pêche et achète ici se retrouve dans le jeu.
	 */
	import { onMount } from 'svelte';
	import { RARITIES, RARITY_INFO, ZONES, OPEN_ZONE_IDS, RODS, BAITS, BOATS, type ZoneId } from '$lib/game/data';
	import { rarityOdds, type Catch } from '$lib/game/dice';
	import { buy, canEnter, castLine, inventoryCapacity, inventoryCount, inventoryValue, sellAll, teleport, upgradeOffers, type UpgradeId } from '$lib/game/progression';
	import { labo } from '$lib/game/labo.svelte';
	import { simulate, type Milestone } from '$lib/game/simulate';
	import { Game } from '$lib/game/game.svelte';
	import { SPECIES, speciesIn } from '$lib/game/species';
	import FishThumb from '$lib/components/fish/FishThumb.svelte';
	import { MAPS } from '$lib/game/world';

	const store = new Game();
	const game = $derived(store.data);
	let last = $state<Catch | null>(null);
	/** Le dernier lancer a été refusé : inventaire plein. */
	let full = $state(false);
	let casts = $state(0);
	let autoSell = $state(true);
	let milestones = $state<Milestone[]>([]);

	onMount(() => {
		store.load();
		store.startAutosave();
		return () => {
			store.stopAutosave();
			store.save();
		};
	});

	const offers = $derived(upgradeOffers(game));
	const pending = $derived(inventoryValue(game.inventory, game.runicInventory));
	const odds = $derived.by(() => {
		// Dépend de l'équipement : recalculé seulement quand il change.
		const loadout = { dice: [...game.dice], rod: game.rod, bait: game.bait };
		return OPEN_ZONE_IDS.map((zone) => ({ zone, ...rarityOdds(loadout, zone, 4000) }));
	});

	/** Toute action qui change la partie est sauvegardée tout de suite. */
	function act(change: () => void) {
		change();
		store.save();
	}

	function cast() {
		act(() => {
			// Vente auto : on vend avant, pour ne jamais buter sur un inventaire plein.
			if (autoSell) sellAll(game);
			const result = castLine(game, Math.random, { forceRunic: labo.forceRunic });
			full = !result;
			if (!result) return;
			last = result;
			casts++;
			if (autoSell) sellAll(game);
		});
	}

	const purchase = (id: UpgradeId) => act(() => buy(game, id));
	/** Comme depuis un port : le bateau se retrouve à quai dans le port de la zone. */
	const go = (zone: ZoneId) => act(() => teleport(game, zone));
	const cheat = (amount: number) => act(() => (game.money += amount));

	function reset() {
		if (!confirm('Effacer la sauvegarde (jeu et labo) et recommencer ?')) return;
		store.reset();
		last = null;
		casts = 0;
	}

	const pct = (p: number) => (p === 0 ? '·' : p < 0.001 ? '<0,1 %' : `${(p * 100).toFixed(1)} %`);
	const money = (n: number) => Math.floor(n).toLocaleString('fr-FR');
	const formatTime = (timestamp: number) =>
		new Date(timestamp).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

	function onkeydown(e: KeyboardEvent) {
		if (e.code === 'Space') {
			e.preventDefault();
			cast();
		}
	}
</script>

<svelte:window {onkeydown} onbeforeunload={() => store.save()} />

<div class="labo">
	<header>
		<h1>Labo de pêche</h1>
		<p>
			Même sauvegarde que le jeu : ce que tu pêches et achètes ici te suit dans le jeu.
			{store.lastSavedAt ? `Sauvegardé à ${formatTime(store.lastSavedAt)}.` : ''}
			Espace pour pêcher. Les valeurs se règlent dans <code>src/lib/game/data.ts</code>.
		</p>
		<a href="/">← Retour au jeu</a>
	</header>

	<section class="card main">
		<div class="stats">
			<div><span>Argent</span><strong>🪙 {money(game.money)}</strong></div>
			<div><span>Lancers</span><strong>{casts}</strong></div>
			<div><span>Zone</span><strong>{ZONES[game.zone].label}</strong></div>
		</div>
		<div class="loadout">
			Dés : {game.dice.map((f) => `d${f}`).join(' + ')} · {RODS[game.rod].label} (+{RODS[game.rod].bonus}) ·
			{BAITS[game.bait].label} ({BAITS[game.bait].rerolls} relance{BAITS[game.bait].rerolls > 1 ? 's' : ''}) ·
			{BOATS[game.boat].label}
		</div>

		<button class="cast" onclick={cast}>🎣 Pêcher</button>
		<div class="row">🎒 Inventaire : {inventoryCount(game)} / {inventoryCapacity()}</div>
		{#if full}<p class="warn">🎒 Inventaire plein : vends tes poissons pour pêcher à nouveau.</p>{/if}

		{#if last}
			<div class="result" style:--rarity={RARITY_INFO[last.rarity].color}>
				<div class="dice">
					{#each last.roll.values as value, i (i)}
						<span class="die" title={`d${last.roll.faces[i]}`}>{value}<small>d{last.roll.faces[i]}</small></span>
					{/each}
					{#if last.rodBonus}<span class="bonus">+{last.rodBonus}</span>{/if}
				</div>
				<div class="score">
					Score {last.score}
					{#if ZONES[last.zone].difficulty}<small>(−{ZONES[last.zone].difficulty} zone = {last.effectiveScore})</small>{/if}
				</div>
				<div class="fish">
					<FishThumb species={last.species} width={64} height={38} />
					<strong>{last.fishName}</strong>
					<span class="tag">{RARITY_INFO[last.rarity].label}</span>
					{#if last.runic}<span class="tag runic">✨ Runique</span>{/if}
					<span>🪙 {money(last.value)}</span>
				</div>
				{#if last.roll.rerolls.length}
					<div class="rerolls">
						Relances :
						{#each last.roll.rerolls as r, i (i)}
							<span class:kept={r.kept}>{r.from}→{r.to}</span>
						{/each}
					</div>
				{/if}
			</div>
		{/if}

		<div class="row">
			<label><input type="checkbox" bind:checked={autoSell} /> Vendre automatiquement</label>
			<label title="Pour tester l'effet runique, ici et dans le jeu (via « Retour au jeu »). Pas sauvegardé : se décoche au rechargement de la page.">
				<input type="checkbox" bind:checked={labo.forceRunic} /> Forcer les poissons runiques
			</label>
			<label title="Pour observer les 160 poissons (et leur version runique) dans le carnet du jeu (via « Retour au jeu »). Affichage seulement : la sauvegarde ne change pas. Se décoche au rechargement de la page.">
				<input type="checkbox" bind:checked={labo.revealBook} /> Tout voir dans le carnet
			</label>
			{#if !autoSell}
				<button onclick={() => act(() => { sellAll(game); full = false; })} disabled={pending === 0}>Vendre ({money(pending)} 🪙)</button>
			{/if}
		</div>
	</section>

	<section class="card">
		<h2>Boutique</h2>
		{#each offers as offer (offer.id)}
			<button class="offer" disabled={offer.cost === null || game.money < offer.cost} onclick={() => purchase(offer.id)}>
				<span><strong>{offer.label}</strong><small>{offer.description}</small></span>
				<span>{offer.cost === null ? 'MAX' : `🪙 ${money(offer.cost)}`}</span>
			</button>
		{/each}
	</section>

	<section class="card wide">
		<h2>Chances par zone avec l'équipement actuel</h2>
		<table>
			<thead>
				<tr>
					<th>Zone</th>
					{#each RARITIES as r (r)}<th style:color={RARITY_INFO[r].color}>{RARITY_INFO[r].label}</th>{/each}
					<th>Gain moyen</th>
					<th></th>
				</tr>
			</thead>
			<tbody>
				{#each odds as row (row.zone)}
					<tr class:current={row.zone === game.zone} class:locked={!canEnter(game, row.zone)}>
						<td>{ZONES[row.zone].label} <small>(−{ZONES[row.zone].difficulty}, ×{ZONES[row.zone].valueMultiplier})</small></td>
						{#each RARITIES as r (r)}<td>{pct(row.odds[r])}</td>{/each}
						<td>🪙 {row.averageValue.toFixed(1)}</td>
						<td>
							{#if row.zone === game.zone}ici
							{:else if canEnter(game, row.zone)}<button onclick={() => go(row.zone)}>Y aller</button>
							{:else}🔒 {BOATS[ZONES[row.zone].requiredBoat].label}{/if}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</section>

	<section class="card wide">
		<h2>Carnet de pêche</h2>
		<p class="hint">{Object.keys(game.journal).length} / {SPECIES.length} poissons découverts</p>
		{#each OPEN_ZONE_IDS as zone (zone)}
			<h3>{ZONES[zone].label} <small>· {MAPS[zone].boatName} · {speciesIn(zone).filter((s) => game.journal[s.id]).length}/20</small></h3>
			<div class="journal">
				{#each speciesIn(zone) as species (species.id)}
					{@const n = game.journal[species.id] ?? 0}
					<div class="entry" class:unknown={!n} style:--rarity={RARITY_INFO[species.rarity].color} title={n ? `${n} pêché(s) · 🪙 ${species.value}` : RARITY_INFO[species.rarity].label}>
						<FishThumb {species} width={80} height={48} />
						<span>{n ? species.name : '???'}</span>
					</div>
				{/each}
			</div>
		{/each}
	</section>

	<section class="card">
		<h2>Outils</h2>
		<p class="hint">La triche et « Recommencer » touchent aussi la partie du jeu.</p>
		<div class="row">
			<button onclick={() => cheat(1000)}>Triche : +1 000 🪙</button>
			<button onclick={() => cheat(100000)}>Triche : +100 000 🪙</button>
			<button onclick={reset}>Recommencer</button>
		</div>
		<h3>Joueur automatique (1 000 lancers)</h3>
		<p class="hint">Sur une partie à part, sans toucher à ta sauvegarde. Pêche, vend, achète toujours l'amélioration la moins chère et va dans la zone la plus rentable.</p>
		<button onclick={() => (milestones = simulate(1000).milestones.filter((m) => !m.event.startsWith('dés')))}>Lancer la simulation</button>
		{#if milestones.length}
			<ol class="milestones">
				{#each milestones as m, i (i)}<li><span>lancer {m.cast}</span> {m.event}</li>{/each}
			</ol>
		{/if}
	</section>
</div>

<style>
	:global(html, body) {
		overflow: auto;
	}
	.labo {
		--bg: #0b3a53;
		--card: #10475f;
		--text: #eaf4f8;
		--muted: #9fc0cf;
		color: var(--text);
		max-width: 1100px;
		margin: 0 auto;
		padding: 16px;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
		gap: 16px;
	}
	header,
	.wide {
		grid-column: 1 / -1;
	}
	header p {
		color: var(--muted);
		margin: 4px 0;
	}
	a {
		color: #8fd3ff;
	}
	h1,
	h2,
	h3 {
		margin: 0 0 8px;
	}
	.card {
		background: var(--card);
		border-radius: 12px;
		padding: 16px;
		overflow-x: auto;
	}
	.stats {
		display: flex;
		gap: 24px;
	}
	.stats span {
		display: block;
		color: var(--muted);
		font-size: 0.8rem;
	}
	.stats strong {
		font-size: 1.3rem;
	}
	.loadout,
	.hint {
		color: var(--muted);
		font-size: 0.85rem;
		margin: 8px 0;
	}
	button {
		border: 0;
		border-radius: 8px;
		padding: 6px 10px;
		background: #e8f3f8;
		color: #0b3a53;
		cursor: pointer;
		font: inherit;
	}
	button:disabled {
		opacity: 0.4;
		cursor: not-allowed;
	}
	.cast {
		width: 100%;
		font-size: 1.3rem;
		padding: 14px;
		margin: 8px 0;
		background: #f0c040;
		font-weight: 700;
	}
	.result {
		border-left: 6px solid var(--rarity);
		padding: 8px 12px;
		background: rgba(0, 0, 0, 0.15);
		border-radius: 8px;
	}
	.dice {
		display: flex;
		gap: 8px;
		align-items: center;
		flex-wrap: wrap;
	}
	.die {
		width: 44px;
		height: 44px;
		border-radius: 8px;
		background: #fff;
		color: #0b3a53;
		font-weight: 800;
		font-size: 1.3rem;
		display: grid;
		place-items: center;
		line-height: 1;
	}
	.die small {
		font-size: 0.55rem;
		font-weight: 400;
	}
	.bonus {
		font-weight: 700;
	}
	.score {
		margin-top: 6px;
	}
	.score small,
	.rerolls {
		color: var(--muted);
		font-size: 0.85rem;
	}
	.rerolls span {
		margin-right: 6px;
		text-decoration: line-through;
	}
	.rerolls span.kept {
		text-decoration: none;
		color: #9be39b;
	}
	.fish {
		display: flex;
		gap: 10px;
		align-items: baseline;
		font-size: 1.15rem;
		margin-top: 4px;
	}
	.tag {
		color: var(--rarity);
		font-weight: 700;
	}
	.tag.runic {
		color: #7a3df0;
	}
	.row {
		display: flex;
		gap: 8px;
		align-items: center;
		flex-wrap: wrap;
		margin-top: 8px;
	}
	.offer {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 8px;
		width: 100%;
		text-align: left;
		margin-bottom: 8px;
	}
	.offer small {
		display: block;
		opacity: 0.7;
	}
	table {
		border-collapse: collapse;
		width: 100%;
		font-size: 0.85rem;
	}
	th,
	td {
		padding: 6px 8px;
		text-align: left;
		white-space: nowrap;
	}
	tbody tr {
		border-top: 1px solid rgba(255, 255, 255, 0.1);
	}
	tr.current {
		background: rgba(240, 192, 64, 0.15);
	}
	tr.locked {
		opacity: 0.55;
	}
	td small {
		color: var(--muted);
	}
	.journal {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
		gap: 6px;
		margin-bottom: 12px;
	}
	.entry {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
		padding: 6px 4px;
		border-radius: 10px;
		background: rgba(255, 255, 255, 0.08);
		border-bottom: 3px solid var(--rarity);
		font-size: 0.75rem;
		text-align: center;
	}
	.entry.unknown :global(img) {
		filter: brightness(0) opacity(0.35);
	}
	.entry.unknown span {
		color: var(--muted);
	}
	h3 small {
		color: var(--muted);
		font-weight: 400;
	}
	.milestones {
		max-height: 260px;
		overflow: auto;
		font-size: 0.85rem;
		padding-left: 32px;
	}
	.milestones span {
		color: var(--muted);
		display: inline-block;
		width: 90px;
	}
	.warn {
		color: #b5462b;
		font-weight: 600;
	}
</style>
