import { Color, CustomBlending, DoubleSide, LessEqualDepth, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial } from 'three';
import { RUNIC } from '$lib/game/data';

/**
 * Reflet des poissons runiques : une seconde passe dessinée par-dessus le
 * poisson, avec la même géométrie (elle épouse donc sa surface). Deux séries
 * de bandes violettes en diagonale défilent dans le repère du poisson, plus un
 * liseré lumineux sur les bords.
 *
 * Mélange : on AJOUTE la lumière violette (comme un mélange additif) et on
 * assombrit très légèrement ce qu'il y a dessous. Sur un poisson noir, c'est un
 * pur ajout de lumière ; sur un poisson blanc, l'ajout seul ne se verrait pas
 * (le blanc est déjà au maximum), le léger assombrissement laisse donc voir le
 * violet. Une seule matière, partagée par tous les poissons runiques ; elle vit
 * aussi longtemps que le jeu (comme FISH_MATERIAL), rien à libérer.
 */
export const RUNIC_MATERIAL = new ShaderMaterial({
	uniforms: {
		uTime: { value: 0 },
		uColor: { value: new Color(RUNIC.glint.color) },
		uBands: { value: RUNIC.glint.bands },
		uSpeed: { value: RUNIC.glint.speed },
		uStrength: { value: RUNIC.glint.strength }
	},
	vertexShader: /* glsl */ `
		varying vec3 vLocal;
		varying vec3 vView;
		void main() {
			vLocal = position;
			vec4 view = modelViewMatrix * vec4(position, 1.0);
			vView = view.xyz;
			gl_Position = projectionMatrix * view;
		}
	`,
	fragmentShader: /* glsl */ `
		uniform float uTime;
		uniform vec3 uColor;
		uniform float uBands;
		uniform float uSpeed;
		uniform float uStrength;
		varying vec3 vLocal;
		varying vec3 vView;

		// Bande douce : fine et brillante au centre.
		float band(float x) {
			return pow(0.5 + 0.5 * sin(x * 6.2831853), 16.0);
		}

		void main() {
			// Normale de la facette (le poisson est en facettes) pour le liseré des bords.
			vec3 n = normalize(cross(dFdx(vView), dFdy(vView)));
			float rim = pow(1.0 - abs(dot(n, normalize(-vView))), 2.0);

			// Deux séries de bandes diagonales qui défilent à des vitesses différentes.
			float a = band(dot(vLocal.xy, vec2(0.8, 0.6)) * uBands + vLocal.z * 0.6 - uTime * uSpeed);
			float b = band(dot(vLocal.xy, vec2(-0.45, 0.89)) * uBands * 0.7 - vLocal.z * 0.4 - uTime * uSpeed * 0.63 + 0.37);
			float glint = a + b * 0.7;

			// Entre les bandes, le poisson garde ses couleurs (juste un voile et un liseré violets).
			float light = (0.03 + glint * 1.5 + rim * 0.2) * uStrength;
			// Sous les bandes, on assombrit ce qu'il y a dessous : le violet reste lisible sur un poisson très clair.
			float darken = clamp(0.04 + glint * 0.85, 0.0, 0.85);
			gl_FragColor = vec4(uColor * light + vec3(0.12, 0.0, 0.2) * glint, darken);
			#include <colorspace_fragment>
		}
	`,
	transparent: true,
	depthWrite: false,
	depthFunc: LessEqualDepth,
	// Dessiné exactement sur la surface du poisson : on le pousse un peu vers la caméra.
	polygonOffset: true,
	polygonOffsetFactor: -1,
	polygonOffsetUnits: -4,
	blending: CustomBlending,
	blendSrc: OneFactor,
	blendDst: OneMinusSrcAlphaFactor,
	side: DoubleSide,
	toneMapped: false
});

/** Fait avancer le reflet. Appelé à chaque image par les poissons runiques affichés. */
export function tickRunic(seconds: number) {
	RUNIC_MATERIAL.uniforms.uTime.value = seconds;
}
