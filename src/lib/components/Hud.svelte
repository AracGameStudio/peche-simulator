<script lang="ts">
	import { untrack } from 'svelte';
	import type { Game } from '$lib/game/game.svelte';
	import type { Fishing } from '$lib/game/fishing.svelte';
	import { BOATS, RARITY_INFO, RUNIC, ZONES, boatWithArticle, type ZoneId } from '$lib/game/data';
	import { canEnter, inventoryCapacity, inventoryCount, zonesUnlockedBy } from '$lib/game/progression';
	import { PORTS } from '$lib/game/map';
	import { MAPS } from '$lib/game/world';
	import FishViewer from './fish/FishViewer.svelte';
	import CompassHud from './CompassHud.svelte';
	import { captionFor } from '$lib/game/captions';
	import { RECORD_LABELS, SEX_LABEL, SEX_SYMBOL, formatLength, formatWeight } from '$lib/game/measures';
	import { JUMP_TIME } from '$lib/game/fishing';
	import { isMusicOff, isMuted, setMusicOff, setMuted } from '$lib/game/audio';

	let {
		game,
		fishing,
		onfish,
		onport,
		onunmoor,
		onshore,
		onenter,
		onmenu,
		onbook,
		oninventory
	}: {
		game: Game;
		fishing: Fishing;
		onfish: () => void;
		onport: () => void;
		onunmoor: () => void;
		/** Descendre à terre / remonter à bord (ville des castors). */
		onshore: () => void;
		/** Entrer dans la maison devant laquelle on se tient. */
		onenter: () => void;
		onmenu: () => void;
		onbook: () => void;
		oninventory: () => void;
	} = $props();

	// Confettis du record : positions et couleurs fixes, l'animation fait le reste.
	const CONFETTI = Array.from({ length: 28 }, (_, i) => ({
		x: (i * 37) % 100,
		delay: (i % 7) * 0.06,
		color: ['#f5c518', '#e74c3c', '#3a8fd6', '#5cb85c', '#a35cd6', '#ff8fb1'][i % 6],
		rotate: (i * 47) % 360
	}));

	const formatTime = (timestamp: number) =>
		new Date(timestamp).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
	const money = (n: number) => Math.floor(n).toLocaleString('fr-FR');

	const fishCount = $derived(inventoryCount(game.data));
	const capacity = $derived(inventoryCapacity(game.data));
	const full = $derived(fishCount >= capacity);

	// Lancer refusé faute de place : un message s'affiche quelques secondes.
	let fullNotice = $state(false);
	$effect(() => {
		if (!fishing.blockedAt) return;
		fullNotice = true;
		const id = setTimeout(() => (fullNotice = false), 2500);
		return () => clearTimeout(id);
	});

	// Confettis runiques : violets et dorés, plus nombreux et qui tombent plus longtemps.
	const RUNIC_CONFETTI = Array.from({ length: 48 }, (_, i) => ({
		x: (i * 29 + 7) % 100,
		delay: (i % 12) * 0.09,
		color: ['#a259ff', '#f5c518', '#d9b8ff', '#ffe9a8', '#7a3df0'][i % 5],
		rotate: (i * 61) % 360
	}));
	// La bulle arrive quand le poisson retombe dans les nageoires du pingouin.
	const showResult = $derived(
		fishing.timeline.phase === 'result' && fishing.current !== null && fishing.sinceReveal >= JUMP_TIME
	);
	let muted = $state(isMuted());
	function toggleSound() {
		muted = !muted;
		setMuted(muted);
	}
	let musicOff = $state(isMusicOff());
	function toggleMusic() {
		musicOff = !musicOff;
		setMusicOff(musicOff);
	}

	/** Message quand on bute contre une zone fermée. */
	const blockedText = $derived.by(() => {
		const zone = game.blocked?.zone;
		if (!zone) return null;
		const info = ZONES[zone];
		if (info.comingSoon) return `🚧 ${info.label} : bientôt disponible`;
		return `🔒 ${info.label} : il te faut ${boatWithArticle(info.requiredBoat)}`;
	});

	// Nouveau bateau : on annonce les zones qu'il ouvre, avec un raccourci vers leur port.
	let newBoat = $state<{ boat: string; zones: ZoneId[] } | null>(null);
	let lastBoat = untrack(() => game.data.boat);
	$effect(() => {
		const boat = game.data.boat;
		if (boat > lastBoat) {
			newBoat = { boat: BOATS[boat].label, zones: zonesUnlockedBy(boat).filter((z) => canEnter(game.data, z)) };
		}
		lastBoat = boat;
	});

	/** Le raccourci « Y aller » est un service du port : seulement amarré. */
	function goToPort(zone: ZoneId) {
		if (fishing.busy || !game.port) return;
		fishing.dismiss();
		game.travel(zone);
		newBoat = null;
	}

	/** Pendant l'amarrage ou le largage, un petit message dit ce qui se passe. */
	const mooringText = $derived(
		{ free: null, approach: '⚓ Approche du ponton…', tying: '🪢 On attache les amarres…', moored: null, untying: '⛵ On largue les amarres…' }[game.mooring.phase]
	);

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
		<button class="bag" class:full onclick={oninventory} title="Inventaire (I)">🎒 {fishCount} / {capacity} <kbd>I</kbd></button>
		{#if !game.interior}<CompassHud {game} />{/if}
	</div>
	{#if fullNotice}
		{#key fishing.blockedAt}
			<div class="blocked" role="status">
				🎒 Inventaire plein : vends des poissons pour pêcher
				<button onclick={oninventory}>Ouvrir l'inventaire</button>
			</div>
		{/key}
	{:else if blockedText}
		<div class="blocked" role="status">{blockedText}</div>
	{/if}

	{#if newBoat && !game.interior}
		<div class="new-boat">
			<strong>Nouveau bateau : {newBoat.boat} !</strong>
			{#if game.port}
				{#each newBoat.zones as zone (zone)}
					<button onclick={() => goToPort(zone)}>⚓ Y aller : {PORTS[zone].label}</button>
				{/each}
			{:else}
				<span class="hint">Amarre-toi à un ponton pour y aller.</span>
			{/if}
			<button class="later" onclick={() => (newBoat = null)}>Plus tard</button>
		</div>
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
		<button onclick={onbook} title="Carnet des poissons (C)">📖</button>
		<button onclick={toggleMusic} title={musicOff ? 'Remettre la musique' : 'Couper la musique'} class:off={musicOff}>🎵</button>
		<button onclick={toggleSound} title={muted ? 'Activer le son' : 'Couper le son'}>{muted ? '🔇' : '🔊'}</button>
		<button onclick={onmenu} title="Menu (Échap)">☰</button>
		<button onclick={() => game.save()}>Sauvegarder</button>
		<button onclick={reset}>Nouvelle partie</button>
	</div>

	{#if showResult && fishing.current}
		{#if fishing.current.runic}
			<!-- Poisson runique : bannière et pluie de confettis violets et dorés. -->
			<div class="runic-party" class:with-record={fishing.records.length > 0}>
				<div class="confetti" aria-hidden="true">
					{#each RUNIC_CONFETTI as p, i (i)}
						<i class="runic-bit" style:left="{p.x}%" style:background={p.color} style:animation-delay="{p.delay}s" style:--r="{p.rotate}deg"></i>
					{/each}
				</div>
				<div class="runic-banner">✨ Poisson runique ! ✨</div>
				<div class="runic-value">Valeur ×{RUNIC.valueMultiplier}</div>
			</div>
		{/if}
		{#if fishing.records.length}
			<!-- Record personnel : tampon « RECORD ! » et pluie de confettis. -->
			<div class="record">
				<div class="confetti" aria-hidden="true">
					{#each CONFETTI as p, i (i)}
						<i style:left="{p.x}%" style:background={p.color} style:animation-delay="{p.delay}s" style:--r="{p.rotate}deg"></i>
					{/each}
				</div>
				<div class="stamp">RECORD !</div>
				<div class="record-kinds">
					{#each fishing.records as kind (kind)}<span>{RECORD_LABELS[kind]}</span>{/each}
				</div>
			</div>
		{/if}
	{/if}

	<!--
		Bulle de prise : visible quand le pingouin brandit son poisson. Elle reste en place
		ensuite (cachée) pour garder un seul canvas 3D pendant toute la partie.
	-->
	{#if fishing.current}
		{@const c = fishing.current}
		{@const info = RARITY_INFO[c.rarity]}
		<div class="catch rarity-{c.rarity}" class:runic={c.runic} class:shown={showResult} style:--rarity={info.color} aria-hidden={!showResult}>
			<div class="sprite">
				<FishViewer species={showResult ? c.species : null} lengthCm={c.measure.length} runic={c.runic} />
			</div>
			<div class="text">
				<div class="tags">
					<span class="rarity">{info.label}</span>
					{#if c.runic}<span class="runic-tag">✨ Runique</span>{/if}
					{#if fishing.isNew}<span class="new">Nouveau !</span>{/if}
					{#if c.fromSchool}<span class="school-tag">🧭 Du banc</span>{/if}
				</div>
				<div class="name">{c.fishName} !</div>
				<div class="measure">
					<span class="sex sex-{c.measure.sex}" title={SEX_LABEL[c.measure.sex]}>{SEX_SYMBOL[c.measure.sex]} {SEX_LABEL[c.measure.sex]}</span>
					· {formatLength(c.measure.length)} · {formatWeight(c.measure.weight)}
				</div>
				<div class="caption">{captionFor(c.rarity, c.score + c.fishName.length)}</div>
				<div class="details">
					Score {c.score}{#if ZONES[c.zone].difficulty} (−{ZONES[c.zone].difficulty} {ZONES[c.zone].label}){/if}
					· 🪙 {money(c.value)}{#if c.runic}&nbsp;(×{RUNIC.valueMultiplier}){/if}
				</div>
			</div>
		</div>
	{/if}

	<div class="bottom">
		{#if game.interior}
			<!-- Dans une maison : son panneau (InteriorPanel) prend la place des boutons. -->
		{:else if game.walker}
			<!-- À pied dans la ville des castors -->
			{#if game.house}
				<div class="house-card" role="status">
					<strong>{game.house.label}</strong>
					<span>{game.house.note}</span>
				</div>
			{/if}
			<div class="actions">
				{#if game.house}
					<button class="port-button shore" onclick={onenter}>🚪 Entrer <kbd>E</kbd></button>
				{/if}
				{#if game.atBoat}
					<button class="port-button" onclick={onshore}>⛵ Remonter à bord <kbd>T</kbd></button>
				{/if}
			</div>
			<div class="mooring" role="status">À pied · {game.atBoat ? 'Ponton de la ville de départ' : 'Ville des castors'}</div>
			<div class="help">ZQSD / WASD / flèches pour marcher · E devant une porte pour entrer · reviens au bout du ponton pour remonter à bord</div>
		{:else if !fishing.busy}
			<div class="actions">
				<button class="fish-button" class:full onclick={onfish} title={full ? 'Inventaire plein' : undefined}>🎣 Pêcher <kbd>E</kbd></button>
				{#if game.port}
					<button class="port-button" onclick={onport}>⚓ {game.port.label} <kbd>P</kbd></button>
					<button class="port-button leave" onclick={onunmoor}>⛵ Larguer <kbd>L</kbd></button>
					{#if game.canDisembark}
						<button class="port-button shore" onclick={onshore}>🚶 Descendre à terre <kbd>T</kbd></button>
					{/if}
				{:else if game.dockNear}
					<button class="port-button" onclick={onport}>⚓ S'amarrer · {PORTS[game.dockNear].label} <kbd>P</kbd></button>
				{/if}
			</div>
		{/if}
		{#if game.walker}
			<!-- (statut affiché plus haut) -->
		{:else if mooringText}
			<div class="mooring" role="status">{mooringText}</div>
		{:else if game.moored}
			<div class="mooring" role="status">Amarré · {PORTS[game.mooring.dock!].label}</div>
		{/if}
		<div class="help" class:hidden={!!game.walker}>
			{ZONES[game.data.zone].label} · {MAPS[game.data.zone].boatName} · ZQSD / WASD / flèches pour naviguer · <a href="/labo">Labo (boutique)</a>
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
	.school-tag {
		padding: 2px 8px;
		border-radius: 999px;
		background: #2f8f8a;
		color: #fff;
		font-weight: 800;
		font-size: 0.75rem;
	}
	.bag {
		pointer-events: auto;
		font-weight: 700;
	}
	.bag.full {
		background: #e0603e;
		color: #fff;
		animation: pulse 1.2s ease-in-out infinite;
	}
	@keyframes pulse {
		50% {
			transform: scale(1.06);
		}
	}
	.help.hidden {
		display: none;
	}
	.port-button.shore {
		background: #8f6236;
	}
	.house-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
		padding: 8px 16px;
		margin-bottom: 8px;
		border-radius: 16px;
		background: #fffaf0;
		color: #5a3b22;
		border: 3px solid #8f6236;
		box-shadow: 0 3px 0 rgba(0, 0, 0, 0.2);
	}
	.house-card span {
		font-size: 0.85rem;
		color: #7a705e;
	}
	.fish-button.full {
		filter: grayscale(0.7);
		opacity: 0.8;
	}
	.blocked button {
		pointer-events: auto;
		margin-left: 8px;
		font-size: 0.85rem;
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
	.blocked {
		position: absolute;
		top: 64px;
		left: 50%;
		transform: translateX(-50%);
		padding: 8px 16px;
		border-radius: 999px;
		background: rgba(43, 43, 56, 0.85);
		font-weight: 700;
		white-space: nowrap;
		animation: bump 0.25s ease-out;
	}
	.new-boat {
		position: absolute;
		top: 64px;
		left: 16px;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 6px;
		padding: 12px 14px;
		border-radius: 16px;
		background: rgba(11, 58, 83, 0.85);
		pointer-events: auto;
	}
	.new-boat .later {
		background: transparent;
		color: #fff;
		opacity: 0.8;
		padding: 2px 4px;
	}
	@keyframes bump {
		from {
			transform: translateX(-50%) scale(0.9);
			opacity: 0;
		}
	}
	.actions {
		display: flex;
		gap: 10px;
		flex-wrap: wrap;
		justify-content: center;
	}
	.mooring {
		padding: 4px 12px;
		border-radius: 999px;
		background: rgba(255, 250, 240, 0.85);
		color: #2f4f6a;
		font-weight: 700;
		font-size: 0.85rem;
	}
	.port-button.leave {
		background: #2f6f9a;
		color: #fff;
		box-shadow: 0 4px 0 #1f4d6c;
	}
	.hint {
		font-size: 0.85rem;
		opacity: 0.85;
	}
	.port-button {
		font-size: 1.1rem;
		font-weight: 800;
		padding: 12px 22px;
		background: #2f6f9a;
		color: #fff;
		box-shadow: 0 4px 0 #1f4f70;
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
		bottom: 120px;
		left: 50%;
		transform: translateX(-50%);
		display: flex;
		align-items: center;
		gap: 14px;
		max-width: min(520px, calc(100vw - 32px));
		padding: 14px 22px 14px 14px;
		border-radius: 28px;
		background: #fffaf0;
		color: #3a3226;
		text-shadow: none;
		border: 4px solid var(--rarity);
		box-shadow: 0 6px 0 rgba(0, 0, 0, 0.15);
		visibility: hidden;
	}
	.catch.shown {
		visibility: visible;
		animation: pop 0.4s cubic-bezier(0.2, 1.6, 0.5, 1);
	}
	/* Petite queue de bulle qui pointe vers le pingouin, au-dessus. */
	.catch::after {
		content: '';
		position: absolute;
		top: -14px;
		left: 50%;
		width: 22px;
		height: 22px;
		background: #fffaf0;
		border-left: 4px solid var(--rarity);
		border-top: 4px solid var(--rarity);
		transform: translateX(-50%) rotate(45deg);
	}
	.sprite {
		flex: none;
		width: 140px;
		height: 90px;
	}
	.tags {
		display: flex;
		gap: 6px;
		align-items: center;
	}
	.rarity {
		padding: 2px 10px;
		border-radius: 999px;
		background: var(--rarity);
		color: #fff;
		font-weight: 800;
		font-size: 0.75rem;
		text-transform: uppercase;
		letter-spacing: 0.06em;
	}
	.new {
		padding: 2px 8px;
		border-radius: 999px;
		background: #f0c040;
		color: #3a3226;
		font-weight: 800;
		font-size: 0.72rem;
	}
	.name {
		font-size: 1.55rem;
		font-weight: 900;
		margin: 4px 0 2px;
	}
	.measure {
		font-size: 0.95rem;
		font-weight: 700;
		margin-bottom: 2px;
	}
	.sex-male {
		color: #3a8fd6;
	}
	.sex-femelle {
		color: #e0609a;
	}
	.record {
		position: absolute;
		top: 12%;
		left: 0;
		right: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
	}
	.stamp {
		font-size: clamp(2.6rem, 9vw, 4.5rem);
		font-weight: 900;
		color: #f5c518;
		-webkit-text-stroke: 3px #2b2b38;
		text-shadow: 0 5px 0 #2b2b38;
		transform: rotate(-6deg);
		animation: stamp 0.55s cubic-bezier(0.2, 1.8, 0.4, 1) both, pulse 1s ease-in-out 0.6s infinite alternate;
	}
	.record-kinds {
		display: flex;
		gap: 6px;
		flex-wrap: wrap;
		justify-content: center;
		animation: rise-in 0.4s 0.3s both;
	}
	@keyframes rise-in {
		from {
			opacity: 0;
			transform: translateY(10px);
		}
	}
	.record-kinds span {
		padding: 4px 12px;
		border-radius: 999px;
		background: #fffaf0;
		color: #3a3226;
		border: 3px solid #f5c518;
		font-weight: 800;
		text-shadow: none;
	}
	.confetti {
		position: fixed;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
	}
	.confetti i {
		position: absolute;
		top: -20px;
		width: 10px;
		height: 16px;
		border-radius: 3px;
		animation: fall 2.4s ease-in both;
	}
	@keyframes stamp {
		from {
			opacity: 0;
			transform: rotate(-6deg) scale(3);
		}
		to {
			opacity: 1;
			transform: rotate(-6deg) scale(1);
		}
	}
	@keyframes pulse {
		to {
			transform: rotate(-4deg) scale(1.08);
		}
	}
	@keyframes fall {
		to {
			transform: translateY(110vh) rotate(var(--r)) rotateX(720deg);
		}
	}
	.caption {
		font-size: 0.95rem;
		font-style: italic;
		opacity: 0.85;
	}
	.details {
		margin-top: 4px;
		font-size: 0.85rem;
		opacity: 0.7;
	}
	/* Les grosses prises se voient de loin. */
	.rarity-epique,
	.rarity-legendaire {
		box-shadow: 0 0 24px var(--rarity);
	}
	.catch.shown.rarity-legendaire {
		animation:
			pop 0.35s cubic-bezier(0.2, 1.6, 0.5, 1),
			glow 1.2s ease-in-out infinite alternate;
	}
	/* Poisson runique */
	.runic-party {
		position: absolute;
		top: 9%;
		left: 0;
		right: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
		pointer-events: none;
	}
	/* Avec un record en même temps, le tampon RECORD passe sous la bannière, en plus petit, pour laisser voir le poisson. */
	.runic-party.with-record + .record {
		top: 25%;
	}
	.runic-party.with-record + .record .stamp {
		font-size: clamp(1.8rem, 5vw, 2.6rem);
	}
	.runic-banner {
		font-size: clamp(2rem, 7vw, 3.6rem);
		font-weight: 900;
		color: #f3e6ff;
		-webkit-text-stroke: 3px #3b1670;
		text-shadow:
			0 5px 0 #3b1670,
			0 0 22px #a259ff,
			0 0 44px #a259ff;
		animation:
			runic-in 0.6s cubic-bezier(0.2, 1.8, 0.4, 1) both,
			runic-glow 0.62s ease-in-out 0.6s infinite alternate;
	}
	.runic-value {
		padding: 4px 14px;
		border-radius: 999px;
		background: #3b1670;
		color: #ffe9a8;
		font-weight: 900;
		text-shadow: none;
		border: 3px solid #f5c518;
		animation: rise-in 0.4s 0.35s both;
	}
	.confetti i.runic-bit {
		width: 9px;
		height: 9px;
		border-radius: 2px;
		transform: rotate(45deg);
		box-shadow: 0 0 8px currentColor;
		animation: fall 3.6s ease-in both;
	}
	@keyframes runic-in {
		from {
			opacity: 0;
			transform: scale(0.2) rotate(-8deg);
		}
	}
	@keyframes runic-glow {
		from {
			transform: scale(1);
			filter: brightness(1);
		}
		to {
			transform: scale(1.07);
			filter: brightness(1.35);
		}
	}
	.runic-tag {
		padding: 2px 8px;
		border-radius: 999px;
		background: linear-gradient(90deg, #7a3df0, #c58cff);
		color: #fff;
		font-weight: 800;
		font-size: 0.72rem;
	}
	.catch.runic {
		border-color: #a259ff;
		background: linear-gradient(135deg, #fffaf0 60%, #f1e4ff);
	}
	.catch.runic::after {
		border-color: #a259ff;
	}
	.catch.shown.runic {
		animation:
			pop 0.35s cubic-bezier(0.2, 1.6, 0.5, 1),
			runic-bubble 0.9s ease-in-out infinite alternate;
	}
	@keyframes runic-bubble {
		from {
			box-shadow: 0 0 14px #a259ff;
		}
		to {
			box-shadow: 0 0 38px #c58cff, 0 0 8px #f5c518;
		}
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
	button.off {
		opacity: 0.45;
		text-decoration: line-through;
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
			box-shadow: 0 0 36px var(--rarity), 0 6px 0 rgba(0, 0, 0, 0.15);
		}
	}
</style>
