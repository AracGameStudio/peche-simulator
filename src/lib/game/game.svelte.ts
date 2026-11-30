import { loadFromStorage, newGame, writeToStorage, clearStorage, type SaveData } from './save';

const AUTOSAVE_MS = 5000;

/** État global de la partie, chargé depuis le localStorage au démarrage. */
export class Game {
	data = $state<SaveData>(newGame());
	lastSavedAt = $state<number | null>(null);
	#timer: ReturnType<typeof setInterval> | undefined;

	load() {
		this.data = loadFromStorage();
		this.lastSavedAt = this.data.savedAt || null;
	}

	save() {
		if (writeToStorage($state.snapshot(this.data))) this.lastSavedAt = Date.now();
	}

	reset() {
		clearStorage();
		this.data = newGame();
		this.lastSavedAt = null;
	}

	startAutosave() {
		this.stopAutosave();
		this.#timer = setInterval(() => this.save(), AUTOSAVE_MS);
	}

	stopAutosave() {
		clearInterval(this.#timer);
	}
}
