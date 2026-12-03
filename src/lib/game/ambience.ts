import type { ZoneId } from './data';

/**
 * Petits effets d'ambiance de chaque zone : vent (traînées dans l'air et arbres
 * qui se balancent), vagues (moutons d'écume qui naissent et s'effacent),
 * feuilles qui tombent, neige. Chaque valeur va de 0 (absent) à 1 (au plus fort) ;
 * en changeant de zone, la scène passe en douceur des valeurs de l'une à l'autre.
 */
export interface Ambience {
	/** Force du vent : balancement des plantes et traînées dans l'air. */
	wind: number;
	/** Traînées de vent visibles (en plus du balancement). */
	gusts: number;
	/** Moutons d'écume sur l'eau. */
	whitecaps: number;
	/** Feuilles qui tombent en tourbillonnant. */
	leaves: number;
	/** Flocons de neige. */
	snow: number;
}

export const AMBIENCE: Record<ZoneId, Ambience> = {
	riviere: { wind: 0.35, gusts: 0, whitecaps: 0, leaves: 0.8, snow: 0 },
	lac: { wind: 0.45, gusts: 0.2, whitecaps: 0, leaves: 1, snow: 0 },
	fleuve: { wind: 0.4, gusts: 0.15, whitecaps: 0, leaves: 0.7, snow: 0 },
	mer: { wind: 0.7, gusts: 0.6, whitecaps: 0.7, leaves: 0, snow: 0 },
	marecage: { wind: 0.15, gusts: 0, whitecaps: 0, leaves: 0.25, snow: 0 },
	ocean: { wind: 0.9, gusts: 0.9, whitecaps: 1, leaves: 0, snow: 0 },
	tropiques: { wind: 0.55, gusts: 0.3, whitecaps: 0.4, leaves: 0, snow: 0 },
	pole: { wind: 0.8, gusts: 0.7, whitecaps: 0.5, leaves: 0, snow: 1 }
};

/** Direction du vent (unitaire, dans le plan x/z) : il souffle de l'ouest-sud-ouest. */
export const WIND_DIRECTION = { x: 0.92, z: -0.38 };

/** Nombre maximal de particules de chaque effet (au plus fort). */
export const PARTICLES = { leaves: 70, snow: 600, gusts: 26, whitecaps: 90 };

/** Rapproche `from` de `to` (lissage exponentiel), pour passer d'une zone à l'autre sans à-coup. */
export function blendAmbience(from: Ambience, to: Ambience, k: number): Ambience {
	const mix = (a: number, b: number) => a + (b - a) * k;
	return {
		wind: mix(from.wind, to.wind),
		gusts: mix(from.gusts, to.gusts),
		whitecaps: mix(from.whitecaps, to.whitecaps),
		leaves: mix(from.leaves, to.leaves),
		snow: mix(from.snow, to.snow)
	};
}
