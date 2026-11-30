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
/** Durée d'affichage du résultat si on ne relance pas. */
export const RESULT_TIME = 4;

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

export function timelineAt(elapsed: number, wait: number, diceCount: number): FishingTimeline {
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
	if (t < RESULT_TIME) return { phase: 'result', progress: t / RESULT_TIME, stoppedDice: diceCount };
	return { phase: 'idle', progress: 0, stoppedDice: diceCount };
}

/** Pendant ces phases le perso est occupé : il ne bouge pas et ne relance pas. */
export function isBusy(phase: FishingPhase): boolean {
	return phase === 'casting' || phase === 'waiting' || phase === 'reeling';
}

/** Durée du saut du poisson hors de l'eau, au début de la phase « résultat ». */
export const JUMP_TIME = 0.6;
/** Les dés restent affichés un instant après la prise, puis laissent la place au poisson. */
export const DICE_LINGER = 0.6;

/** Secondes écoulées depuis la révélation de la prise (0 hors de la phase résultat). */
export function secondsSinceReveal(timeline: FishingTimeline): number {
	return timeline.phase === 'result' ? timeline.progress * RESULT_TIME : 0;
}
