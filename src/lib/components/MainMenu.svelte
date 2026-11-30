<script lang="ts">
	/** Menu de lancement, affiché par-dessus la scène 3D. */
	let {
		screen = $bindable(),
		onplay,
		onquit
	}: { screen: 'menu' | 'credits' | 'bye'; onplay: () => void; onquit: () => void } = $props();
</script>

<div class="overlay">
	{#if screen === 'menu'}
		<div class="panel">
			<h1>
				<span class="line1">PECHE</span>
				<span class="line2">SIMULATOR</span>
			</h1>
			<p class="tagline">🐧 🎣 🎲</p>
			<nav>
				<button class="primary" onclick={onplay}>Jouer</button>
				<button onclick={() => (screen = 'credits')}>Crédits</button>
				<button onclick={onquit}>Quitter</button>
			</nav>
		</div>
	{:else if screen === 'credits'}
		<div class="panel">
			<h2>Crédits</h2>
			<p class="credits">Ata c'est le meilleur</p>
			<nav>
				<button onclick={() => (screen = 'menu')}>Retour</button>
			</nav>
		</div>
	{:else}
		<div class="panel">
			<h2>À bientôt !</h2>
			<p class="small">Ta partie est sauvegardée. Tu peux fermer l'onglet.</p>
			<nav>
				<button onclick={() => (screen = 'menu')}>Revenir au menu</button>
			</nav>
		</div>
	{/if}
</div>

<style>
	.overlay {
		position: fixed;
		inset: 0;
		display: grid;
		place-items: center;
		padding: 16px;
		background: radial-gradient(ellipse at center, rgba(10, 40, 60, 0.25), rgba(10, 30, 45, 0.7));
		z-index: 20;
	}
	.panel {
		text-align: center;
		color: #fffaf0;
		animation: rise 0.6s cubic-bezier(0.2, 1.4, 0.5, 1);
	}
	h1 {
		margin: 0;
		line-height: 0.9;
		font-weight: 900;
		letter-spacing: 0.04em;
		text-shadow:
			0 4px 0 #2b2b38,
			0 8px 24px rgba(0, 0, 0, 0.45);
	}
	.line1 {
		display: block;
		font-size: clamp(3rem, 12vw, 6.5rem);
		color: #f5c518;
		-webkit-text-stroke: 3px #2b2b38;
	}
	.line2 {
		display: block;
		font-size: clamp(1.8rem, 7vw, 3.6rem);
		color: #fffaf0;
		-webkit-text-stroke: 2px #2b2b38;
	}
	.tagline {
		font-size: 1.8rem;
		margin: 12px 0 20px;
		animation: bob 2.4s ease-in-out infinite;
	}
	h2 {
		font-size: 2.4rem;
		margin: 0 0 12px;
		text-shadow: 0 3px 0 #2b2b38;
	}
	.credits {
		font-size: clamp(1.6rem, 6vw, 2.6rem);
		font-weight: 900;
		color: #f5c518;
		text-shadow: 0 3px 0 #2b2b38;
		margin: 16px 0 28px;
		animation: bob 1.8s ease-in-out infinite;
	}
	.small {
		margin-bottom: 20px;
		opacity: 0.9;
	}
	nav {
		display: flex;
		flex-direction: column;
		gap: 12px;
		align-items: center;
	}
	button {
		min-width: 220px;
		font: inherit;
		font-size: 1.25rem;
		font-weight: 800;
		padding: 12px 24px;
		border: 0;
		border-radius: 999px;
		background: #fffaf0;
		color: #2b2b38;
		box-shadow: 0 5px 0 #2b2b38;
		cursor: pointer;
		transition: transform 0.1s;
	}
	button:hover {
		transform: translateY(-2px);
	}
	button:active {
		transform: translateY(3px);
		box-shadow: 0 2px 0 #2b2b38;
	}
	button.primary {
		background: #f5c518;
		font-size: 1.5rem;
	}
	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(20px) scale(0.95);
		}
	}
	@keyframes bob {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-6px);
		}
	}
</style>
