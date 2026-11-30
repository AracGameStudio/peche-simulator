<script lang="ts">
	import type { Game } from '$lib/game/game.svelte';

	let { game }: { game: Game } = $props();

	const formatTime = (timestamp: number) =>
		new Date(timestamp).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

	function reset() {
		if (confirm('Effacer la sauvegarde et recommencer ?')) game.reset();
	}
</script>

<div class="hud">
	<div class="money">🪙 {game.data.money}</div>
	<div class="save">
		{game.lastSavedAt ? `Sauvegardé à ${formatTime(game.lastSavedAt)}` : 'Pas encore sauvegardé'}
		<button onclick={() => game.save()}>Sauvegarder</button>
		<button onclick={reset}>Nouvelle partie</button>
	</div>
	<div class="help">Se déplacer : ZQSD / WASD / flèches · <a href="/labo">Labo de pêche</a></div>
</div>

<style>
	.hud {
		position: fixed;
		inset: 0;
		pointer-events: none;
		color: #fff;
		text-shadow: 0 1px 2px rgba(0, 0, 0, 0.6);
	}
	.money {
		position: absolute;
		top: 16px;
		left: 16px;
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
	.help {
		position: absolute;
		bottom: 16px;
		left: 50%;
		transform: translateX(-50%);
		font-size: 0.9rem;
		opacity: 0.85;
	}
	.help a {
		color: #fff;
		pointer-events: auto;
	}
	button {
		pointer-events: auto;
		border: 0;
		border-radius: 6px;
		padding: 6px 10px;
		background: rgba(255, 255, 255, 0.85);
		cursor: pointer;
	}
</style>
