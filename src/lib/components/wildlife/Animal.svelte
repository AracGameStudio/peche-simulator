<script lang="ts">
	import { T } from '@threlte/core';
	import type { Animal, AnimalPose } from '$lib/game/wildlife';
	import { mat } from './materials';
	import Splash from './Splash.svelte';
	import CuteEye from '../CuteEye.svelte';

	/**
	 * Un animal en low poly, tourné vers +x, posé en y = 0. La pose (position,
	 * cap, inclinaison, allure) vient de wildlife.animalPose ; `t` anime les pattes,
	 * les ailes et les queues.
	 */
	let { animal, pose, t }: { animal: Animal; pose: AnimalPose; t: number } = $props();

	/** Les petites bêtes sont un peu grossies pour se voir depuis la caméra. */
	const SCALE: Record<Animal['kind'], number> = { crab: 1.6, lizard: 1.5, squirrel: 1.6, kingfisher: 1.9, whale: 1, dolphin: 1.4, polarbear: 1.2 };
	const scale = $derived(animal.size * SCALE[animal.kind]);
	const g = $derived(pose.gait);
	const legs = $derived((i: number, speed: number, amount: number) => Math.sin(t * speed + i * 1.7) * amount * g);
	const wing = $derived(g > 0.5 ? Math.sin(t * 30) * 0.9 : g > 0 ? 0.6 : 0.1);
	/** Où se voit l'éclaboussure : au point de plongeon pour le martin-pêcheur, sous le dauphin sinon. */
	const splashAt = $derived(animal.kind === 'kingfisher' ? animal.path[1] : { x: pose.x, z: pose.z });
	/** Les animaux regardent vers +x : un œil du côté `side` (±z) tourné vers l'avant et un peu sur le côté. */
	const eyeTurn = (side: number, outward: number): [number, number, number] => [0, Math.PI / 2 - side * outward, 0];
	/** Chaque animal cligne à son rythme. */
	const blink = $derived(animal.phase % 7);
	const splashSize = $derived(animal.kind === 'whale' ? 5 : animal.kind === 'dolphin' ? 1.6 : 0.8);
</script>

