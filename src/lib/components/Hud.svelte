<script lang="ts">
	import type { Game } from '$lib/game/game.svelte';
	import type { Fishing } from '$lib/game/fishing.svelte';
	import { RARITY_INFO, ZONES, ZONE_IDS, type ZoneId } from '$lib/game/data';
	import { canFishIn, inventoryValue, sellAll, travel } from '$lib/game/progression';
	import { MAPS } from '$lib/game/world';

	let { game, fishing, nearSpot, onfish }: { game: Game; fishing: Fishing; nearSpot: boolean; onfish: () => void } =
		$props();

	const formatTime = (timestamp: number) =>
		new Date(timestamp).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
	const money = (n: number) => Math.floor(n).toLocaleString('fr-FR');

	const fishCount = $derived(Object.values(game.data.inventory).reduce((a, b) => a + b, 0));
	const pending = $derived(inventoryValue(game.data.inventory));
	const showResult = $derived(fishing.timeline.phase === 'result' && fishing.current !== null);

	function sell() {
		sellAll(game.data);
		game.save();
	}

	const unlockedZones = $derived(ZONE_IDS.filter((z) => canFishIn(game.data, z)));

	function go(zone: ZoneId) {
		if (fishing.busy) return;
		fishing.dismiss();
		travel(game.data, zone);
		game.save();
	}

	// Carton de titre à chaque arrivée dans une zone.
	let arrival = $state<ZoneId | null>(null);
	let lastZone: ZoneId | null = null;
	$effect(() => {
		const zone = game.data.zone;
		if (lastZone !== null && zone !== lastZone) {
			arrival = zone;
			const id = setTimeout(() => (arrival = null), 2500);
			lastZone = zone;
			return () => clearTimeout(id);
		}
		lastZone = zone;
	});

	function reset() {
		if (confirm('Effacer la sauvegarde et recommencer ?')) game.reset();
	}
</script>

