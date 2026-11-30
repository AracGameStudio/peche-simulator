import { recordCatch } from './progression';
import { fish, type Catch } from './dice';
import { JUMP_TIME, isBusy, randomWait, timelineAt, type FishingTimeline } from './fishing';
import { playCatchJingle, playRecord, playSplash, unlockAudio } from './audio';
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
	#elapsed = 0;
	#wait = 0;
	#game: Game | null = null;
	#revealed = true;

	get busy() {
		return isBusy(this.timeline.phase);
	}

	/**
	 * Lance une partie de pêche. Les dés sont tirés tout de suite, mais le poisson
	 * n'arrive dans l'inventaire qu'une fois révélé, à la fin de l'animation.
	 */
	start(game: Game): boolean {
		if (this.busy) return false;
		unlockAudio(); // on est dans un clic ou une touche : le navigateur autorise le son
		const result = fish(game.data, game.data.zone);
		this.#game = game;
		this.#revealed = false;
		this.isNew = false;
		this.records = [];
		this.current = result;
		this.#elapsed = 0;
		this.#wait = randomWait();
		this.timeline = timelineAt(0, this.#wait, result.roll.values.length);
		return true;
	}

	#reveal() {
		if (this.#revealed || !this.current || !this.#game) return;
		this.#revealed = true;
		const outcome = recordCatch(this.#game.data, this.current);
		this.isNew = outcome.isNew;
		this.records = outcome.records;
		this.#game.save();
		playSplash();
		const rarity = this.current.rarity;
		const record = this.records.length > 0;
		setTimeout(() => playCatchJingle(rarity), JUMP_TIME * 800);
		if (record) setTimeout(playRecord, JUMP_TIME * 800 + 1300);
	}

	update(delta: number) {
		if (this.timeline.phase === 'idle' || !this.current) return;
		this.#elapsed += delta;
		const next = timelineAt(this.#elapsed, this.#wait, this.current.roll.values.length);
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
