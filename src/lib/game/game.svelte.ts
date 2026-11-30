import { loadFromStorage, newGame, writeToStorage, clearStorage, type SaveData } from './save';
import { onDeck } from './movement';
import { MAPS, spawnPoint } from './world';

const AUTOSAVE_MS = 5000;

/** État global de la partie, chargé depuis le localStorage au démarrage. */
export class Game {
	data = $state<SaveData>(newGame());
	lastSavedAt = $state<number | null>(null);
	#timer: ReturnType<typeof setInterval> | undefined;

	load() {
		this.data = loadFromStorage();
		// Une ancienne sauvegarde peut placer le perso hors du bateau (ex. sur l'ancien ponton).
		if (!onDeck(this.data.player, MAPS[this.data.zone].deck)) this.data.player = spawnPoint(this.data.zone);
		this.lastSavedAt = this.data.savedAt || null;
	}

	save() {
		if (writeToStorage($state.snapshot(this.data))) this.lastSavedAt = Date.now();
	}

	reset() {
		clearStorage();
		this.data = newGame();
		this.data.player = spawnPoint(this.data.zone);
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
