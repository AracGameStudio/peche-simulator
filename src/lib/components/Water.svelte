<script lang="ts">
	import { T, useTask } from '@threlte/core';
	import { Color, ShaderMaterial, Vector2 } from 'three';
	import type { ZoneId } from '$lib/game/data';
	import { MAPS, WATER_SIZE } from '$lib/game/world';

	/**
	 * Eau animée par un shader : houle (déformation des sommets), courant qui
	 * défile sur la rivière et le fleuve, écume sur les crêtes en mer et autour
	 * de la coque, sillage en aval du bateau.
	 */
	let { zone }: { zone: ZoneId } = $props();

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
		ocean: { flow: [0.35, 0.2], amplitude: 0.5, frequency: 0.32, streaks: 0.05, crestFoam: 0.6 }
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
			uHull: { value: new Vector2(1, 0.5) }
		},
		vertexShader: /* glsl */ `
			uniform float uTime;
			uniform float uAmp;
			uniform float uFreq;
			uniform vec2 uFlow;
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
				float calm = smoothstep(1.5, 6.0, length(world.xz));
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

				// Écume autour de la coque : distance au rectangle du bateau, bord irrégulier qui bouge.
				vec2 d = abs(p) - uHull;
				float dist = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
				float edge = 0.35 + 0.25 * noise(p * 3.0 + uTime * 1.5);
				float hullFoam = 1.0 - smoothstep(edge * 0.6, edge, dist);

				// Sillage : le courant passe le long du bateau et laisse une traînée en aval.
				float speed = length(uFlow);
				vec2 dir = speed > 0.0 ? uFlow / speed : vec2(1.0, 0.0);
				float along = dot(p, dir);
				float across = abs(dot(p, vec2(-dir.y, dir.x)));
				float wake = step(uHull.x, along) * (1.0 - smoothstep(uHull.y * 0.6, uHull.y * 1.4 + (along - uHull.x) * 0.15, across));
				wake *= smoothstep(uHull.x + 14.0, uHull.x, along) * smoothstep(0.35, 0.65, noise(vec2(along * 1.2 - uTime * speed * 1.2, across * 4.0)));
				float foam = max(hullFoam, wake * min(1.0, speed));
				color = mix(color, vec3(0.97, 0.99, 1.0), foam * 0.85);

				gl_FragColor = vec4(color, 1.0);
				#include <colorspace_fragment>
			}
		`
	});

	$effect(() => {
		const style = STYLES[zone];
		const map = MAPS[zone];
		const water = new Color(map.water);
		material.uniforms.uColor.value.copy(water).offsetHSL(0, 0, 0.05);
		material.uniforms.uDeep.value.copy(water).offsetHSL(0, 0.05, -0.12);
		material.uniforms.uFlow.value.set(...style.flow);
		material.uniforms.uAmp.value = style.amplitude;
		material.uniforms.uFreq.value = style.frequency;
		material.uniforms.uStreaks.value = style.streaks;
		material.uniforms.uCrest.value = style.crestFoam;
		material.uniforms.uHull.value.set(map.hull.length / 2 + 0.1, map.hull.width / 2 + 0.05);
	});

	useTask((delta) => {
		material.uniforms.uTime.value += delta;
	});

	// Maillage fin autour du bateau (toujours à l'origine) pour la houle, grand plan plat au loin.
	const NEAR_SIZE = 90;
	const farColor = $derived(new Color(MAPS[zone].water).offsetHSL(0, 0.03, -0.04));
</script>

<T.Mesh rotation.x={-Math.PI / 2}>
	<T.PlaneGeometry args={[NEAR_SIZE, NEAR_SIZE, 180, 180]} />
	<T is={material} />
</T.Mesh>
<T.Mesh rotation.x={-Math.PI / 2} position.y={-0.08}>
	<T.PlaneGeometry args={[WATER_SIZE, WATER_SIZE]} />
	<T.MeshBasicMaterial color={farColor} />
</T.Mesh>
