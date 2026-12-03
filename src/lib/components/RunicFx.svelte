<script lang="ts">
	import { T, useTask, useThrelte } from '@threlte/core';
	import { onDestroy } from 'svelte';
	import {
		AdditiveBlending,
		BufferAttribute,
		BufferGeometry,
		CanvasTexture,
		Color,
		PointsMaterial,
		SRGBColorSpace,
		SpriteMaterial,
		Vector3,
		type Group
	} from 'three';
	import { CATCH_ANIMATION, RUNIC } from '$lib/game/data';

	/**
	 * Fête du poisson runique, autour du poisson présenté : un halo violet qui
	 * pulse, des rayons qui tournent lentement derrière lui et des étincelles
	 * qui montent en spirale. Tout est dessiné par le code (textures peintes sur
	 * un canvas). Le composant n'existe que pendant une prise runique : ses
	 * textures, sa géométrie et ses matières sont libérées quand il disparaît.
	 * Réglages : RUNIC.halo dans data.ts.
	 */
	let {
		center,
		t,
		strength,
		length
	}: {
		/** Centre du poisson présenté. */
		center: { x: number; y: number; z: number };
		/** Secondes depuis l'arrivée du poisson. */
		t: number;
		/** 0 à 1 : apparition à la fin du saut, disparition à la sortie. */
		strength: number;
		/** Longueur du poisson présenté (unités de jeu) : le halo suit sa taille. */
		length: number;
	} = $props();

	const h = RUNIC.halo;
	const { minLength, maxLength } = CATCH_ANIMATION;
	const size = $derived(h.minSize + (h.size - h.minSize) * Math.min(1, Math.max(0, (length - minLength) / (maxLength - minLength))));

	function paint(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void): CanvasTexture {
		const canvas = document.createElement('canvas');
		canvas.width = canvas.height = size;
		draw(canvas.getContext('2d')!, size);
		const texture = new CanvasTexture(canvas);
		texture.colorSpace = SRGBColorSpace;
		return texture;
	}

	/** Halo : disque doux violet au cœur blanc-rosé. */
	const haloTexture = paint(128, (g, s) => {
		const r = s / 2;
		const grad = g.createRadialGradient(r, r, 0, r, r, r);
		grad.addColorStop(0, 'rgba(255,240,255,0.9)');
		grad.addColorStop(0.18, 'rgba(214,160,255,0.95)');
		grad.addColorStop(0.45, 'rgba(150,80,255,0.55)');
		grad.addColorStop(0.75, 'rgba(110,40,220,0.18)');
		grad.addColorStop(1, 'rgba(90,20,200,0)');
		g.fillStyle = grad;
		g.fillRect(0, 0, s, s);
	});

	/** Rayons : douze pointes alternées violettes et dorées, fondues vers l'extérieur. */
	const raysTexture = paint(256, (g, s) => {
		const r = s / 2;
		g.translate(r, r);
		for (let i = 0; i < 12; i++) {
			g.save();
			g.rotate((i / 12) * Math.PI * 2);
			const grad = g.createLinearGradient(0, 0, r, 0);
			const color = i % 2 ? '255,214,120' : '196,140,255';
			grad.addColorStop(0, `rgba(${color},0.9)`);
			grad.addColorStop(1, `rgba(${color},0)`);
			g.fillStyle = grad;
			g.beginPath();
			g.moveTo(0, 0);
			g.lineTo(r, -r * (i % 2 ? 0.07 : 0.11));
			g.lineTo(r, r * (i % 2 ? 0.07 : 0.11));
			g.closePath();
			g.fill();
			g.restore();
		}
	});

	/** Étincelle : petite étoile à quatre branches. */
	const starTexture = paint(64, (g, s) => {
		const r = s / 2;
		const grad = g.createRadialGradient(r, r, 0, r, r, r);
		grad.addColorStop(0, 'rgba(255,255,255,1)');
		grad.addColorStop(0.25, 'rgba(255,255,255,0.6)');
		grad.addColorStop(1, 'rgba(255,255,255,0)');
		g.fillStyle = grad;
		g.beginPath();
		g.moveTo(r, 0);
		g.quadraticCurveTo(r * 1.08, r * 0.92, s, r);
		g.quadraticCurveTo(r * 1.08, r * 1.08, r, s);
		g.quadraticCurveTo(r * 0.92, r * 1.08, 0, r);
		g.quadraticCurveTo(r * 0.92, r * 0.92, r, 0);
		g.fill();
	});

	const haloMaterial = new SpriteMaterial({ map: haloTexture, blending: AdditiveBlending, transparent: true, depthWrite: false });
	const raysMaterial = new SpriteMaterial({ map: raysTexture, blending: AdditiveBlending, transparent: true, depthWrite: false });

	// Étincelles : positions recalculées à chaque image (quelques dizaines de points, c'est léger).
	const count = h.sparkles;
	const sparks = Array.from({ length: count }, (_, i) => ({
		angle: (i / count) * Math.PI * 2 + (i % 3) * 0.7,
		radius: 0.45 + ((i * 37) % 11) / 11 * 0.75,
		speed: 0.35 + ((i * 53) % 7) / 7 * 0.35,
		phase: ((i * 29) % 17) / 17
	}));
	const positions = new Float32Array(count * 3);
	const colors = new Float32Array(count * 3);
	const palette = [new Color('#c58cff'), new Color('#ffd67a'), new Color('#ffffff'), new Color('#8f5bff')];
	sparks.forEach((_, i) => palette[i % palette.length].toArray(colors, i * 3));
	const sparkGeometry = new BufferGeometry();
	sparkGeometry.setAttribute('position', new BufferAttribute(positions, 3));
	sparkGeometry.setAttribute('color', new BufferAttribute(colors, 3));
	const sparkMaterial = new PointsMaterial({
		map: starTexture,
		size: 0.32,
		vertexColors: true,
		transparent: true,
		depthWrite: false,
		blending: AdditiveBlending
	});

	onDestroy(() => {
		haloTexture.dispose();
		raysTexture.dispose();
		starTexture.dispose();
		haloMaterial.dispose();
		raysMaterial.dispose();
		sparkGeometry.dispose();
		sparkMaterial.dispose();
	});

	// Le halo et les rayons sont reculés un peu derrière le poisson (vu de la caméra)
	// pour l'entourer sans le délaver.
	const { camera } = useThrelte();
	const back = new Vector3();
	const eye = new Vector3();
	/** Repère local (celui du bateau) : la caméra y est ramenée pour calculer le recul. */
	let root = $state<Group>();
	let behind = $state({ x: 0, y: 0, z: 0 });

	useTask(() => {
		// Le long du rayon caméra → poisson : le halo reste centré sur le poisson à l'écran.
		camera.current.getWorldPosition(eye);
		root?.worldToLocal(eye);
		back.set(center.x, center.y, center.z).sub(eye).normalize().multiplyScalar(0.9);
		behind = { x: center.x + back.x, y: center.y + back.y, z: center.z + back.z };

		for (let i = 0; i < count; i++) {
			const s = sparks[i];
			const k = (t * s.speed + s.phase) % 1; // 0 → 1 : de bas en haut
			const a = s.angle + t * 1.3 * (i % 2 ? 1 : -1);
			const r = s.radius * (1 - k * 0.35) * (size / h.size);
			positions[i * 3] = center.x + Math.cos(a) * r;
			positions[i * 3 + 1] = center.y - 0.7 + k * 1.9;
			positions[i * 3 + 2] = center.z + Math.sin(a) * r;
		}
		sparkGeometry.attributes.position.needsUpdate = true;
		sparkMaterial.opacity = strength;
		sparkMaterial.size = 0.22 + 0.12 * Math.abs(Math.sin(t * 5));
	});

	const wave = $derived(Math.sin(t * Math.PI * 2 * h.pulsePerSecond));
	const haloScale = $derived(size * (1 + h.pulse * wave) * (0.4 + 0.6 * strength));
	$effect(() => {
		haloMaterial.opacity = h.intensity * (0.85 + 0.15 * wave) * strength;
		raysMaterial.opacity = 0.7 * strength;
		raysMaterial.rotation = t * Math.PI * 2 * h.raysTurnsPerSecond;
	});
</script>

<T.Group bind:ref={root}>
	<T.Sprite position={[behind.x, behind.y, behind.z]} scale={size * 1.7 * (0.5 + 0.5 * strength)} material={raysMaterial} renderOrder={-1} />
	<T.Sprite position={[behind.x, behind.y, behind.z]} scale={haloScale} material={haloMaterial} renderOrder={-1} />
	<T.Points geometry={sparkGeometry} material={sparkMaterial} frustumCulled={false} />
</T.Group>
