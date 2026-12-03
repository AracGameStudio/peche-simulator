<script lang="ts">
	/**
	 * Inventaire : les poissons pêchés (une place chacun), l'équipement possédé
	 * (cannes, appâts, dés) et les habits du pingouin.
	 */
	import { BAITS, COMPASSES, RARITY_INFO, RARITIES, RODS, MAX_DICE, type Rarity } from '$lib/game/data';
	import { SPECIES_BY_ID } from '$lib/game/species';
	import { fishValue } from '$lib/game/dice';
	import { canSell, inventoryCapacity, inventoryCount, inventoryValue, sellAll, sellFish } from '$lib/game/progression';
	import { equipBait, equipDie, equipRod, unequipBait, unequipDie, unequipRod } from '$lib/game/equipment';
	import { CLOTHES, SLOT_LABELS, takeOff, wear, type ClothingSlot } from '$lib/game/wardrobe';
	import { ROD_LOOKS, dieLook, dieName } from '$lib/game/gear';
	import FishThumb from './fish/FishThumb.svelte';
	import PenguinPreview from './PenguinPreview.svelte';
	import type { Game } from '$lib/game/game.svelte';

	let { game, onclose, initialTab = 'poissons' }: { game: Game; onclose: () => void; initialTab?: 'poissons' | 'equipement' | 'habits' } = $props();

	type Tab = 'poissons' | 'equipement' | 'habits';
	// svelte-ignore state_referenced_locally
	let tab = $state<Tab>(initialTab);

	const money = (n: number) => Math.floor(n).toLocaleString('fr-FR');
	const capacity = $derived(inventoryCapacity(game.data));
	const count = $derived(inventoryCount(game.data));
	const total = $derived(inventoryValue(game.data.inventory, game.data.runicInventory));
	const sellable = $derived(canSell(game.data));

	/** Un tas de poissons de la même espèce (runiques à part). */
	interface Stack {
		key: string;
		id: string;
		runic: boolean;
		count: number;
		unit: number;
	}
	const rank = (r: Rarity) => (RARITIES as readonly Rarity[]).indexOf(r);
	const stacks = $derived.by(() => {
		const list: Stack[] = [];
		for (const [runic, stock] of [
			[true, game.data.runicInventory],
			[false, game.data.inventory]
		] as const) {
			for (const [id, n] of Object.entries(stock)) {
				const species = SPECIES_BY_ID[id];
				if (!species || n <= 0) continue;
				list.push({ key: `${runic ? 'r' : 'n'}:${id}`, id, runic, count: n, unit: fishValue(species.value, runic) });
			}
		}
		// Les plus précieux d'abord : runiques, puis rareté, puis valeur.
		return list.sort(
			(a, b) => Number(b.runic) - Number(a.runic) || rank(SPECIES_BY_ID[b.id].rarity) - rank(SPECIES_BY_ID[a.id].rarity) || b.unit - a.unit
		);
	});
	/** Une case par poisson, puis les cases vides. */
	const slots = $derived.by(() => {
		const filled = stacks.flatMap((s) => Array.from({ length: s.count }, () => s));
		return Array.from({ length: Math.max(capacity, filled.length) }, (_, i) => filled[i] ?? null);
	});

	let selectedKey = $state<string | null>(null);
	const selected = $derived(stacks.find((s) => s.key === selectedKey) ?? null);

	/** Toute action est sauvegardée tout de suite. */
	function act(change: () => unknown) {
		change();
		game.save();
	}

	const sellOne = (s: Stack) => act(() => sellFish(game.data, s.id, s.runic, 1));
	const sellStack = (s: Stack) => act(() => sellFish(game.data, s.id, s.runic, s.count));
	const sellEverything = () => act(() => sellAll(game.data));

	const rods = $derived(RODS.slice(0, game.data.bestRod + 1));
	const baits = $derived(BAITS.slice(0, game.data.bestBait + 1));
	const worn = $derived(game.data.wardrobe.worn);
	const owned = $derived(new Set(game.data.wardrobe.owned));
	const SLOTS: ClothingSlot[] = ['head', 'body', 'neck'];

	function onkeydown(e: KeyboardEvent) {
		// Échap désélectionne d'abord le poisson choisi ; I referme tout de suite.
		if (e.code === 'Escape' || e.code === 'KeyI') {
			e.stopPropagation();
			if (e.code === 'Escape' && selectedKey) selectedKey = null;
			else onclose();
		}
	}
