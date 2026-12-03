/**
 * Trace du sillage : les dernières positions de la poupe du bateau, pour que
 * l'écume reste sur le chemin réellement parcouru (y compris en virage) au
 * lieu d'être un bloc collé derrière le bateau.
 *
 * Chaque point garde la distance totale parcourue au moment où il a été posé
 * (le compteur) et l'heure de sa pose. Le shader de l'eau s'en sert pour
 * ancrer le motif de l'écume dans le monde (il ne glisse pas) et pour
 * l'effacer en douceur avec l'âge.
 */

/** Nombre maximal de points (doit correspondre à MAX_TRAIL dans le shader de l'eau). */
export const TRAIL_POINTS = 24;

export interface TrailSettings {
	/** Distance entre deux points posés (unités). */
	spacing: number;
	/** Longueur maximale de la traînée derrière la poupe (unités). */
	maxLength: number;
	/** Âge au-delà duquel un point n'a plus d'écume (secondes). */
	lifetime: number;
	/** Au-delà de ce saut d'un coup (téléportation), on repart d'une trace vide. */
	teleport: number;
}

export interface TrailPoint {
	x: number;
	z: number;
	/** Distance totale parcourue quand le point a été posé. */
	odometer: number;
	/** Heure de pose (secondes, même horloge que le shader). */
	born: number;
}

export class WakeTrail {
	/** Le premier point est toujours la poupe actuelle ; les suivants sont de plus en plus anciens. */
	points: TrailPoint[] = [];
	odometer = 0;

	constructor(private settings: TrailSettings) {}

	/** À appeler quand la poupe bouge. */
	update(x: number, z: number, time: number) {
		const head = this.points[0];
		if (!head) {
			this.points = [{ x, z, odometer: this.odometer, born: time }];
			return;
		}
		const step = Math.hypot(x - head.x, z - head.z);
		if (step === 0) return;
		if (step > this.settings.teleport) {
			this.points = [{ x, z, odometer: this.odometer, born: time }];
			return;
		}
		this.odometer += step;
		const anchor = this.points[1];
		const fresh = { x, z, odometer: this.odometer, born: time };
		// On fige un point tous les `spacing` ; entre deux, seule la tête avance.
		if (!anchor || Math.hypot(x - anchor.x, z - anchor.z) >= this.settings.spacing) this.points.unshift(fresh);
		else this.points[0] = fresh;
		this.trim(time);
	}

	/** Retire les points trop vieux ou trop loin derrière la poupe (on en garde un de plus pour finir en douceur). */
	trim(time: number) {
		const { maxLength, lifetime } = this.settings;
		let keep = this.points.length;
		for (let i = 1; i < this.points.length; i++) {
			const p = this.points[i];
			if (this.odometer - p.odometer > maxLength || time - p.born > lifetime) {
				keep = i + 1;
				break;
			}
		}
		this.points.length = Math.min(keep, TRAIL_POINTS);
	}

	/** Les points sous forme de vec4 (x, z, compteur, heure de pose) pour le shader. */
	write(target: Float32Array): number {
		this.points.forEach((p, i) => target.set([p.x, p.z, p.odometer, p.born], i * 4));
		return this.points.length;
	}
}