{#if pose.splash < 0.8 && (animal.kind === 'kingfisher' || animal.kind === 'dolphin' || animal.kind === 'whale')}
	<Splash x={splashAt.x} z={splashAt.z} age={pose.splash / 0.8} size={splashSize} />
{/if}

{#if pose.visible}
	<T.Group position={[pose.x, pose.y, pose.z]} rotation.y={pose.heading}>
		<T.Group rotation.z={pose.pitch} {scale}>
			{#if animal.kind === 'crab'}
				<T.Mesh position.y={0.1} scale={[1.1, 0.45, 1.4]} material={mat('#d9472b')} castShadow>
					<T.SphereGeometry args={[0.16, 7, 5]} />
				</T.Mesh>
				{#each [-1, 1] as side (side)}
					<T.Mesh position={[0.12, 0.17, side * 0.06]} material={mat('#c23d24')}>
						<T.CylinderGeometry args={[0.012, 0.012, 0.09, 4]} />
					</T.Mesh>
					<T.Mesh position={[0.12, 0.22, side * 0.06]} material={mat('#1b1b1b')}>
						<T.SphereGeometry args={[0.025, 5, 4]} />
					</T.Mesh>
					<T.Mesh position={[0.2, 0.1, side * 0.15]} rotation.y={side * (0.3 + legs(side, 6, 0.3))} scale={[1.3, 0.7, 0.9]} material={mat('#e0583a')}>
						<T.SphereGeometry args={[0.07, 6, 4]} />
					</T.Mesh>
					{#each [-0.08, 0, 0.08] as x, i (i)}
						<T.Mesh position={[x, 0.06, side * 0.2]} rotation.x={side * (0.6 + legs(i + side, 20, 0.45))} material={mat('#c23d24')}>
							<T.BoxGeometry args={[0.025, 0.025, 0.18]} />
						</T.Mesh>
					{/each}
				{/each}
			{:else if animal.kind === 'lizard'}
				<T.Group rotation.y={Math.sin(t * 18) * 0.25 * g}>
					<T.Mesh position={[0, 0.06, 0]} material={mat('#c8332a')} castShadow>
						<T.BoxGeometry args={[0.32, 0.07, 0.1]} />
					</T.Mesh>
					<T.Mesh position={[0, 0.1, 0]} material={mat('#f08a2b')}>
						<T.BoxGeometry args={[0.26, 0.02, 0.04]} />
					</T.Mesh>
					<T.Mesh position={[0.22, 0.065, 0]} rotation.z={-Math.PI / 2} material={mat('#b02a22')}>
						<T.ConeGeometry args={[0.055, 0.15, 5]} />
					</T.Mesh>
					{#each [-1, 1] as side (side)}
						<CuteEye position={[0.19, 0.1, side * 0.04]} rotation={[0, Math.PI / 2 - side * 0.9, 0]} size={0.034} offset={blink} simple />
					{/each}
					<T.Group position={[-0.16, 0.055, 0]} rotation.y={Math.sin(t * 18 + 1) * 0.5 * g + 0.15}>
						<T.Mesh position={[-0.17, 0, 0]} rotation.z={Math.PI / 2} material={mat('#c8332a')}>
							<T.ConeGeometry args={[0.04, 0.34, 4]} />
						</T.Mesh>
					</T.Group>
					{#each [[0.1, 1], [0.1, -1], [-0.1, 1], [-0.1, -1]] as [x, side], i (i)}
						<T.Mesh position={[x, 0.03, side * 0.08]} rotation.y={legs(i, 22, 0.6)} material={mat('#a82a22')}>
							<T.BoxGeometry args={[0.03, 0.03, 0.1]} />
						</T.Mesh>
					{/each}
				</T.Group>
			{:else if animal.kind === 'squirrel'}
				<T.Mesh position={[0, 0.12, 0]} scale={[1.3, 1, 0.9]} material={mat('#b5622f')} castShadow>
					<T.SphereGeometry args={[0.1, 7, 5]} />
				</T.Mesh>
				<T.Mesh position={[0.13, 0.2, 0]} material={mat('#b5622f')}>
					<T.SphereGeometry args={[0.07, 7, 5]} />
				</T.Mesh>
				<T.Mesh position={[0.135, 0.19, 0]} scale={[1, 0.8, 0.9]} material={mat('#f2d7b0')}>
					<T.SphereGeometry args={[0.055, 6, 4]} />
				</T.Mesh>
				{#each [-1, 1] as side (side)}
					<T.Mesh position={[0.12, 0.28, side * 0.035]} material={mat('#9a4f24')}>
						<T.ConeGeometry args={[0.022, 0.06, 4]} />
					</T.Mesh>
				{/each}
				<T.Mesh position={[0.19, 0.21, 0]} material={mat('#1b1b1b')}>
					<T.SphereGeometry args={[0.012, 4, 3]} />
				</T.Mesh>
				<T.Group position={[-0.1, 0.12, 0]} rotation.z={0.5 + Math.sin(t * 8) * 0.15}>
					<T.Mesh position={[-0.02, 0.13, 0]} scale={[0.75, 1.7, 0.7]} material={mat('#c97a40')} castShadow>
						<T.SphereGeometry args={[0.09, 7, 5]} />
					</T.Mesh>
				</T.Group>
			{:else if animal.kind === 'kingfisher'}
				<T.Mesh position={[0, 0.07, 0]} scale={[1.4, 1, 1]} material={mat('#1f7fd0')} castShadow>
					<T.SphereGeometry args={[0.07, 7, 5]} />
				</T.Mesh>
				<T.Mesh position={[0.01, 0.045, 0]} scale={[1.2, 0.8, 0.9]} material={mat('#f08a2b')}>
					<T.SphereGeometry args={[0.06, 7, 5]} />
				</T.Mesh>
				<T.Mesh position={[0.08, 0.12, 0]} material={mat('#1a6cb8')}>
					<T.SphereGeometry args={[0.05, 7, 5]} />
				</T.Mesh>
				{#each [-1, 1] as side (side)}
					<CuteEye position={[0.105, 0.14, side * 0.03]} rotation={eyeTurn(side, 0.75)} size={0.026} offset={blink} simple />
				{/each}
				<T.Mesh position={[0.15, 0.115, 0]} rotation.z={-Math.PI / 2} material={mat('#222222')}>
					<T.ConeGeometry args={[0.013, 0.1, 4]} />
				</T.Mesh>
				<T.Mesh position={[-0.11, 0.07, 0]} rotation.z={Math.PI / 2 + 0.3} material={mat('#175f9e')}>
					<T.ConeGeometry args={[0.03, 0.08, 4]} />
				</T.Mesh>
				{#each [-1, 1] as side (side)}
					<T.Group position={[0, 0.1, side * 0.05]} rotation.x={side * wing}>
						<T.Mesh position={[0, 0, side * 0.06]} material={mat('#2a8fe0')}>
							<T.BoxGeometry args={[0.1, 0.012, 0.13]} />
						</T.Mesh>
					</T.Group>
				{/each}
			{:else if animal.kind === 'whale'}
				<T.Mesh scale={[5, 1.1, 1.4]} material={mat('#3d5a73')}>
					<T.SphereGeometry args={[1, 10, 6]} />
				</T.Mesh>
				<T.Mesh position={[0.5, -0.3, 0]} scale={[4.4, 0.8, 1.25]} material={mat('#b8c4cc')}>
					<T.SphereGeometry args={[1, 10, 6]} />
				</T.Mesh>
				<T.Mesh position={[-1.6, 1.0, 0]} rotation.z={0.5} material={mat('#34506a')}>
					<T.ConeGeometry args={[0.3, 0.6, 5]} />
				</T.Mesh>
				{#each [-1, 1] as side (side)}
					<T.Mesh position={[2.2, -0.5, side * 1.4]} rotation={[side * 0.5, side * 0.4, 0]} material={mat('#34506a')}>
						<T.BoxGeometry args={[1.4, 0.12, 0.5]} />
					</T.Mesh>
				{/each}
				<!-- La queue se lève quand la baleine sonde. -->
				<T.Group position={[-4.6, 0.1, 0]} rotation.z={pose.tail * 1.3}>
					<T.Mesh position={[-0.6, 0, 0]} scale={[1.2, 0.45, 0.5]} material={mat('#3d5a73')}>
						<T.SphereGeometry args={[0.6, 7, 5]} />
					</T.Mesh>
					<T.Mesh position={[-1.4, 0, 0]} material={mat('#34506a')}>
						<T.BoxGeometry args={[0.9, 0.12, 3]} />
					</T.Mesh>
				</T.Group>
				{#if pose.spout > 0}
					{#each [0, 1, 2, 3, 4, 5] as k (k)}
						<T.Mesh position={[2.6 + Math.sin(k * 2.3) * 0.2, 1.1 + k * 0.55 * pose.spout, Math.cos(k * 1.7) * 0.25]} scale={(0.25 + k * 0.06) * pose.spout}>
							<T.SphereGeometry args={[1, 6, 4]} />
							<T.MeshBasicMaterial color="#f4fbff" transparent opacity={0.85 - k * 0.1} depthWrite={false} />
						</T.Mesh>
					{/each}
				{/if}
			{:else if animal.kind === 'dolphin'}
				<T.Mesh scale={[1.1, 0.28, 0.32]} material={mat('#6f8fa8')} castShadow>
					<T.SphereGeometry args={[1, 9, 6]} />
				</T.Mesh>
				<T.Mesh position={[0.1, -0.07, 0]} scale={[0.95, 0.2, 0.27]} material={mat('#e3eaef')}>
					<T.SphereGeometry args={[1, 9, 6]} />
				</T.Mesh>
				<T.Mesh position={[1.22, -0.03, 0]} rotation.z={-Math.PI / 2} material={mat('#6f8fa8')}>
					<T.ConeGeometry args={[0.08, 0.32, 5]} />
				</T.Mesh>
				{#each [-1, 1] as side (side)}
					<CuteEye position={[0.86, 0.07, side * 0.2]} rotation={[0, Math.PI / 2 - side * 1.05, 0]} size={0.085} offset={blink} />
				{/each}
				<T.Mesh position={[-0.1, 0.32, 0]} rotation.z={0.35} material={mat('#5a7790')}>
					<T.ConeGeometry args={[0.1, 0.34, 4]} />
				</T.Mesh>
				<T.Mesh position={[-1.12, 0, 0]} material={mat('#5a7790')}>
					<T.BoxGeometry args={[0.25, 0.05, 0.62]} />
				</T.Mesh>
				{#each [-1, 1] as side (side)}
					<T.Mesh position={[0.45, -0.15, side * 0.28]} rotation.x={side * 0.6} material={mat('#5a7790')}>
						<T.BoxGeometry args={[0.3, 0.04, 0.2]} />
					</T.Mesh>
				{/each}
			{:else if animal.kind === 'polarbear'}
				<T.Mesh position={[0, 0.75, 0]} scale={[1.5, 1, 1]} material={mat('#f1eee4')} castShadow>
					<T.SphereGeometry args={[0.5, 9, 6]} />
				</T.Mesh>
				<T.Group position={[0.85, 0.92, 0]} rotation.y={g ? 0 : Math.sin(t * 0.7) * 0.5}>
					<T.Mesh material={mat('#f1eee4')} castShadow>
						<T.SphereGeometry args={[0.3, 8, 6]} />
					</T.Mesh>
					<T.Mesh position={[0.25, -0.03, 0]} scale={[1.3, 0.8, 0.9]} material={mat('#ebe6d8')}>
						<T.SphereGeometry args={[0.15, 7, 5]} />
					</T.Mesh>
					<T.Mesh position={[0.43, 0.0, 0]} material={mat('#1b1b1b')}>
						<T.SphereGeometry args={[0.05, 5, 4]} />
					</T.Mesh>
					{#each [-1, 1] as side (side)}
						<T.Mesh position={[0.02, 0.24, side * 0.17]} material={mat('#e4dfd0')}>
							<T.SphereGeometry args={[0.07, 5, 4]} />
						</T.Mesh>
						<T.Mesh position={[0.2, 0.1, side * 0.13]} material={mat('#1b1b1b')}>
							<T.SphereGeometry args={[0.03, 4, 3]} />
						</T.Mesh>
					{/each}
				</T.Group>
				{#each [[0.45, 1], [0.45, -1], [-0.45, 1], [-0.45, -1]] as [x, side], i (i)}
					<T.Group position={[x, 0.55, side * 0.27]} rotation.z={legs(i % 2 === (x > 0 ? 0 : 1) ? 0 : 3, 5, 0.4)}>
						<T.Mesh position.y={-0.27} material={mat('#e9e4d6')} castShadow>
							<T.CylinderGeometry args={[0.13, 0.15, 0.55, 6]} />
						</T.Mesh>
					</T.Group>
				{/each}
			{/if}
		</T.Group>
	</T.Group>
{/if}