</script>

<svelte:window {onkeydown} />

<div class="backdrop" role="presentation" onclick={onclose}>
	<div class="panel" role="dialog" aria-label="Inventaire" tabindex="-1" onclick={(e) => e.stopPropagation()} onkeydown={() => {}}>
		<header>
			<h2>🎒 Inventaire <small>🪙 {money(game.data.money)}</small></h2>
			<button class="close" onclick={onclose} aria-label="Fermer">✕</button>
		</header>

		<div class="tabs" role="tablist">
			<button role="tab" aria-selected={tab === 'poissons'} class:current={tab === 'poissons'} onclick={() => (tab = 'poissons')}>
				🐟 Poissons <small class:full={count >= capacity}>{count} / {capacity}</small>
			</button>
			<button role="tab" aria-selected={tab === 'equipement'} class:current={tab === 'equipement'} onclick={() => (tab = 'equipement')}>
				🎣 Équipement
			</button>
			<button role="tab" aria-selected={tab === 'habits'} class:current={tab === 'habits'} onclick={() => (tab = 'habits')}>👕 Habits</button>
		</div>

		{#if tab === 'poissons'}
			{#if count >= capacity}
				<p class="warn">Inventaire plein : vends des poissons pour pouvoir pêcher à nouveau.</p>
			{/if}
			<div class="fish-layout">
				<div class="slots">
					{#each slots as slot, i (i)}
						{#if slot}
							{@const species = SPECIES_BY_ID[slot.id]}
							<button
								class="slot"
								class:runic={slot.runic}
								class:selected={slot.key === selectedKey}
								style:--rarity={RARITY_INFO[species.rarity].color}
								title={species.name}
								onclick={() => (selectedKey = slot.key === selectedKey ? null : slot.key)}
							>
								<FishThumb {species} width={64} height={38} />
								{#if slot.runic}<span class="runic-mark">✨</span>{/if}
							</button>
						{:else}
							<div class="slot empty"></div>
						{/if}
					{/each}
				</div>

				<aside class="detail">
					{#if selected}
						{@const species = SPECIES_BY_ID[selected.id]}
						<FishThumb {species} width={128} height={76} />
						<strong>{species.name}</strong>
						<div class="tags">
							<span class="tag" style:--rarity={RARITY_INFO[species.rarity].color}>{RARITY_INFO[species.rarity].label}</span>
							{#if selected.runic}<span class="tag runic-tag">✨ Runique</span>{/if}
						</div>
						<div>× {selected.count} · 🪙 {money(selected.unit)} pièce</div>
						{#if sellable}
							<button class="sell" onclick={() => sellOne(selected)}>Vendre 1 (+{money(selected.unit)} 🪙)</button>
							{#if selected.count > 1}
								<button class="sell" onclick={() => sellStack(selected)}>Vendre les {selected.count} (+{money(selected.unit * selected.count)} 🪙)</button>
							{/if}
						{/if}
					{:else if count > 0}
						<p class="muted">Choisis un poisson pour le voir ou le vendre.</p>
					{:else}
						<p class="muted">Aucun poisson pour l'instant. Va pêcher !</p>
					{/if}
					{#if sellable && count > 0}
						<button class="sell all" onclick={sellEverything}>Tout vendre (+{money(total)} 🪙)</button>
					{:else if !sellable && count > 0}
						<p class="muted">On ne peut pas vendre ici.</p>
					{/if}
				</aside>
			</div>
		{:else if tab === 'equipement'}
			<section>
				<h3>Canne <small>bonus au score</small></h3>
				<div class="items">
					{#each rods as rod, level (level)}
						<div class="item" class:equipped={game.data.rod === level}>
							<span class="swatch" style:background={ROD_LOOKS[level].color}></span>
							<span class="name">{rod.label} <small>+{rod.bonus}</small></span>
							{#if game.data.rod === level}
								{#if level > 0}
									<button onclick={() => act(() => unequipRod(game.data))}>Déséquiper</button>
								{:else}
									<span class="badge">En main</span>
								{/if}
							{:else}
								<button class="primary" onclick={() => act(() => equipRod(game.data, level))}>Équiper</button>
							{/if}
						</div>
					{/each}
				</div>
			</section>
			<section>
				<h3>Appât <small>relances du plus mauvais dé</small></h3>
				<div class="items">
					{#each baits as bait, level (level)}
						<div class="item" class:equipped={game.data.bait === level}>
							<span class="name">{bait.label} <small>{bait.rerolls} relance{bait.rerolls > 1 ? 's' : ''}</small></span>
							{#if game.data.bait === level}
								{#if level > 0}
									<button onclick={() => act(() => unequipBait(game.data))}>Déséquiper</button>
								{:else}
									<span class="badge">En main</span>
								{/if}
							{:else}
								<button class="primary" onclick={() => act(() => equipBait(game.data, level))}>Équiper</button>
							{/if}
						</div>
					{/each}
				</div>
				<p class="muted">Déséquiper une canne ou un appât reprend la canne en bambou ou le pain, toujours sur soi.</p>
			</section>
			<section>
				<h3>Dés <small>{game.data.dice.length} lancé{game.data.dice.length > 1 ? 's' : ''}, {MAX_DICE} au plus en tout</small></h3>
				<div class="dice-row">
					<span class="label">Lancés</span>
					{#each game.data.dice as faces, i (i)}
						<button
							class="die"
							style:--die={dieLook(faces).color}
							disabled={game.data.dice.length <= 1}
							title={game.data.dice.length <= 1 ? 'Il faut au moins un dé pour pêcher' : 'Ranger ce dé dans le sac'}
							onclick={() => act(() => unequipDie(game.data, i))}
						>
							{dieName(faces)} <small>ranger</small>
						</button>
					{/each}
				</div>
				<div class="dice-row">
					<span class="label">Dans le sac</span>
					{#each game.data.spareDice as faces, i (i)}
						<button class="die spare" style:--die={dieLook(faces).color} title="Lancer aussi ce dé" onclick={() => act(() => equipDie(game.data, i))}>
							{dieName(faces)} <small>sortir</small>
						</button>
					{:else}
						<span class="muted">vide</span>
					{/each}
				</div>
			</section>
			<section>
				<h3>Boussole <small>repère les bancs de poissons</small></h3>
				{#if game.data.compass > 0}
					<div class="item equipped">
						<span class="name">🧭 {COMPASSES[game.data.compass].label} <small>niveau {game.data.compass} / {COMPASSES.length - 1}</small></span>
						<span class="badge">Toujours active</span>
					</div>
					<ul class="reveals">
						{#each COMPASSES.slice(1) as tier, i (i)}
							<li class:locked={i + 1 > game.data.compass}>{i + 1 > game.data.compass ? '🔒' : '✓'} {tier.reveals}</li>
						{/each}
					</ul>
				{:else}
					<p class="muted">Pas encore de boussole : sans elle, les bancs de poissons restent invisibles.</p>
				{/if}
			</section>
			<p class="muted">Les nouvelles cannes, appâts, dés et la boussole s'achètent pour l'instant au <a href="/labo">Labo</a>.</p>
		{:else}
			<div class="wardrobe">
				<div class="mirror">
					<PenguinPreview outfit={worn} />
				</div>
				<div class="clothes">
					{#each SLOTS as slot (slot)}
						<section>
							<h3>{SLOT_LABELS[slot]}</h3>
							<div class="chips">
								<button class:current={!worn[slot]} onclick={() => act(() => takeOff(game.data.wardrobe, slot))}>Rien</button>
								{#each CLOTHES.filter((c) => c.slot === slot && owned.has(c.id)) as item (item.id)}
									<button class:current={worn[slot] === item.id} onclick={() => act(() => wear(game.data.wardrobe, item.id))}>
										{item.icon} {item.label}
									</button>
								{/each}
							</div>
						</section>
					{/each}
					<p class="muted">Les habits sont pour le style : ils ne changent pas la pêche.</p>
				</div>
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
	.panel {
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
	@keyframes open {
		from {
			transform: scale(0.9);
			opacity: 0;
		}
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
		margin-left: 8px;
		font-size: 1rem;
		color: #8a6a10;
	}
	h3 {
		margin: 14px 0 6px;
		font-size: 1.05rem;
	}
	h3 small,
	.muted {
		color: #8a8070;
		font-weight: 400;
		font-size: 0.85rem;
	}
	button {
		font: inherit;
		border: 0;
		cursor: pointer;
		color: inherit;
		background: #efe6d2;
		border-radius: 999px;
		padding: 6px 12px;
	}
	button:disabled {
		cursor: default;
		opacity: 0.5;
	}
	button.primary,
	.sell {
		background: #f5c518;
		font-weight: 700;
	}
	.tabs {
		display: flex;
		gap: 6px;
		flex-wrap: wrap;
		margin: 12px 0;
	}
	.tabs button.current {
		background: #f5c518;
		font-weight: 800;
	}
	.tabs small {
		color: #6b604c;
	}
	.tabs small.full,
	.warn {
		color: #b5462b;
		font-weight: 800;
	}
	.warn {
		margin: 0 0 10px;
	}
	.fish-layout {
		display: grid;
		grid-template-columns: 1fr 220px;
		gap: 14px;
	}
	.slots {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(76px, 1fr));
		gap: 6px;
		align-content: start;
	}
	.slot {
		position: relative;
		height: 60px;
		display: grid;
		place-items: center;
		padding: 0;
		border-radius: 12px;
		background: #f6eedc;
		border: 3px solid var(--rarity, transparent);
	}
	.slot.empty {
		border: 2px dashed #ddd0b4;
		background: transparent;
	}
	.slot.selected {
		background: #ffe9a8;
		transform: translateY(-2px);
	}
	.slot.runic {
		background: linear-gradient(135deg, #f3e8ff, #fff3d1);
		box-shadow: 0 0 8px #a259ff88;
	}
	.runic-mark {
		position: absolute;
		top: 2px;
		right: 4px;
		filter: drop-shadow(0 0 4px #a259ff);
	}
	.detail {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
		text-align: center;
		padding: 10px;
		border-radius: 16px;
		background: #f6eedc;
		align-self: start;
	}
	.detail .sell {
		width: 100%;
	}
	.detail .all {
		background: #5cb85c;
		color: #fff;
		margin-top: 6px;
	}
	.tags {
		display: flex;
		gap: 4px;
	}
	.tag {
		padding: 2px 8px;
		border-radius: 999px;
		background: var(--rarity, #ccc);
		color: #fff;
		font-weight: 800;
		font-size: 0.75rem;
		text-shadow: 0 1px 1px rgba(0, 0, 0, 0.3);
	}
	.runic-tag {
		background: linear-gradient(90deg, #7a3df0, #c58cff);
	}
	.items {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.item {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 6px 10px;
		border-radius: 12px;
		background: #f6eedc;
	}
	.item.equipped {
		background: #ffe9a8;
		box-shadow: inset 0 0 0 2px #f5c518;
	}
	.item .name {
		flex: 1;
	}
	.item small {
		color: #8a8070;
	}
	.swatch {
		width: 26px;
		height: 8px;
		border-radius: 4px;
		box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.2);
	}
	.reveals {
		margin: 6px 0 0;
		padding-left: 4px;
		list-style: none;
		font-size: 0.88rem;
	}
	.reveals .locked {
		color: #a59a86;
	}
	.badge {
		font-size: 0.8rem;
		font-weight: 700;
		color: #8a6a10;
	}
	.dice-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
		margin-bottom: 6px;
	}
	.dice-row .label {
		width: 90px;
		font-weight: 700;
	}
	.die {
		background: var(--die);
		font-weight: 800;
		color: #2b2b38;
		box-shadow: inset 0 -3px 0 rgba(0, 0, 0, 0.15);
	}
	.die small {
		font-weight: 400;
		opacity: 0.7;
	}
	.die.spare {
		opacity: 0.75;
	}
	.wardrobe {
		display: grid;
		grid-template-columns: 260px 1fr;
		gap: 16px;
	}
	.mirror {
		height: 320px;
		border-radius: 20px;
		background: radial-gradient(circle at 50% 40%, #e9f6fb, #bfe0ec);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.chips button.current {
		background: #f5c518;
		font-weight: 800;
	}
	@media (max-width: 640px) {
		.fish-layout,
		.wardrobe {
			grid-template-columns: 1fr;
		}
		.mirror {
			height: 240px;
		}
	}
</style>
