<script lang="ts">
	/** Petit écran de chargement en passant une porte : fondu, une bûche qui roule, le nom du lieu. */
	let { label }: { label: string } = $props();
</script>

<div class="loading" role="status" aria-live="polite">
	<div class="log"></div>
	<p>{label}</p>
	<small>Chargement…</small>
</div>

<style>
	.loading {
		position: fixed;
		inset: 0;
		z-index: 60;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 10px;
		background: #2b1e15;
		color: #fffaf0;
		animation: fade 0.25s ease-out;
	}
	@keyframes fade {
		from {
			opacity: 0;
		}
	}
	.log {
		width: 54px;
		height: 54px;
		border-radius: 50%;
		background: radial-gradient(circle, #e0bf86 0 22%, #c49a62 23% 38%, #e0bf86 39% 52%, #a0703f 53% 100%);
		box-shadow: 0 0 0 5px #6e4426;
		animation: roll 0.8s linear infinite;
	}
	@keyframes roll {
		to {
			transform: rotate(360deg);
		}
	}
	p {
		margin: 6px 0 0;
		font-size: 1.3rem;
		font-weight: 800;
	}
	small {
		opacity: 0.7;
	}
</style>
