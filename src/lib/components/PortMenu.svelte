<script lang="ts">
	/** Menu d'un port : se téléporter vers le port d'une autre zone débloquée. */
	import { BOATS, ZONES, ZONE_IDS, type ZoneId } from '$lib/game/data';
	import { canEnter, teleport } from '$lib/game/progression';
	import { PORTS, type Port } from '$lib/game/map';
	import { MAPS } from '$lib/game/world';
	import type { Game } from '$lib/game/game.svelte';

	let { game, port, onclose, ontravel }: { game: Game; port: Port; onclose: () => void; ontravel: () => void } = $props();

	function go(zone: ZoneId) {
		if (!teleport(game.data, zone)) return;
		game.stop();
		game.save();
		ontravel();
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.code === 'Escape' || e.code === 'KeyP') {
			e.stopPropagation();
			e.preventDefault();
			onclose();
		}
	}
</script>

<svelte:window {onkeydown} />

<!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions -->
<div class="backdrop" onclick={(e) => e.target === e.currentTarget && onclose()}>
	<div class="panel" role="dialog" aria-label={port.label}>
		<header>
			<h2>⚓ {port.label}</h2>
			<button class="close" onclick={onclose}>Fermer <kbd>Échap</kbd></button>
		</header>
		<p class="muted">Partir vers un autre port. Le bateau devient celui de la zone d'arrivée.</p>
		<ul>
			{#each ZONE_IDS as zone (zone)}
				{@const info = ZONES[zone]}
				{@const here = zone === port.zone}
				{@const open = canEnter(game.data, zone)}
				<li>
					<button disabled={here || !open} class:here onclick={() => go(zone)}>
						<span class="name">{PORTS[zone].label}</span>
						<span class="detail">
							{#if here}Tu es ici
							{:else if open}{info.label} · {MAPS[zone].boatName}
							{:else if info.comingSoon}🚧 Bientôt disponible
							{:else}🔒 Il faut le {BOATS[info.requiredBoat].label}{/if}
						</span>
					</button>
				</li>
			{/each}
		</ul>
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
		width: min(460px, 100%);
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
		gap: 12px;
	}
	h2 {
		margin: 0;
		font-size: 1.3rem;
	}
	.muted {
		color: #8a8070;
		margin: 8px 0 12px;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 6px;
	}
	button {
		font: inherit;
		border: 0;
		cursor: pointer;
		color: inherit;
	}
	.close {
		background: #efe6d2;
		border-radius: 999px;
		padding: 6px 12px;
		white-space: nowrap;
	}
	li button {
		width: 100%;
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px;
		padding: 10px 14px;
		border-radius: 14px;
		background: #f0c040;
		color: #0b3a53;
		font-weight: 700;
		box-shadow: 0 3px 0 #b8902a;
		text-align: left;
	}
	li button:disabled {
		background: #efe6d2;
		color: #8a8070;
		box-shadow: none;
		cursor: default;
	}
	li button.here {
		background: #d9ecd2;
		color: #3a6a3a;
	}
	.detail {
		font-weight: 400;
		font-size: 0.85rem;
	}
	kbd {
		font-size: 0.7rem;
		padding: 1px 5px;
		border-radius: 4px;
		background: rgba(0, 0, 0, 0.08);
	}
	@keyframes open {
		from {
			transform: scale(0.9);
			opacity: 0;
		}
	}
</style>
