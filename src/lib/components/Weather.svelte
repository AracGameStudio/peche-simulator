<script lang="ts">
	import { T, useTask } from '@threlte/core';
	import { onDestroy, untrack } from 'svelte';
	import { BufferAttribute, BufferGeometry, ShaderMaterial, Vector3 } from 'three';
	import { AMBIENCE, PARTICLES, WIND_DIRECTION, blendAmbience, type Ambience } from '$lib/game/ambience';
	import { zonesAt } from '$lib/game/map';
	import type { ZoneId } from '$lib/game/data';
	import type { Ship } from '$lib/game/navigation';
	import { DECOR_WIND } from './decorMeshes';

	/**
	 * Effets d'ambiance autour du bateau (réglages : ambience.ts) :
	 * - neige qui tombe en dérivant avec le vent ;
	 * - feuilles qui tombent en tourbillonnant ;
	 * - traînées de vent qui filent dans l'air ;
	 * - moutons d'écume qui naissent et s'effacent sur l'eau (seulement sur l'eau) ;
	 * - et le balancement des plantes (DECOR_WIND, dans le shader du décor).
	 * Neige, feuilles et vent sont calculés par la carte graphique (aucune
	 * boucle par particule) dans une boîte qui suit le bateau. Tout passe en
	 * douceur d'une zone à l'autre.
	 */
	let { zone, ship }: { zone: ZoneId; ship: Ship } = $props();

	/** Boîte des particules : centrée un peu au nord du bateau (c'est là que regarde la caméra). */
	const BOX = { width: 70, depth: 60, height: 22, ahead: 10 };

	let ambience: Ambience = untrack(() => ({ ...AMBIENCE[zone] }));
	let time = 0;

	const wind = new Vector3(WIND_DIRECTION.x, WIND_DIRECTION.z, 0);
	const center = { value: new Vector3() };
	const uTime = { value: 0 };

	/** Un nombre aléatoire fixe par particule, pour que le motif ne se répète pas. */
	function seeds(count: number, size = 4) {
		let s = 12345 + count;
		const rand = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
		return Float32Array.from({ length: count * size }, rand);
	}
	function cloud(count: number, size = 4) {
		const g = new BufferGeometry();
		g.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
		g.setAttribute('seed', new BufferAttribute(seeds(count, size), size));
		return g;
	}

	// Code commun : la particule reste dans une boîte qui suit le bateau (elle « boucle » d'un bord à l'autre).
	const WRAP = /* glsl */ `
		uniform float uTime;
		uniform vec3 uCenter;
		uniform vec3 uBox;
		uniform vec2 uWind;
		uniform float uAmount;
		attribute vec4 seed;
		varying float vAlpha;
		vec3 wrapped(vec3 p) {
			vec3 lo = uCenter - vec3(uBox.x * 0.5, 0.0, uBox.z * 0.5);
			return vec3(lo.x + mod(p.x - lo.x, uBox.x), mod(p.y, uBox.y), lo.z + mod(p.z - lo.z, uBox.z));
		}
	`;

	// --- Neige ---
	const snowGeometry = cloud(PARTICLES.snow);
	const snowMaterial = new ShaderMaterial({
		uniforms: { uTime, uCenter: center, uBox: { value: new Vector3(BOX.width, BOX.height, BOX.depth) }, uWind: { value: new Vector3() }, uAmount: { value: 0 } },
		vertexShader: /* glsl */ `
			${WRAP}
			void main() {
				float fall = uTime * (1.1 + seed.y * 0.9);
				vec3 p = vec3(seed.x * uBox.x, seed.y * uBox.y - fall, seed.z * uBox.z);
				p.xz += uWind * uTime * (1.5 + seed.w);
				p.x += sin(uTime * 0.8 + seed.w * 20.0) * 0.6;
				p = wrapped(p);
				vec4 mv = modelViewMatrix * vec4(p, 1.0);
				// Rien de collé à l'objectif : un flocon tout près ferait une grosse tache.
				vAlpha = step(seed.w, uAmount) * smoothstep(0.0, 2.0, p.y) * smoothstep(uBox.y, uBox.y - 3.0, p.y) * smoothstep(5.0, 9.0, -mv.z);
				gl_PointSize = min(9.0, (2.0 + seed.y * 3.0) * (60.0 / -mv.z));
				gl_Position = projectionMatrix * mv;
			}
		`,
		fragmentShader: /* glsl */ `
			varying float vAlpha;
			void main() {
				float d = length(gl_PointCoord - 0.5);
				float a = smoothstep(0.5, 0.15, d) * vAlpha;
				if (a < 0.01) discard;
				gl_FragColor = vec4(1.0, 1.0, 1.0, a * 0.95);
			}
		`,
		transparent: true,
		depthWrite: false
	});

	// --- Feuilles ---
	const leafGeometry = cloud(PARTICLES.leaves);
	const leafMaterial = new ShaderMaterial({
		uniforms: { uTime, uCenter: center, uBox: { value: new Vector3(BOX.width * 0.7, 14, BOX.depth * 0.7) }, uWind: { value: new Vector3() }, uAmount: { value: 0 } },
		vertexShader: /* glsl */ `
			${WRAP}
			varying float vAngle;
			varying vec3 vColor;
			void main() {
				float fall = uTime * (0.6 + seed.y * 0.5);
				vec3 p = vec3(seed.x * uBox.x, seed.y * uBox.y - fall, seed.z * uBox.z);
				p.xz += uWind * uTime * (0.8 + seed.w);
				// Tourbillon : la feuille décrit des boucles en tombant.
				p.x += sin(uTime * 1.3 + seed.w * 30.0) * 1.2;
				p.z += cos(uTime * 1.1 + seed.x * 30.0) * 0.8;
				p = wrapped(p);
				vAngle = uTime * (1.5 + seed.y * 2.0) + seed.w * 6.28;
				vec3 palette[4] = vec3[4](vec3(0.93, 0.55, 0.18), vec3(0.95, 0.78, 0.25), vec3(0.75, 0.3, 0.15), vec3(0.5, 0.72, 0.25));
				vColor = palette[int(seed.z * 3.99)];
				vec4 mv = modelViewMatrix * vec4(p, 1.0);
				vAlpha = step(seed.w, uAmount) * smoothstep(0.3, 1.5, p.y) * smoothstep(uBox.y, uBox.y - 2.0, p.y) * smoothstep(5.0, 9.0, -mv.z);
				gl_PointSize = min(26.0, (7.0 + seed.y * 4.0) * (60.0 / -mv.z));
				gl_Position = projectionMatrix * mv;
			}
		`,
		fragmentShader: /* glsl */ `
			varying float vAlpha;
			varying float vAngle;
			varying vec3 vColor;
			void main() {
				// Une feuille en amande qui tourne sur elle-même, avec sa nervure.
				vec2 c = gl_PointCoord - 0.5;
				float s = sin(vAngle), co = cos(vAngle);
				vec2 r = vec2(c.x * co - c.y * s, c.x * s + c.y * co);
				float flip = 0.45 + 0.55 * abs(sin(vAngle * 0.7));
				r.y /= flip;
				float leaf = smoothstep(0.02, -0.02, length(vec2(r.x * 1.0, r.y * 2.2)) - 0.42);
				if (leaf * vAlpha < 0.05) discard;
				float vein = smoothstep(0.03, 0.0, abs(r.y)) * 0.25;
				gl_FragColor = vec4(vColor * (1.0 - vein) * (0.75 + 0.25 * flip), vAlpha);
			}
		`,
		transparent: true,
		depthWrite: false
	});

	// --- Traînées de vent : chaque traînée est un trait (deux sommets) qui file et s'efface. ---
	const GUST_POINTS = 2;
	const gustGeometry = new BufferGeometry();
	{
		const count = PARTICLES.gusts;
		const seed = seeds(count);
		const doubled = new Float32Array(count * GUST_POINTS * 4);
		const end = new Float32Array(count * GUST_POINTS);
		for (let i = 0; i < count; i++) {
			for (let k = 0; k < GUST_POINTS; k++) {
				doubled.set(seed.subarray(i * 4, i * 4 + 4), (i * GUST_POINTS + k) * 4);
				end[i * GUST_POINTS + k] = k;
			}
		}
		gustGeometry.setAttribute('position', new BufferAttribute(new Float32Array(count * GUST_POINTS * 3), 3));
		gustGeometry.setAttribute('seed', new BufferAttribute(doubled, 4));
		gustGeometry.setAttribute('tip', new BufferAttribute(end, 1));
	}
	const gustMaterial = new ShaderMaterial({
		uniforms: { uTime, uCenter: center, uBox: { value: new Vector3(BOX.width, 6, BOX.depth) }, uWind: { value: new Vector3() }, uAmount: { value: 0 } },
		vertexShader: /* glsl */ `
			${WRAP}
			attribute float tip;
			void main() {
				float life = fract(uTime * (0.22 + seed.y * 0.12) + seed.w);
				vec2 dir = normalize(uWind + vec2(0.0001));
				// La tête du trait est ramenée dans la boîte ; la queue la suit (jamais coupée en deux).
				vec3 head = wrapped(vec3(seed.x * uBox.x + dir.x * life * 26.0, 0.0, seed.z * uBox.z + dir.y * life * 26.0));
				vec3 p = head;
				p.xz -= dir * tip * (2.5 + seed.y * 3.0);
				p.y = 1.6 + seed.y * 3.5 + sin(life * 6.28 + tip) * 0.25;
				vAlpha = step(seed.w, uAmount) * sin(life * 3.14159) * (0.4 + 0.6 * tip);
				gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
			}
		`,
		fragmentShader: /* glsl */ `
			varying float vAlpha;
			void main() {
				if (vAlpha < 0.01) discard;
				gl_FragColor = vec4(1.0, 1.0, 1.0, vAlpha * 0.55);
			}
		`,
		transparent: true,
		depthWrite: false
	});

	// --- Moutons d'écume : placés par le processeur, seulement sur l'eau, et renouvelés à chaque cycle. ---
	const CAP_LIFE = 4;
	const capCount = PARTICLES.whitecaps;
	const capGeometry = cloud(capCount, 4);
	const capPositions = capGeometry.getAttribute('position') as BufferAttribute;
	/** seed.x : naissance (secondes), seed.y : taille, seed.z : sens. */
	const capSeeds = capGeometry.getAttribute('seed') as BufferAttribute;
	const capMaterial = new ShaderMaterial({
		uniforms: { uTime, uAmount: { value: 0 } },
		vertexShader: /* glsl */ `
			uniform float uTime;
			uniform float uAmount;
			attribute vec4 seed;
			varying float vAlpha;
			varying float vStretch;
			void main() {
				float age = (uTime - seed.x) / ${CAP_LIFE.toFixed(1)};
				vAlpha = step(seed.w, uAmount) * smoothstep(0.0, 0.25, age) * smoothstep(1.0, 0.55, age);
				vStretch = 1.6 + seed.z;
				vec4 mv = modelViewMatrix * vec4(position, 1.0);
				gl_PointSize = (14.0 + seed.y * 18.0) * (0.6 + age * 0.6) * (60.0 / -mv.z);
				gl_Position = projectionMatrix * mv;
			}
		`,
		fragmentShader: /* glsl */ `
			varying float vAlpha;
			varying float vStretch;
			void main() {
				vec2 c = (gl_PointCoord - 0.5) * vec2(1.0, vStretch);
				float d = length(c);
				// Un croissant d'écume : plein devant, effiloché derrière.
				float a = smoothstep(0.5, 0.2, d) * smoothstep(-0.35, 0.1, c.y) * vAlpha;
				if (a < 0.02) discard;
				gl_FragColor = vec4(1.0, 1.0, 1.0, a * 0.8);
			}
		`,
		transparent: true,
		depthWrite: false
	});
	let capRand = 777;
	const rand = () => ((capRand = (capRand * 16807) % 2147483647) - 1) / 2147483646;
	/** Un mouton renaît ailleurs sur l'eau libre, autour du bateau mais pas contre la coque. */
	function respawnCap(i: number, now: number) {
		for (let tries = 0; tries < 6; tries++) {
			const x = ship.x + (rand() - 0.5) * BOX.width;
			const z = ship.z - BOX.ahead + (rand() - 0.5) * BOX.depth;
			const zones = zonesAt({ x, z });
			if (!zones.length || Math.hypot(x - ship.x, z - ship.z) < 5) continue;
			capPositions.setXYZ(i, x, 0.32, z);
			capSeeds.setX(i, now + rand() * 0.5);
			capPositions.needsUpdate = true;
			capSeeds.needsUpdate = true;
			return;
		}
		capSeeds.setX(i, now + 1); // rien trouvé (on est près des terres) : on réessaiera
		capSeeds.needsUpdate = true;
	}
	for (let i = 0; i < capCount; i++) capSeeds.setX(i, -CAP_LIFE * 2 + (i / capCount) * CAP_LIFE);

	useTask((delta) => {
		time += delta;
		uTime.value = time;
		// Au chargement on prend tout de suite l'ambiance de la zone ; ensuite on y glisse en douceur.
		ambience = blendAmbience(ambience, AMBIENCE[zone], time < 1.5 ? 1 : 1 - Math.exp(-delta * 0.8));
		center.value.set(ship.x, 0, ship.z - BOX.ahead);

		const w = ambience.wind;
		(snowMaterial.uniforms.uWind.value as Vector3).set(wind.x * w * 1.5, wind.y * w * 1.5, 0);
		(leafMaterial.uniforms.uWind.value as Vector3).set(wind.x * w, wind.y * w, 0);
		(gustMaterial.uniforms.uWind.value as Vector3).set(wind.x, wind.y, 0);
		snowMaterial.uniforms.uAmount.value = ambience.snow;
		leafMaterial.uniforms.uAmount.value = ambience.leaves;
		gustMaterial.uniforms.uAmount.value = ambience.gusts;
		capMaterial.uniforms.uAmount.value = ambience.whitecaps;

		// Balancement des plantes (shader du décor).
		DECOR_WIND.uTime.value = time;
		DECOR_WIND.uWind.value.set(wind.x, wind.y, 0.12 + w * 0.35);

		if (ambience.whitecaps > 0.01) {
			for (let i = 0; i < capCount; i++) if (time - capSeeds.getX(i) > CAP_LIFE) respawnCap(i, time);
		}
	});

	onDestroy(() => {
		for (const g of [snowGeometry, leafGeometry, gustGeometry, capGeometry]) g.dispose();
		for (const m of [snowMaterial, leafMaterial, gustMaterial, capMaterial]) m.dispose();
	});
</script>

<!-- Un effet coupé (intensité nulle) ne coûte presque rien : ses particules sont jetées dès le shader. -->
<T.Points geometry={snowGeometry} material={snowMaterial} frustumCulled={false} renderOrder={5} />
<T.Points geometry={leafGeometry} material={leafMaterial} frustumCulled={false} renderOrder={5} />
<T.LineSegments geometry={gustGeometry} material={gustMaterial} frustumCulled={false} renderOrder={5} />
<T.Points geometry={capGeometry} material={capMaterial} frustumCulled={false} renderOrder={1} />
