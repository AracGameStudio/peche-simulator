<script lang="ts">
	import { T, useTask } from '@threlte/core';
	import { Color, ShaderMaterial, Vector2, type MeshBasicMaterial } from 'three';
	import type { ZoneId } from '$lib/game/data';
	import type { Ship } from '$lib/game/navigation';
	import { MAPS, WATER_SIZE } from '$lib/game/world';
	import { TRAIL_POINTS, WakeTrail } from './wakeTrail';

	/**
	 * Eau animée par un shader : houle (déformation des sommets), courant qui
	 * défile sur la rivière et le fleuve, écume sur les crêtes en mer et autour
	 * de la coque, sillage derrière le bateau. Le maillage suit le bateau ; le
	 * style passe en douceur d'une zone à l'autre.
	 */
	/** `center` : où centrer l'eau animée (le bateau, ou le pingouin à pied). */
	let { zone, ship, center = ship }: { zone: ZoneId; ship: Ship; center?: { x: number; z: number } } = $props();

	/**
	 * Réglages du sillage. L'écume suit la trace réelle de la poupe (wakeTrail.ts) :
	 * elle reste là où le bateau est passé, même en virage, et son motif est ancré
	 * dans le monde (il ne glisse pas et ne saute pas d'une image à l'autre).
	 */
	const WAKE = {
		/** Longueur maximale de la traînée derrière la poupe, en unités (avant : 14). */
		length: 7,
		/** Durée de vie de l'écume : à l'arrêt, le sillage s'efface en douceur pendant ce temps (secondes). */
		lifetime: 2.2,
		/** L'écume des crêtes s'efface sous le sillage (0 = pas du tout, 1 = complètement), pour qu'il reste lisible. */
		clearCrests: 1,
		/** Distance entre deux points de la trace (unités). */
		spacing: 0.5,
		/** Élargissement de la traînée en s'éloignant de la poupe (par unité de distance). */
		spread: 0.12,
		/** Taille des taches d'écume le long et en travers de la traînée : plus petit = traits plus épais (avant : 1,2 et 4). */
		along: 0.6,
		across: 2.0,
		/** Seuil des taches : plus haut = moins d'écume (0,48 couvre environ moitié moins que l'ancien sillage). */
		coverage: 0.48,
		/** Demi-largeur de la traînée à la poupe, en fraction de la demi-largeur de la coque. */
		width: 0.7,
		/** Opacité de l'écume. */
		intensity: 0.85
	};
	const glsl = (n: number) => n.toFixed(3);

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
			uTrail: { value: new Float32Array(TRAIL_POINTS * 4) },
			uTrailCount: { value: 0 },
			uOdometer: { value: 0 }
		},
		vertexShader: /* glsl */ `
			uniform float uTime;
			uniform float uAmp;
			uniform float uFreq;
			uniform vec2 uFlow;
			uniform vec2 uShip;
			uniform vec2 uHull;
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
				// Les vagues se calment près du bateau pour qu'il ne passe pas sous l'eau
				// (zone à la taille de la coque : la poupe d'un cargo est à 7,5 unités du centre).
				float calm = smoothstep(uHull.x * 0.8 + 1.0, uHull.x * 0.8 + 6.0, length(world.xz - uShip));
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
			uniform vec4 uTrail[${TRAIL_POINTS}];
			uniform int uTrailCount;
			uniform float uOdometer;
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

				// Repère du bateau : x vers la proue, y vers le flanc où l'on pêche.
				vec2 q = p - uShip;
				vec2 local = vec2(dot(q, uAxis), dot(q, vec2(-uAxis.y, uAxis.x)));

				// Écume autour de la coque : distance au rectangle du bateau, bord irrégulier qui bouge.
				vec2 d = abs(local) - uHull;
				float dist = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
				float edge = 0.35 + 0.25 * noise(p * 3.0 + uTime * 1.5);
				float hullFoam = 1.0 - smoothstep(edge * 0.6, edge, dist);

				// Sillage : écume le long de la trace de la poupe (points du plus récent au plus ancien,
				// en vec4 : x, z, compteur de distance, heure de pose). Les points dérivent avec le courant.
				float wake = 0.0;
				if (length(q) < uHull.x + ${glsl(WAKE.length + 6)}) {
					// On garde le segment le plus proche : un seul motif continu, sans anneaux aux jonctions.
					float best = 1e9;
					float bestOdometer = 0.0;
					float bestAge = 0.0;
					for (int i = 0; i < ${TRAIL_POINTS - 1}; i++) {
						if (i >= uTrailCount - 1) break;
						vec4 a = uTrail[i];
						vec4 b = uTrail[i + 1];
						vec2 pa = a.xy + uFlow * (uTime - a.w);
						vec2 pb = b.xy + uFlow * (uTime - b.w);
						vec2 ab = pb - pa;
						float raw = dot(p - pa, ab) / max(dot(ab, ab), 1e-4);
						// Pas de bout arrondi au-delà du point le plus ancien.
						if (i == uTrailCount - 2 && raw > 1.0) continue;
						float h = clamp(raw, 0.0, 1.0);
						float d = length(p - (pa + ab * h));
						if (d < best) {
							best = d;
							bestOdometer = mix(a.z, b.z, h);
							bestAge = uTime - mix(a.w, b.w, h);
						}
					}
					float behind = uOdometer - bestOdometer;
					float halfWidth = uHull.y * (${glsl(WAKE.width)} + behind * ${glsl(WAKE.spread)});
					float band = 1.0 - smoothstep(halfWidth * 0.5, halfWidth, best);
					float fade = (1.0 - smoothstep(${glsl(WAKE.length * 0.5)}, ${glsl(WAKE.length)}, behind))
						* (1.0 - smoothstep(${glsl(WAKE.lifetime * 0.4)}, ${glsl(WAKE.lifetime)}, bestAge));
					// Motif ancré dans le monde : il dépend de la distance parcourue, pas du temps.
					float blobs = smoothstep(${glsl(WAKE.coverage)}, ${glsl(WAKE.coverage + 0.14)}, noise(vec2(bestOdometer * ${glsl(WAKE.along)}, best * ${glsl(WAKE.across)})));
					wake = band * fade * blobs;
				}
				// Écume sur les crêtes des vagues (mer, océan), effacée sous le sillage et autour de la coque :
				// sinon ses taches blanches camouflent le sillage.
				float crest = smoothstep(0.7, 0.95, vHeight + (noise(drift * 1.5) - 0.5) * 0.45);
				crest *= 1.0 - clamp(max(wake, hullFoam) * ${glsl(WAKE.clearCrests)} * 2.0, 0.0, 1.0);
				color = mix(color, vec3(0.96, 0.98, 1.0), crest * uCrest);

				float foam = max(hullFoam * 0.85, wake * ${glsl(WAKE.intensity)});
				color = mix(color, vec3(0.97, 0.99, 1.0), foam);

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
		// Les points trop vieux sortent de la trace (le shader les avait déjà effacés en douceur).
		const before = trail.points.length;
		trail.trim(u.uTime.value);
		if (trail.points.length !== before) u.uTrailCount.value = trail.write(u.uTrail.value);
	});

	/**
	 * Position du bateau et trace de la poupe, mises à jour au même moment que le
	 * bateau lui-même (même passage de Svelte) : l'écume ne peut pas être en
	 * avance ou en retard d'une image sur la coque.
	 */
	const trail = new WakeTrail({ spacing: WAKE.spacing, maxLength: WAKE.length, lifetime: WAKE.lifetime, teleport: 5 });
	$effect(() => {
		const u = material.uniforms;
		const { x, z, heading } = ship;
		const cos = Math.cos(heading);
		const sin = Math.sin(heading);
		const half = MAPS[zone].hull.length / 2;
		u.uShip.value.set(x, z);
		u.uAxis.value.set(cos, -sin);
		trail.update(x - cos * half, z + sin * half, u.uTime.value);
		u.uTrailCount.value = trail.write(u.uTrail.value);
		u.uOdometer.value = trail.odometer;
	});

	// Maillage fin autour du bateau pour la houle, grand plan plat au loin. Le maillage
	// avance par crans d'une maille : les vagues restent fixes dans le monde.
	// Le plan du loin doit rester sous le creux le plus profond (la houle descend jusqu'à
	// -amplitude, soit -0,5 sur l'océan) : sinon il passe devant l'eau animée dans les creux
	// et cache le sillage par grandes taches sombres.
	const MAX_AMPLITUDE = Math.max(...Object.values(STYLES).map((style) => style.amplitude));
	const FAR_PLANE_Y = -(MAX_AMPLITUDE + 0.15);
	const NEAR_SIZE = 90;
	const CELL = NEAR_SIZE / 180;
	const snap = (v: number) => Math.round(v / CELL) * CELL;
</script>

<T.Mesh rotation.x={-Math.PI / 2} position={[snap(center.x), 0, snap(center.z)]}>
	<T.PlaneGeometry args={[NEAR_SIZE, NEAR_SIZE, 180, 180]} />
	<T is={material} />
</T.Mesh>
<T.Mesh rotation.x={-Math.PI / 2} position={[center.x, FAR_PLANE_Y, center.z]}>
	<T.PlaneGeometry args={[WATER_SIZE, WATER_SIZE]} />
	<T.MeshBasicMaterial bind:ref={farMaterial} />
</T.Mesh>
