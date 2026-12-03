<script module lang="ts">
	import { MeshBasicMaterial, MeshStandardMaterial } from 'three';

	/**
	 * Matières des yeux, partagées par tous les yeux du jeu (pingouin, mouettes,
	 * animaux). Lisses (pas de facettes) : des yeux ronds et brillants.
	 */
	const WHITE = new MeshStandardMaterial({ color: '#fbfbff', roughness: 0.25, emissive: '#ffffff', emissiveIntensity: 0.3 });
	const RING = new MeshStandardMaterial({ color: '#3a4f9e', roughness: 0.2 });
	const IRIS = new MeshStandardMaterial({ color: '#1a2150', roughness: 0.15 });
	const PUPIL = new MeshStandardMaterial({ color: '#07080f', roughness: 0.1 });
	const SHINE = new MeshBasicMaterial({ color: '#ffffff' });

	/** Clignement : 0 = ouvert, 1 = fermé. Toutes les ~4 s, en 0,16 s, décalé par œil. */
	export function blinkAt(t: number, offset: number): number {
		const period = 3.6 + (offset % 1.7);
		const s = (((t + offset) % period) + period) % period;
		return s < 0.16 ? Math.sin((s / 0.16) * Math.PI) : 0;
	}
</script>

<script lang="ts">
	import { T, useTask } from '@threlte/core';

	/**
	 * Un gros œil rond un peu « bêbête » : blanc de l'œil ovale, grand iris bleu
	 * nuit cerclé de bleu, pupille noire et un gros reflet blanc en haut. L'œil
	 * regarde vers son +z ; `rotation` l'oriente sur la tête. Il cligne de temps
	 * en temps (`offset` décale le rythme ; les deux yeux d'un même animal
	 * partagent le même `offset` pour cligner ensemble).
	 */
	let {
		position = [0, 0, 0],
		rotation = [0, 0, 0],
		size = 0.1,
		offset = 0,
		simple = false
	}: {
		position?: [number, number, number];
		rotation?: [number, number, number];
		size?: number;
		offset?: number;
		/** Œil simplifié (blanc, iris, reflet) pour les petites bêtes vues de loin : 3 objets au lieu de 6. */
		simple?: boolean;
	} = $props();

	let time = 0;
	let open = $state(1);
	useTask((delta) => {
		time += delta;
		const next = 1 - blinkAt(time, offset) * 0.92;
		if (Math.abs(next - open) > 0.02 || (next === 1 && open !== 1)) open = next;
	});
</script>

<T.Group {position} {rotation} scale={[size, size * 1.12 * open, size]}>
	<T.Mesh scale={[1, 1, 0.72]} material={WHITE}>
		<T.SphereGeometry args={[1, 14, 10]} />
	</T.Mesh>
	{#if simple}
		<T.Mesh position.z={0.45} scale={[0.74, 0.76, 0.36]} material={IRIS}>
			<T.SphereGeometry args={[1, 10, 8]} />
		</T.Mesh>
	{:else}
		<T.Mesh position.z={0.42} scale={[0.8, 0.82, 0.38]} material={RING}>
			<T.SphereGeometry args={[1, 14, 10]} />
		</T.Mesh>
		<T.Mesh position.z={0.5} scale={[0.64, 0.66, 0.32]} material={IRIS}>
			<T.SphereGeometry args={[1, 14, 10]} />
		</T.Mesh>
		<T.Mesh position.z={0.58} scale={[0.36, 0.38, 0.26]} material={PUPIL}>
			<T.SphereGeometry args={[1, 12, 8]} />
		</T.Mesh>
	{/if}
	<!-- Gros reflet en haut, petit reflet en bas : l'œil a l'air humide et vivant. -->
	<T.Mesh position={[-0.26, 0.3, 0.72]} scale={[0.22, 0.22, 0.12]} material={SHINE}>
		<T.SphereGeometry args={[1, 10, 6]} />
	</T.Mesh>
	{#if !simple}
		<T.Mesh position={[0.22, -0.26, 0.7]} scale={[0.09, 0.09, 0.06]} material={SHINE}>
			<T.SphereGeometry args={[1, 8, 5]} />
		</T.Mesh>
	{/if}
</T.Group>
