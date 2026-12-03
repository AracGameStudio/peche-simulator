<script lang="ts">
	/**
	 * Menu du port, ouvert seulement quand on est amarré au ponton. Un onglet par
	 * service (portServices.ts) ; pour l'instant : voyager vers un autre port.
	 * On peut aussi larguer les amarres d'ici.
	 */
	import { ZONES, ZONE_IDS, boatWithArticle, type ZoneId } from '$lib/game/data';
	import { canEnter } from '$lib/game/progression';
	import { PORTS, type Port } from '$lib/game/map';
	import { MAPS } from '$lib/game/world';
	import { PORT_SERVICES, type PortService } from '$lib/game/portServices';
	import type { Game } from '$lib/game/game.svelte';

	let { game, port, onclose, ontravel }: { game: Game; port: Port; onclose: () => void; ontravel: () => void } = $props();

	let service = $state<PortService['id']>(PORT_SERVICES[0].id);
	const current = $derived(PORT_SERVICES.find((s) => s.id === service)!);

	function go(zone: ZoneId) {
		if (game.travel(zone)) ontravel();
	}

	function leave() {
		game.unmoor();
		onclose();
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.code === 'Escape' || e.code === 'KeyP') {
			e.stopPropagation();
			e.preventDefault();
			onclose();
		} else if (e.code === 'KeyL') {
			e.preventDefault();
			leave();
		}
	}
</script>

<svelte:window {onkeydown} />

<div class="backdrop" role="presentation" onclick={(e) => e.target === e.currentTarget && onclose()}>
	<div class="panel" role="dialog" aria-label={port.label}>
		<header>
			<h2>⚓ {port.label}</h2>
			<button class="close" onclick={onclose}>Fermer <kbd>Échap</kbd></button>
		</header>

		{#if PORT_SERVICES.length > 1}
			<nav class="tabs">
				{#each PORT_SERVICES as s (s.id)}
					<button class:current={s.id === service} onclick={() => (service = s.id)}>{s.icon} {s.label}</button>
				{/each}
			</nav>
		{/if}

		<p class="muted">{current.icon} {current.description}</p>

		{#if service === 'voyage'}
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
								{:else}🔒 Il faut {boatWithArticle(info.requiredBoat)}{/if}
							</span>
						</button>
					</li>
				{/each}
			</ul>
		{/if}

		<footer>
			<button class="leave" onclick={leave}>⛵ Larguer les amarres <kbd>L</kbd></button>
		</footer>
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
	.tabs {
		display: flex;
		gap: 6px;
		flex-wrap: wrap;
		margin: 12px 0 0;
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
	.muted {
		color: #8a8070;
		margin: 10px 0 12px;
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
	footer {
		margin-top: 14px;
		display: flex;
		justify-content: flex-end;
	}
	.leave {
		background: #2f6f9a;
		color: #fff;
		font-weight: 700;
		border-radius: 999px;
		padding: 8px 16px;
		box-shadow: 0 3px 0 #1f4d6c;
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
