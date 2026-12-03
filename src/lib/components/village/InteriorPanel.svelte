<script lang="ts">
	/**
	 * Ce qu'on fait dans une maison de la ville des castors : acheter auprès du
	 * castor de la boutique (bateaux, dés, cannes et appâts), donner ses poissons
	 * au grand aquarium et visiter ses salles, ou se changer chez soi.
	 */
	import { HOUSES } from '$lib/game/village';
	import { RARITY_INFO, ZONES } from '$lib/game/data';
	import { buy, type UpgradeId } from '$lib/game/progression';
	import { SHOPS, catalog, shopOffers, type ShopKind } from '$lib/game/shops';
	import { AQUARIUM_ROOMS, aquariumCount, donatable, donate, roomSpecies } from '$lib/game/aquarium';
	import { SPECIES_BY_ID } from '$lib/game/species';
	import { dieLook, dieName } from '$lib/game/gear';
	import { playCatchJingle } from '$lib/game/audio';
	import FishThumb from '../fish/FishThumb.svelte';
	import type { Game } from '$lib/game/game.svelte';

	let { game, onleave, onwardrobe }: { game: Game; onleave: () => void; onwardrobe: () => void } = $props();

	const kind = $derived(game.interior!);
	const house = $derived(HOUSES.find((h) => h.kind === kind)!);
	const shop = $derived(kind === 'bateaux' || kind === 'casino' || kind === 'boutique' ? SHOPS[kind as ShopKind] : null);
	const money = (n: number) => Math.floor(n).toLocaleString('fr-FR');

	/** Ce que dit le castor : bonjour, puis merci après un achat. */
	let said = $state<string | null>(null);

	function purchase(id: UpgradeId) {
		if (!buy(game.data, id)) {
			said = 'Hmm… il te manque quelques pièces pour celui-là.';
			return;
		}
		said = shop?.thanks ?? null;
		game.save();
	}

	// --- Aquarium ---
	type AquaTab = 'salle' | 'don' | 'liste';
	let aquaTab = $state<AquaTab>('salle');
	const room = $derived(AQUARIUM_ROOMS[game.aquariumRoom]);
	const roomFish = $derived(roomSpecies(game.data, room));
	const gifts = $derived(donatable(game.data));
	const total = $derived(aquariumCount(game.data));
	let lastGift = $state<string | null>(null);

	function give(id: string, runic: boolean) {
		if (!donate(game.data, id, runic)) return;
		lastGift = `${SPECIES_BY_ID[id].name}${runic ? ' (runique !)' : ''} nage maintenant dans la salle « ${ZONES[SPECIES_BY_ID[id].zone].label} ».`;
		// On montre la salle du poisson donné.
		game.aquariumRoom = AQUARIUM_ROOMS.indexOf(SPECIES_BY_ID[id].zone);
		playCatchJingle(SPECIES_BY_ID[id].rarity);
		game.save();
	}
	function changeRoom(step: number) {
		game.aquariumRoom = (game.aquariumRoom + step + AQUARIUM_ROOMS.length) % AQUARIUM_ROOMS.length;
	}
</script>