<div class="hud">
	<div class="wallet">
		<div class="money">🪙 {money(game.data.money)}</div>
		{#if fishCount > 0}
			<button onclick={sell}>Vendre {fishCount} poisson{fishCount > 1 ? 's' : ''} (+{money(pending)} 🪙)</button>
		{/if}
	</div>
	{#if unlockedZones.length > 1}
		<nav class="zones" aria-label="Zones de pêche">
			{#each unlockedZones as zone (zone)}
				<button class:current={zone === game.data.zone} disabled={fishing.busy} onclick={() => go(zone)}>
					{ZONES[zone].label}
				</button>
			{/each}
		</nav>
	{/if}

	{#key arrival}
		{#if arrival}
			<div class="arrival">
				<div class="arrival-zone">{ZONES[arrival].label}</div>
				<div class="arrival-boat">à bord : {MAPS[arrival].boatName}</div>
			</div>
		{/if}
	{/key}

	<div class="save">
		{game.lastSavedAt ? `Sauvegardé à ${formatTime(game.lastSavedAt)}` : 'Pas encore sauvegardé'}
		<button onclick={() => game.save()}>Sauvegarder</button>
		<button onclick={reset}>Nouvelle partie</button>
	</div>

	{#if showResult && fishing.current}
		{@const c = fishing.current}
		{@const info = RARITY_INFO[c.rarity]}
		<div class="catch rarity-{c.rarity}" style:--rarity={info.color}>
			<div class="rarity">{info.label}{#if fishing.isNew}<span class="new">Nouveau !</span>{/if}</div>
			<div class="name">{c.fishName}</div>
			<div class="details">
				Score {c.score}{#if ZONES[c.zone].difficulty} (−{ZONES[c.zone].difficulty} {ZONES[c.zone].label}){/if}
				· 🪙 {money(c.value)}
			</div>
		</div>
	{/if}

	<div class="bottom">
		{#if nearSpot && !fishing.busy}
			<button class="fish-button" onclick={onfish}>🎣 Pêcher <kbd>E</kbd></button>
		{/if}
		<div class="help">
			{ZONES[game.data.zone].label} · {MAPS[game.data.zone].boatName} · ZQSD / WASD / flèches{#if !nearSpot}
				· Approche-toi de la bande jaune pour pêcher{/if} · <a href="/labo">Labo (boutique)</a>
		</div>
	</div>
</div>

<style>
	.hud {
		position: fixed;
		inset: 0;
		pointer-events: none;
		color: #fff;
		text-shadow: 0 1px 2px rgba(0, 0, 0, 0.6);
	}
	.wallet {
		position: absolute;
		top: 16px;
		left: 16px;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 8px;
	}
	.money {
		font-size: 1.5rem;
		font-weight: 700;
	}
	.save {
		position: absolute;
		top: 16px;
		right: 16px;
		display: flex;
		gap: 8px;
		align-items: center;
		font-size: 0.85rem;
	}
	.zones {
		position: absolute;
		top: 64px;
		left: 50%;
		transform: translateX(-50%);
		display: flex;
		gap: 6px;
		flex-wrap: wrap;
		justify-content: center;
		max-width: 50vw;
	}
	.zones button.current {
		background: #f0c040;
		font-weight: 700;
	}
	.zones button:disabled {
		opacity: 0.6;
		cursor: default;
	}
	.arrival {
		position: absolute;
		top: 38%;
		left: 50%;
		transform: translate(-50%, -50%);
		text-align: center;
		animation: arrival 2.5s ease-in-out forwards;
	}
	.arrival-zone {
		font-size: 3rem;
		font-weight: 900;
		letter-spacing: 0.04em;
	}
	.arrival-boat {
		font-size: 1.1rem;
		opacity: 0.9;
	}
	@keyframes arrival {
		0% {
			opacity: 0;
			transform: translate(-50%, -40%);
		}
		15%,
		75% {
			opacity: 1;
			transform: translate(-50%, -50%);
		}
		100% {
			opacity: 0;
		}
	}
	.catch {
		position: absolute;
		top: 18%;
		left: 50%;
		transform: translateX(-50%);
		min-width: 220px;
		padding: 12px 20px;
		border-radius: 14px;
		background: rgba(8, 30, 44, 0.85);
		border: 3px solid var(--rarity);
		text-align: center;
		animation: pop 0.35s cubic-bezier(0.2, 1.6, 0.5, 1);
	}
	.rarity {
		color: var(--rarity);
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		font-size: 0.85rem;
	}
	.new {
		margin-left: 8px;
		padding: 1px 6px;
		border-radius: 6px;
		background: #f0c040;
		color: #0b3a53;
		text-shadow: none;
		font-size: 0.7rem;
	}
	.name {
		font-size: 1.6rem;
		font-weight: 800;
		margin: 2px 0;
	}
	.details {
		font-size: 0.9rem;
		opacity: 0.9;
	}
	/* Les grosses prises se voient de loin. */
	.rarity-epique,
	.rarity-legendaire {
		box-shadow: 0 0 24px var(--rarity);
	}
	.rarity-legendaire {
		animation:
			pop 0.35s cubic-bezier(0.2, 1.6, 0.5, 1),
			glow 1.2s ease-in-out infinite alternate;
	}
	.bottom {
		position: absolute;
		bottom: 16px;
		left: 16px;
		right: 16px;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 10px;
	}
	.fish-button {
		font-size: 1.3rem;
		font-weight: 800;
		padding: 12px 28px;
		background: #f0c040;
		color: #0b3a53;
		box-shadow: 0 4px 0 #b8902a;
	}
	.fish-button:active {
		transform: translateY(3px);
		box-shadow: 0 1px 0 #b8902a;
	}
	kbd {
		font-size: 0.75rem;
		padding: 1px 5px;
		border-radius: 4px;
		background: rgba(11, 58, 83, 0.15);
		margin-left: 6px;
	}
	.help {
		font-size: 0.9rem;
		opacity: 0.85;
		text-align: center;
	}
	.help a {
		color: #fff;
		pointer-events: auto;
	}
	button {
		pointer-events: auto;
		border: 0;
		border-radius: 8px;
		padding: 6px 10px;
		background: rgba(255, 255, 255, 0.9);
		color: #0b3a53;
		cursor: pointer;
		font: inherit;
	}
	@keyframes pop {
		from {
			transform: translateX(-50%) scale(0.6);
			opacity: 0;
		}
		to {
			transform: translateX(-50%) scale(1);
			opacity: 1;
		}
	}
	@keyframes glow {
		from {
			box-shadow: 0 0 12px var(--rarity);
		}
		to {
			box-shadow: 0 0 36px var(--rarity);
		}
	}
</style>
