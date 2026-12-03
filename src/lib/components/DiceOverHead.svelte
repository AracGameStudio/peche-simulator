<script lang="ts">
	import { HTML } from '@threlte/extras';
	import type { Fishing } from '$lib/game/fishing.svelte';
	import type { Game } from '$lib/game/game.svelte';
	import { RARITY_INFO } from '$lib/game/data';
	import { DICE_LINGER } from '$lib/game/fishing';
	import { dieLook, dieName } from '$lib/game/gear';

	let { game, fishing, deckY }: { game: Game; fishing: Fishing; deckY: number } = $props();

	const ROLL_TICK_MS = 70;

	// Valeurs affichées sur les dés encore en train de rouler : changent à chaque tick.
	let tick = $state(0);
	$effect(() => {
		if (!fishing.busy) return;
		const id = setInterval(() => tick++, ROLL_TICK_MS);
		return () => clearInterval(id);
	});

	const current = $derived(fishing.current);
	// Les dés laissent la place au poisson brandi peu après la prise.
	const visible = $derived(
		fishing.timeline.phase !== 'idle' && current !== null && fishing.sinceReveal < DICE_LINGER
	);
	const allStopped = $derived(current !== null && fishing.timeline.stoppedDice >= current.roll.values.length);

	function shown(index: number): number {
		if (!current) return 0;
		if (index < fishing.timeline.stoppedDice) return current.roll.values[index];
		void tick; // force la mise à jour à chaque tick
		return 1 + Math.floor(Math.random() * current.roll.faces[index]);
	}
</script>

{#if visible && current}
	<HTML position={[game.data.player.x, deckY + 2.1, game.data.player.z]} center pointerEvents="none" zIndexRange={[10, 0]}>
		<div class="over-head">
			<div class="dice">
				{#each current.roll.faces as faces, i (i)}
					{@const stopped = i < fishing.timeline.stoppedDice}
					<div class="die" class:coin={faces === 2} class:rolling={!stopped} class:stopped style:--delay={`${i * -0.07}s`} style:--die={dieLook(faces).color}>
						<span>{shown(i)}</span>
						<small>{dieName(faces)}</small>
					</div>
				{/each}
				{#if current.rodBonus && allStopped}
					<div class="bonus">+{current.rodBonus}</div>
				{/if}
			</div>
			{#if allStopped}
				<div class="score" style:--rarity={RARITY_INFO[current.rarity].color}>
					Score {current.score}
				</div>
			{/if}
		</div>
	</HTML>
{/if}

<style>
	.over-head {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
		user-select: none;
	}
	.dice {
		display: flex;
		gap: 6px;
		align-items: center;
	}
	.die {
		width: 34px;
		height: 34px;
		border-radius: 7px;
		background: var(--die, #fff);
		color: #1f2a33;
		display: grid;
		place-items: center;
		line-height: 1;
		font-weight: 800;
		font-size: 1.1rem;
		box-shadow: inset 0 -3px 0 rgba(0, 0, 0, 0.18), 0 4px 8px rgba(0, 0, 0, 0.35);
	}
	/* La pièce est ronde, avec un liseré plus foncé. */
	.die.coin {
		border-radius: 50%;
		box-shadow: inset 0 0 0 3px #b07a22;
	}
	.die small {
		font-size: 0.5rem;
		font-weight: 500;
		opacity: 0.6;
	}
	.die.rolling {
		animation: roll 0.35s linear infinite;
		animation-delay: var(--delay);
	}
	.die.stopped {
		animation: land 0.25s ease-out;
	}
	.bonus {
		color: #fff;
		font-weight: 800;
		text-shadow: 0 1px 3px rgba(0, 0, 0, 0.7);
	}
	.score {
		padding: 3px 10px;
		border-radius: 999px;
		background: var(--rarity);
		color: #fff;
		font-weight: 800;
		text-shadow: 0 1px 2px rgba(0, 0, 0, 0.5);
		animation: land 0.3s ease-out;
		white-space: nowrap;
	}
	@keyframes roll {
		0% {
			transform: translateY(0) rotate(0deg);
		}
		25% {
			transform: translateY(-8px) rotate(90deg);
		}
		50% {
			transform: translateY(0) rotate(180deg);
		}
		75% {
			transform: translateY(-5px) rotate(270deg);
		}
		100% {
			transform: translateY(0) rotate(360deg);
		}
	}
	@keyframes land {
		0% {
			transform: scale(1.4);
		}
		100% {
			transform: scale(1);
		}
	}
</style>
