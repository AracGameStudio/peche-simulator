<script lang="ts">
	/**
	 * La boussole à l'écran : l'aiguille montre le banc de poissons le plus proche
	 * (le haut de l'écran est le nord), et une fiche dit ce que le niveau de la
	 * boussole permet de savoir du banc (rareté, espèce, poissons restants, chance).
	 */
	import { COMPASSES, RARITY_INFO, WORLD_SCALE } from '$lib/game/data';
	import { schoolInfo, secondsToNextEpoch } from '$lib/game/schools';
	import FishThumb from './fish/FishThumb.svelte';
	import type { Game } from '$lib/game/game.svelte';

	let { game }: { game: Game } = $props();

	/** « de » ou « d' » devant le nom (« Banc d'Omble de cristal »). */
	const of = (name: string) => (/^[aeiouyhâéèêîôœ]/i.test(name) ? `d'${name}` : `de ${name}`);

	/** Distance à laquelle la fiche du banc s'affiche avant d'y entrer. */
	const INFO_DISTANCE = 12;

	const level = $derived(game.data.compass);
	const nearest = $derived(game.nearest);
	const school = $derived(game.school ?? (nearest && nearest.distance < INFO_DISTANCE ? nearest.school : null));
	const info = $derived(school ? schoolInfo(school, level, game.data, game.schoolCatches[school.id] ?? 0) : null);
	/** Angle de l'aiguille en degrés, dans le sens des aiguilles d'une montre depuis le nord. */
	const needle = $derived(
		nearest ? (Math.atan2(nearest.school.x - game.data.ship.x, -(nearest.school.z - game.data.ship.z)) * 180) / Math.PI : 0
	);
	const meters = $derived(nearest ? Math.round(nearest.distance / WORLD_SCALE) : 0);
	const left = $derived(Math.ceil(secondsToNextEpoch(game.clock)));
	const clock = $derived(`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
</script>

{#if level > 0}
	<div class="compass" title={COMPASSES[level].label}>
		<div class="dial" class:inside={!!game.school}>
			<span class="n">N</span>
			{#if nearest && !game.school}
				<div class="needle" style:transform="rotate({needle}deg)"></div>
			{:else if game.school}
				<span class="fish">🐟</span>
			{/if}
		</div>
		<div class="text">
			{#if game.school}
				<strong>Dans le banc !</strong>
			{:else if nearest}
				<strong>Banc à {meters} m</strong>
			{:else}
				<strong>Aucun banc ici</strong>
			{/if}
			<small>{nearest || game.school ? 'Les bancs bougent' : 'Ils reviennent'} dans {clock}</small>
		</div>
	</div>

	{#if school && info}
		<div class="card" class:inside={game.school?.id === school.id}>
			{#if info.species}
				<FishThumb species={info.species} width={72} height={42} />
			{:else}
				<span class="unknown">?</span>
			{/if}
			<div class="lines">
				<strong>{info.species ? `Banc ${of(info.species.name)}` : 'Banc de poissons'}</strong>
				{#if info.rarity}
					<span class="tag" style:--rarity={RARITY_INFO[info.rarity].color}>{RARITY_INFO[info.rarity].label}</span>
				{:else}
					<small>Une boussole graduée dirait sa rareté.</small>
				{/if}
				{#if info.remaining !== null}<small>Encore {info.remaining} à attraper</small>{/if}
				{#if info.chance !== null}
					<small class="chance">🎯 {Math.round(info.chance * 100)} % de chances par lancer</small>
				{:else if level === 3}
					<small>Une boussole d'astronome dirait ta chance.</small>
				{/if}
			</div>
		</div>
	{/if}
{/if}

<style>
	.compass {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 6px 12px 6px 6px;
		border-radius: 999px;
		background: rgba(255, 250, 240, 0.92);
		color: #3a3226;
		box-shadow: 0 3px 0 rgba(0, 0, 0, 0.15);
		width: fit-content;
	}
	.dial {
		position: relative;
		width: 44px;
		height: 44px;
		border-radius: 50%;
		background: radial-gradient(circle, #fffdf6 55%, #e8d9b5);
		border: 3px solid #b5873a;
		flex: none;
	}
	.dial.inside {
		border-color: #5cb85c;
		animation: glow 1.2s ease-in-out infinite;
	}
	@keyframes glow {
		50% {
			box-shadow: 0 0 10px #5cb85c;
		}
	}
	.n {
		position: absolute;
		top: -1px;
		left: 50%;
		transform: translateX(-50%);
		font-size: 0.6rem;
		font-weight: 800;
		color: #b5462b;
	}
	.needle {
		position: absolute;
		inset: 6px;
		transition: transform 0.3s ease-out;
	}
	.needle::before,
	.needle::after {
		content: '';
		position: absolute;
		left: 50%;
		width: 0;
		height: 0;
		border-left: 4px solid transparent;
		border-right: 4px solid transparent;
		transform: translateX(-50%);
	}
	.needle::before {
		top: 0;
		border-bottom: 16px solid #d8423a;
	}
	.needle::after {
		bottom: 0;
		border-top: 16px solid #6b7c8c;
	}
	.fish {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		font-size: 1.2rem;
	}
	.text {
		display: flex;
		flex-direction: column;
		line-height: 1.15;
	}
	.text small,
	.lines small {
		color: #7a705e;
		font-size: 0.75rem;
	}
	.card {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-top: 6px;
		padding: 6px 12px 6px 6px;
		border-radius: 16px;
		background: rgba(255, 250, 240, 0.92);
		color: #3a3226;
		box-shadow: 0 3px 0 rgba(0, 0, 0, 0.15);
		width: fit-content;
		max-width: 290px;
	}
	.card.inside {
		box-shadow:
			0 0 0 3px #5cb85c,
			0 3px 0 rgba(0, 0, 0, 0.15);
	}
	.unknown {
		width: 42px;
		height: 42px;
		display: grid;
		place-items: center;
		border-radius: 12px;
		background: #e8dcc0;
		font-weight: 800;
		font-size: 1.3rem;
		color: #8a7a5a;
	}
	.lines {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 2px;
	}
	.tag {
		padding: 1px 8px;
		border-radius: 999px;
		background: var(--rarity);
		color: #fff;
		font-weight: 800;
		font-size: 0.72rem;
		text-shadow: 0 1px 1px rgba(0, 0, 0, 0.3);
	}
	.lines .chance {
		color: #2f7a2f;
		font-weight: 700;
	}
</style>
