import { inventoryFull, recordCatch } from './progression';
import { fish, type Catch } from './dice';
import { JUMP_TIME, isBusy, randomWait, resultDuration, secondsSinceReveal, timelineAt, type FishingTimeline } from './fishing';
import { playCatchJingle, playRecord, playRunicJingle, playSplash, unlockAudio } from './audio';
import { labo } from './labo.svelte';
import { schoolFocus } from './schools';
import type { RecordKind } from './measures';
import type { Game } from './game.svelte';

/** État de la pêche en cours, avancé à chaque frame par la scène. */
export class Fishing {
	timeline = $state<FishingTimeline>({ phase: 'idle', progress: 0, stoppedDice: 0 });
	current = $state<Catch | null>(null);
	/** Vrai si c'est la première fois qu'on pêche ce poisson. */
	isNew = $state(false);
	/** Records personnels battus par la dernière prise. */
	records = $state<RecordKind[]>([]);
	/** Moment (performance.now) du dernier lancer refusé faute de place : le HUD le signale. */
	blockedAt = $state(0);
	#elapsed = 0;
	#wait = 0;
	#game: Game | null = null;
	#revealed = true;
	#schoolId: string | null = null;

	get busy() {
		return isBusy(this.timeline.phase);
	}

	/** Durée de la présentation de la prise en cours (plus longue si elle est runique). */
	get resultTime() {
		return resultDuration(this.current?.runic ?? false);
	}

	/** Secondes depuis l'arrivée du poisson (0 hors de la phase résultat). */
	get sinceReveal() {
		return secondsSinceReveal(this.timeline, this.resultTime);
	}

	/**
	 * Lance une partie de pêche. Les dés sont tirés tout de suite, mais le poisson
	 * n'arrive dans l'inventaire qu'une fois révélé, à la fin de l'animation.
	 */
	start(game: Game): boolean {
		if (this.busy) return false;
		// Plus de place dans l'inventaire : il faut vendre avant de pêcher.
		if (inventoryFull(game.data)) {
			this.blockedAt = performance.now();
			return false;
		}
		unlockAudio(); // on est dans un clic ou une touche : le navigateur autorise le son
		// Dans un banc (il faut une boussole pour en voir), son poisson mord plus souvent.
		const school = game.school;
		this.#schoolId = school?.id ?? null;
		const lure = school ? { speciesId: school.speciesId, focus: schoolFocus(school, game.data.compass) } : undefined;
		const result = fish(game.data, game.data.zone, Math.random, { forceRunic: labo.forceRunic, school: lure });
		this.#game = game;
		this.#revealed = false;
		this.isNew = false;
		this.records = [];
		this.current = result;
		this.#elapsed = 0;
		this.#wait = randomWait();
		this.timeline = timelineAt(0, this.#wait, result.roll.values.length, this.resultTime);
		return true;
	}

	#reveal() {
		if (this.#revealed || !this.current || !this.#game) return;
		this.#revealed = true;
		const outcome = recordCatch(this.#game.data, this.current);
		if (this.current.fromSchool && this.#schoolId) this.#game.schoolCatch(this.#schoolId);
		this.isNew = outcome.isNew;
		this.records = outcome.records;
		this.#game.save();
		playSplash();
		const rarity = this.current.rarity;
		const record = this.records.length > 0;
		// Un runique a sa propre fanfare, plus longue : le carillon du record passe après.
		if (this.current.runic) setTimeout(playRunicJingle, JUMP_TIME * 800);
		else setTimeout(() => playCatchJingle(rarity), JUMP_TIME * 800);
		if (record) setTimeout(playRecord, JUMP_TIME * 800 + (this.current.runic ? 2600 : 1300));
	}

	update(delta: number) {
		if (this.timeline.phase === 'idle' || !this.current) return;
		this.#elapsed += delta;
		const next = timelineAt(this.#elapsed, this.#wait, this.current.roll.values.length, this.resultTime);
		if (
			next.phase !== this.timeline.phase ||
			next.stoppedDice !== this.timeline.stoppedDice ||
			Math.abs(next.progress - this.timeline.progress) > 0.01
		) {
			this.timeline = next;
			// Même si une grosse frame saute la phase « résultat », la prise est enregistrée.
			if (next.phase === 'result' || next.phase === 'idle') this.#reveal();
		}
	}

	/** Ferme le résultat (par exemple quand le perso s'éloigne). */
	dismiss() {
		if (this.timeline.phase === 'result') this.timeline = { phase: 'idle', progress: 0, stoppedDice: 0 };
	}
}