<div class="panel" role="dialog" aria-label={house.label}>
	<header>
		<h2>{house.label}</h2>
		<span class="money">🪙 {money(game.data.money)}</span>
	</header>

	{#if shop}
		<div class="bubble">
			<strong>🦫 {shop.keeper}</strong>
			<p>{said ?? shop.greeting}</p>
		</div>

		{#if kind === 'casino'}
			<section>
				<h3>Tes dés</h3>
				<div class="dice">
					{#each [...game.data.dice, ...game.data.spareDice] as faces, i (i)}
						<span class="die" class:coin={faces === 2} style:--die={dieLook(faces).color}>{dieName(faces)}</span>
					{/each}
				</div>
				<p class="muted">Chaque dé ajouté est une pièce ; on l'améliore cran par cran jusqu'au d20.</p>
			</section>
			<section>
				<h3>Au comptoir</h3>
				{#each shopOffers(game.data, 'casino') as offer (offer.id)}
					<div class="item" class:maxed={offer.cost === null}>
						<div class="text">
							<strong>{offer.label}</strong>
							<small>{offer.description}</small>
						</div>
						{#if offer.cost === null}
							<span class="badge">Au maximum</span>
						{:else}
							<button class="buy" disabled={game.data.money < offer.cost} onclick={() => purchase(offer.id)}>🪙 {money(offer.cost)}</button>
						{/if}
					</div>
				{/each}
			</section>
		{:else}
			{#each catalog(game.data, kind as ShopKind) as section (section.title)}
				<section>
					<h3>{section.title}</h3>
					{#each section.items as item, i (i)}
						<div class="item" class:owned={item.status === 'owned'} class:locked={item.status === 'locked'}>
							<div class="text">
								<strong>{item.label}</strong>
								{#if item.detail}<small>{item.detail}</small>{/if}
							</div>
							{#if item.status === 'owned'}
								<span class="badge">✓ À toi</span>
							{:else if item.status === 'next'}
								<button class="buy" disabled={game.data.money < item.cost} onclick={() => purchase(item.offer)}>🪙 {money(item.cost)}</button>
							{:else}
								<span class="badge locked">🔒 {money(item.cost)}</span>
							{/if}
						</div>
					{/each}
				</section>
			{/each}
			{#if kind === 'bateaux'}
				<p class="muted">Ton nouveau bateau t'attend au ponton. Les cannes et appâts achetés se changent depuis l'inventaire.</p>
			{/if}
		{/if}
	{:else if kind === 'aquarium'}
		<div class="bubble">
			<strong>🦫 Sidonie, la conservatrice</strong>
			<p>{lastGift ?? 'Une salle par région ! Donne-moi un poisson de chaque espèce et il nagera dans son bassin.'}</p>
		</div>
		<div class="tabs">
			<button class:current={aquaTab === 'salle'} onclick={() => (aquaTab = 'salle')}>🐠 Salles</button>
			<button class:current={aquaTab === 'don'} onclick={() => (aquaTab = 'don')}>🎁 Faire un don {#if gifts.length}<small>({gifts.length})</small>{/if}</button>
			<button class:current={aquaTab === 'liste'} onclick={() => (aquaTab = 'liste')}>📜 Liste des dons <small>{total}</small></button>
		</div>

		{#if aquaTab === 'salle'}
			<div class="rooms">
				<button onclick={() => changeRoom(-1)} aria-label="Salle précédente">◀</button>
				<div>
					<strong>Salle {game.aquariumRoom + 1} · {ZONES[room].label}</strong>
					<small>{aquariumCount(game.data, room)} / {roomFish.length} espèces</small>
				</div>
				<button onclick={() => changeRoom(1)} aria-label="Salle suivante">▶</button>
			</div>
			<div class="grid">
				{#each roomFish as fish (fish.species.id)}
					<div class="cell" class:given={!!fish.donation} title={fish.donation ? fish.species.name : '???'} style:--rarity={RARITY_INFO[fish.species.rarity].color}>
						<FishThumb species={fish.species} width={56} height={34} silhouette={!fish.donation} />
						{#if fish.donation?.runic}<span class="sparkle">✨</span>{/if}
					</div>
				{/each}
			</div>
			<p class="muted">Flèches ◀ ▶ (ou Q / D) pour changer de salle.</p>
		{:else if aquaTab === 'don'}
			{#if gifts.length === 0}
				<p class="muted">Aucun poisson de ton inventaire ne manque à l'aquarium. Va pêcher de nouvelles espèces !</p>
			{/if}
			{#each gifts as gift (gift.species.id + gift.runic)}
				<div class="item">
					<FishThumb species={gift.species} width={56} height={34} />
					<div class="text">
						<strong>{gift.species.name}{#if gift.runic} ✨{/if}</strong>
						<small>{ZONES[gift.species.zone].label} · {RARITY_INFO[gift.species.rarity].label}</small>
					</div>
					<button class="buy" onclick={() => give(gift.species.id, gift.runic)}>Donner</button>
				</div>
			{/each}
			<p class="muted">Un poisson donné quitte ton inventaire (il ne se vend plus). Un runique peut remplacer plus tard le même poisson normal.</p>
		{:else}
			<p class="muted">{total} / {Object.keys(SPECIES_BY_ID).length} espèces données.</p>
			{#each AQUARIUM_ROOMS as zone (zone)}
				{@const given = roomSpecies(game.data, zone).filter((f) => f.donation)}
				{#if given.length}
					<h3>{ZONES[zone].label} <small>{given.length} / 20</small></h3>
					<ul class="list">
						{#each given as fish (fish.species.id)}
							<li style:--rarity={RARITY_INFO[fish.species.rarity].color}>
								<span class="dot"></span>{fish.species.name}{#if fish.donation?.runic} ✨{/if}
							</li>
						{/each}
					</ul>
				{/if}
			{/each}
		{/if}
	{:else}
		<div class="bubble">
			<strong>🏠 Chez toi</strong>
			<p>Le feu crépite, le lit est fait… Une bonne maison de pingouin pêcheur !</p>
		</div>
		<button class="wide" onclick={onwardrobe}>👕 Changer de tenue</button>
	{/if}

	<button class="leave" onclick={onleave}>🚪 Sortir <kbd>E</kbd></button>
</div>

<style>
	.panel {
		position: fixed;
		top: 76px;
		right: 16px;
		bottom: 16px;
		width: min(380px, calc(100vw - 32px));
		overflow: auto;
		z-index: 20;
		padding: 14px 16px;
		border-radius: 22px;
		background: #fffaf0;
		color: #3a3226;
		border: 4px solid #6e4426;
		box-shadow: 0 6px 0 rgba(0, 0, 0, 0.2);
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	header {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
	}
	h2 {
		margin: 0;
		font-size: 1.3rem;
		color: #5a3b22;
	}
	h3 {
		margin: 8px 0 4px;
		font-size: 1rem;
	}
	h3 small,
	.muted,
	.text small {
		color: #8a8070;
		font-weight: 400;
		font-size: 0.8rem;
	}
	.money {
		font-weight: 800;
		color: #8a6a10;
	}
	.bubble {
		padding: 8px 12px;
		border-radius: 14px;
		background: #f3e6cc;
		position: relative;
	}
	.bubble p {
		margin: 4px 0 0;
		font-size: 0.9rem;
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
		opacity: 0.5;
		cursor: default;
	}
	.buy {
		background: #f5c518;
		font-weight: 800;
		white-space: nowrap;
	}
	.item {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 6px 8px;
		border-radius: 12px;
		background: #f6eedc;
		margin-bottom: 4px;
	}
	.item .text {
		flex: 1;
		display: flex;
		flex-direction: column;
	}
	.item.owned {
		background: #e3f1d8;
	}
	.item.locked {
		opacity: 0.6;
	}
	.badge {
		font-size: 0.8rem;
		font-weight: 700;
		color: #4a7a3a;
		white-space: nowrap;
	}
	.badge.locked {
		color: #8a8070;
	}
	.dice {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.die {
		padding: 4px 10px;
		border-radius: 8px;
		background: var(--die);
		font-weight: 800;
		color: #2b2b38;
	}
	.die.coin {
		border-radius: 999px;
		box-shadow: inset 0 0 0 2px #b07a22;
	}
	.tabs {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}
	.tabs .current {
		background: #f5c518;
		font-weight: 800;
	}
	.rooms {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		text-align: center;
	}
	.rooms div {
		display: flex;
		flex-direction: column;
	}
	.rooms small {
		color: #8a8070;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(62px, 1fr));
		gap: 4px;
	}
	.cell {
		position: relative;
		display: grid;
		place-items: center;
		height: 44px;
		border-radius: 10px;
		background: #e9e2d2;
	}
	.cell.given {
		background: #d6eef5;
		box-shadow: inset 0 0 0 2px var(--rarity);
	}
	.sparkle {
		position: absolute;
		top: 0;
		right: 2px;
		font-size: 0.75rem;
	}
	.list {
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: 0.9rem;
	}
	.list li {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--rarity);
	}
	.wide {
		width: 100%;
		background: #f5c518;
		font-weight: 800;
	}
	.leave {
		margin-top: auto;
		background: #6e4426;
		color: #fffaf0;
		font-weight: 800;
	}
	kbd {
		font-size: 0.75rem;
		opacity: 0.8;
	}
</style>
