<script lang="ts">
	import { T, useTask } from '@threlte/core';
	import { Color, ShaderMaterial, Vector2, type MeshBasicMaterial } from 'three';
	import type { ZoneId } from '$lib/game/data';
	import type { Motion, Ship } from '$lib/game/navigation';
	import { MAPS, WATER_SIZE } from '$lib/game/world';

	/**
	 * Eau animée par un shader : houle (déformation des sommets), courant qui
	 * défile sur la rivière et le fleuve, écume sur les crêtes en mer et autour
	 * de la coque, sillage derrière le bateau. Le maillage suit le bateau ; le
	 * style passe en douceur d'une zone à l'autre.
	 */
	let { zone, ship, motion }: { zone: ZoneId; ship: Ship; motion: Motion } = $props();

	interface WaterStyle {
		/** Vitesse du courant (x, z). */
		flow: [number, number];
		amplitude: number;
		frequency: number;
		/** Traînées de courant visibles (0 à 1). */
		streaks: number;
		/** Écume sur les crêtes des vagues (0 à 1). */
		crestFoam: number;
	}

	const STYLES: Record<ZoneId, WaterStyle> = {
		riviere: { flow: [1.4, 0], amplitude: 0.03, frequency: 1.6, streaks: 1, crestFoam: 0 },
		lac: { flow: [0.12, 0.06], amplitude: 0.05, frequency: 1.1, streaks: 0.15, crestFoam: 0 },
		fleuve: { flow: [0.9, 0], amplitude: 0.06, frequency: 0.9, streaks: 0.5, crestFoam: 0.05 },
		mer: { flow: [0.25, 0.12], amplitude: 0.28, frequency: 0.45, streaks: 0.1, crestFoam: 0.45 },
		ocean: { flow: [0.35, 0.2], amplitude: 0.5, frequency: 0.32, streaks: 0.05, crestFoam: 0.6 },
		marecage: { flow: [0.05, 0.03], amplitude: 0.02, frequency: 1.4, streaks: 0.05, crestFoam: 0 },
		tropiques: { flow: [0.2, 0.1], amplitude: 0.18, frequency: 0.55, streaks: 0.05, crestFoam: 0.3 },
		pole: { flow: [0.15, 0.08], amplitude: 0.25, frequency: 0.4, streaks: 0.05, crestFoam: 0.35 }
	};

	const material = new ShaderMaterial({
		uniforms: {
			uTime: { value: 0 },
			uColor: { value: new Color() },
			uDeep: { value: new Color() },
			uFlow: { value: new Vector2() },
			uAmp: { value: 0 },
			uFreq: { value: 1 },
			uStreaks: { value: 0 },
			uCrest: { value: 0 },
			uHull: { value: new Vector2(1, 0.5) },
			uShip: { value: new Vector2() },
			uAxis: { value: new Vector2(1, 0) },
			uShipVel: { value: new Vector2() }
		},
		vertexShader: /* glsl */ `
			uniform float uTime;
			uniform float uAmp;
			uniform float uFreq;
			uniform vec2 uFlow;
			uniform vec2 uShip;
			varying vec3 vWorld;
			varying float vHeight;

			float wave(vec2 p) {
				float h = 0.0;
				h += sin(p.x * uFreq + uTime * 1.1) * 0.5;
				h += sin((p.x * 0.6 + p.y * 0.8) * uFreq * 1.3 - uTime * 1.4) * 0.35;
				h += sin((p.y * 1.1 - p.x * 0.4) * uFreq * 2.1 + uTime * 2.0) * 0.15;
				return h;
			}

			void main() {
				vec4 world = modelMatrix * vec4(position, 1.0);
				// Les vagues se calment près du bateau pour qu'il ne passe pas sous l'eau.
				float calm = smoothstep(1.5, 6.0, length(world.xz - uShip));
				float h = wave(world.xz) * uAmp * mix(0.35, 1.0, calm);
				world.y += h;
				vWorld = world.xyz;
				vHeight = uAmp > 0.0 ? h / uAmp : 0.0;
				gl_Position = projectionMatrix * viewMatrix * world;
			}
		`,
		fragmentShader: /* glsl */ `
			uniform float uTime;
			uniform vec3 uColor;
			uniform vec3 uDeep;
			uniform vec2 uFlow;
			uniform float uStreaks;
			uniform float uCrest;
			uniform vec2 uHull;
			uniform vec2 uShip;
			uniform vec2 uAxis;
			uniform vec2 uShipVel;
			varying vec3 vWorld;
			varying float vHeight;

			float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
			float noise(vec2 p) {
				vec2 i = floor(p);
				vec2 f = fract(p);
				vec2 u = f * f * (3.0 - 2.0 * f);
				return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
			}

			void main() {
				vec2 p = vWorld.xz;
				vec2 drift = p - uFlow * uTime;

				// Couleur : plus claire sur les crêtes, plus sombre dans les creux.
				vec3 color = mix(uDeep, uColor, 0.55 + 0.45 * vHeight);

				// Ombrage facétisé (style low-poly) à partir de la pente de la surface.
				vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
				float light = clamp(dot(n, normalize(vec3(0.4, 1.0, 0.3))), 0.0, 1.0);
				color *= 0.8 + 0.3 * light;

				// Traînées de courant qui défilent (rivière, fleuve).
				float streak = noise(vec2(drift.x * 0.35, drift.y * 2.2)) * noise(vec2(drift.x * 0.9 + 3.0, drift.y * 3.5));
				color = mix(color, vec3(1.0), smoothstep(0.42, 0.6, streak) * 0.35 * uStreaks);

				// Petits reflets qui scintillent.
				float glint = step(0.985, noise(drift * 2.5 + uTime * 0.3));
				color += glint * 0.25;

				// Écume sur les crêtes des vagues (mer, océan).
				float crest = smoothstep(0.7, 0.95, vHeight + (noise(drift * 1.5) - 0.5) * 0.45);
				color = mix(color, vec3(0.96, 0.98, 1.0), crest * uCrest);

				// Repère du bateau : x vers la proue, y vers le flanc où l'on pêche.
				vec2 q = p - uShip;
				vec2 local = vec2(dot(q, uAxis), dot(q, vec2(-uAxis.y, uAxis.x)));

				// Écume autour de la coque : distance au rectangle du bateau, bord irrégulier qui bouge.
				vec2 d = abs(local) - uHull;
				float dist = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
				float edge = 0.35 + 0.25 * noise(p * 3.0 + uTime * 1.5);
				float hullFoam = 1.0 - smoothstep(edge * 0.6, edge, dist);

				// Sillage : l'eau glisse le long du bateau (courant moins sa vitesse) et laisse une traînée.
				vec2 rel = uFlow - uShipVel;
				float speed = length(rel);
				vec2 dir = speed > 0.0 ? rel / speed : -uAxis;
				float along = dot(q, dir);
				float across = abs(dot(q, vec2(-dir.y, dir.x)));
				float wake = step(uHull.x, along) * (1.0 - smoothstep(uHull.y * 0.6, uHull.y * 1.4 + (along - uHull.x) * 0.15, across));
				wake *= smoothstep(uHull.x + 14.0, uHull.x, along) * smoothstep(0.35, 0.65, noise(vec2(along * 1.2 - uTime * speed * 1.2, across * 4.0)));
				float foam = max(hullFoam, wake * min(1.0, speed));
				color = mix(color, vec3(0.97, 0.99, 1.0), foam * 0.85);

				gl_FragColor = vec4(color, 1.0);
				#include <colorspace_fragment>
			}
		`
	});

	// Le style visé : celui de la zone. Les uniformes le rejoignent peu à peu.
	const target = $derived.by(() => {
		const water = new Color(MAPS[zone].water);
		return {
			style: STYLES[zone],
			color: water.clone().offsetHSL(0, 0, 0.05),
			deep: water.clone().offsetHSL(0, 0.05, -0.12),
			far: water.clone().offsetHSL(0, 0.03, -0.04)
		};
	});
	let farMaterial = $state<MeshBasicMaterial>();
	let first = true;

	$effect(() => {
		const { hull } = MAPS[zone];
		material.uniforms.uHull.value.set(hull.length / 2 + 0.1, hull.width / 2 + 0.05);
	});

	useTask((delta) => {
		const u = material.uniforms;
		u.uTime.value += delta;
		const { style, color, deep, far } = target;
		const k = first ? 1 : 1 - Math.exp(-delta * 1.5);
		if (farMaterial) first = false;
		const mix = (a: number, b: number) => a + (b - a) * k;
		u.uColor.value.lerp(color, k);
		u.uDeep.value.lerp(deep, k);
		farMaterial?.color.lerp(far, k);
		u.uFlow.value.set(mix(u.uFlow.value.x, style.flow[0]), mix(u.uFlow.value.y, style.flow[1]));
		u.uAmp.value = mix(u.uAmp.value, style.amplitude);
		u.uFreq.value = mix(u.uFreq.value, style.frequency);
		u.uStreaks.value = mix(u.uStreaks.value, style.streaks);
		u.uCrest.value = mix(u.uCrest.value, style.crestFoam);
		u.uShip.value.set(ship.x, ship.z);
		u.uAxis.value.set(Math.cos(ship.heading), -Math.sin(ship.heading));
		u.uShipVel.value.set(motion.vx, motion.vz);
	});

	// Maillage fin autour du bateau pour la houle, grand plan plat au loin. Le maillage
	// avance par crans d'une maille : les vagues restent fixes dans le monde.
	const NEAR_SIZE = 90;
	const CELL = NEAR_SIZE / 180;
	const snap = (v: number) => Math.round(v / CELL) * CELL;
</script>

<T.Mesh rotation.x={-Math.PI / 2} position={[snap(ship.x), 0, snap(ship.z)]}>
	<T.PlaneGeometry args={[NEAR_SIZE, NEAR_SIZE, 180, 180]} />
	<T is={material} />
</T.Mesh>
<T.Mesh rotation.x={-Math.PI / 2} position={[ship.x, -0.08, ship.z]}>
	<T.PlaneGeometry args={[WATER_SIZE, WATER_SIZE]} />
	<T.MeshBasicMaterial bind:ref={farMaterial} />
</T.Mesh>
