import { CATCH_ANIMATION, RUNIC, type Rarity } from './data';

/**
 * Déroulé d'une partie de pêche, en secondes depuis le clic sur « Pêcher » :
 * lancer de la canne → attente (les dés roulent) → ferrage (les dés s'arrêtent
 * un par un) → résultat affiché.
 */

export type FishingPhase = 'idle' | 'casting' | 'waiting' | 'reeling' | 'result';

export const CAST_TIME = 0.45;
export const MIN_WAIT = 0.7;
export const MAX_WAIT = 1.4;
/** Délai entre l'arrêt de deux dés. */
export const DIE_STOP_INTERVAL = 0.12;
/** Petite pause après le dernier dé avant d'annoncer le poisson. */
export const REVEAL_DELAY = 0.25;
/** Durée d'affichage du résultat (présentation du poisson et bulle) si on ne relance pas. */
export const RESULT_TIME = CATCH_ANIMATION.duration;

/** Durée de la présentation d'une prise : plus longue pour un poisson runique. */
export function resultDuration(runic = false): number {
	return CATCH_ANIMATION.duration + (runic ? RUNIC.extraDuration : 0);
}

export function randomWait(rng: () => number = Math.random): number {
	return MIN_WAIT + rng() * (MAX_WAIT - MIN_WAIT);
}

export function reelDuration(diceCount: number): number {
	return diceCount * DIE_STOP_INTERVAL + REVEAL_DELAY;
}

export interface FishingTimeline {
	phase: FishingPhase;
	/** Progression de 0 à 1 dans la phase en cours. */
	progress: number;
	/** Nombre de dés déjà arrêtés (les autres roulent encore). */
	stoppedDice: number;
}

export function timelineAt(elapsed: number, wait: number, diceCount: number, resultTime = RESULT_TIME): FishingTimeline {
	if (elapsed < 0) return { phase: 'idle', progress: 0, stoppedDice: 0 };
	if (elapsed < CAST_TIME) return { phase: 'casting', progress: elapsed / CAST_TIME, stoppedDice: 0 };

	let t = elapsed - CAST_TIME;
	if (t < wait) return { phase: 'waiting', progress: t / wait, stoppedDice: 0 };

	t -= wait;
	const reel = reelDuration(diceCount);
	if (t < reel) {
		const stopped = Math.min(diceCount, Math.floor(t / DIE_STOP_INTERVAL) + 1);
		return { phase: 'reeling', progress: t / reel, stoppedDice: stopped };
	}

	t -= reel;
	if (t < resultTime) return { phase: 'result', progress: t / resultTime, stoppedDice: diceCount };
	return { phase: 'idle', progress: 0, stoppedDice: diceCount };
}

/** Pendant ces phases le perso est occupé : il ne bouge pas et ne relance pas. */
export function isBusy(phase: FishingPhase): boolean {
	return phase === 'casting' || phase === 'waiting' || phase === 'reeling';
}

/** Durée du saut du poisson hors de l'eau, au début de la phase « résultat ». */
export const JUMP_TIME = CATCH_ANIMATION.entry;
/** Les dés restent affichés un instant après la prise, puis laissent la place au poisson. */
export const DICE_LINGER = 0.6;

/**
 * Secondes écoulées depuis la révélation de la prise (0 hors de la phase résultat).
 * `resultTime` : la durée passée à timelineAt (resultDuration(runic)).
 */
export function secondsSinceReveal(timeline: FishingTimeline, resultTime = RESULT_TIME): number {
	return timeline.phase === 'result' ? timeline.progress * resultTime : 0;
}

export type CatchStage = 'jump' | 'show' | 'exit' | 'gone';

export interface CatchPose {
	stage: CatchStage;
	/** Avancée du saut, de 0 (dans l'eau) à 1 (au-dessus du pingouin). */
	jump: number;
	/** Hauteur ajoutée au-dessus de la position finale du saut (petite montée puis flottement). */
	lift: number;
	/** Angle de rotation du poisson sur lui-même (radians), continu du début à la fin. */
	spin: number;
	/** Échelle du poisson : petit rebond à l'arrivée, puis 0 à la sortie. */
	scale: number;
	/** Ailerons du pingouin : 0 = pose normale, 1 = levés pour présenter la prise. */
	arms: number;
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const easeOut = (x: number) => 1 - (1 - x) * (1 - x);
const easeOutBack = (x: number) => 1 + 2.7 * Math.pow(x - 1, 3) + 1.7 * Math.pow(x - 1, 2);

/**
 * Pose de l'animation de prise, `t` secondes après la révélation du poisson
 * (présentation prolongée de RUNIC.extraDuration pour un poisson runique).
 * Fonction pure : la scène ne fait qu'appliquer ces valeurs.
 */
export function catchPose(t: number, rarity: Rarity, runic = false): CatchPose {
	// Un runique reste plus longtemps en l'air : seule la durée totale change.
	const a = { ...CATCH_ANIMATION, duration: resultDuration(runic) };
	if (t < 0 || t >= a.duration) return { stage: 'gone', jump: 0, lift: 0, spin: 0, scale: 0, arms: 0 };

	const spin = t * Math.PI * 2 * a.turnsPerSecond * a.turnsByRarity[rarity];
	// Les ailerons montent à la fin du saut et redescendent pendant la sortie.
	const armsUp = clamp01((t - a.entry * 0.8) / a.armsTime);
	const armsDown = clamp01((a.duration - t) / a.exit);
	const arms = Math.min(armsUp, armsDown);

	if (t < a.entry) {
		const jump = t / a.entry;
		return { stage: 'jump', jump, lift: 0, spin, scale: 0.4 + 0.6 * easeOutBack(Math.min(1, jump * 1.4)), arms };
	}

	const shown = t - a.entry;
	const risen = easeOut(clamp01(shown / a.riseTime));
	const lift = risen * (a.rise + Math.sin(shown * Math.PI * 2 * a.floatPerSecond) * a.floatAmplitude);
	const exitStart = a.duration - a.exit;
	if (t < exitStart) {
		// Petit rebond à l'arrivée au-dessus du pingouin.
		return { stage: 'show', jump: 1, lift, spin, scale: 1 + Math.max(0, 1 - shown * 5) * 0.25, arms };
	}
	const out = clamp01((t - exitStart) / a.exit);
	return { stage: 'exit', jump: 1, lift, spin, scale: 1 - out * out, arms };
}
