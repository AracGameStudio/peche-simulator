import type { Vec2 } from './movement';

export const SAVE_KEY = 'peche-simulator:save';
export const SAVE_VERSION = 1;

/** Tout ce qui doit survivre à un rechargement de page. */
export interface SaveData {
	version: number;
	money: number;
	player: Vec2;
	savedAt: number;
}

export function newGame(): SaveData {
	return { version: SAVE_VERSION, money: 0, player: { x: 0, z: 0 }, savedAt: 0 };
}

function isFiniteNumber(value: unknown): value is number {
	return typeof value === 'number' && Number.isFinite(value);
}

/** Lit une sauvegarde brute ; renvoie une nouvelle partie si elle est absente ou corrompue. */
export function parseSave(raw: string | null): SaveData {
	if (!raw) return newGame();
	try {
		const data = JSON.parse(raw) as Partial<SaveData>;
		if (
			data.version !== SAVE_VERSION ||
			!isFiniteNumber(data.money) ||
			!isFiniteNumber(data.player?.x) ||
			!isFiniteNumber(data.player?.z)
		) {
			return newGame();
		}
		return {
			version: SAVE_VERSION,
			money: data.money,
			player: { x: data.player.x, z: data.player.z },
			savedAt: isFiniteNumber(data.savedAt) ? data.savedAt : 0
		};
	} catch {
		return newGame();
	}
}

export function serializeSave(data: SaveData, now = Date.now()): string {
	return JSON.stringify({ ...data, version: SAVE_VERSION, savedAt: now });
}

/** Le stockage peut être indisponible (navigation privée, quota) : on ne plante jamais. */
export function loadFromStorage(storage: Storage | undefined = globalThis.localStorage): SaveData {
	try {
		return parseSave(storage?.getItem(SAVE_KEY) ?? null);
	} catch {
		return newGame();
	}
}

export function writeToStorage(
	data: SaveData,
	storage: Storage | undefined = globalThis.localStorage
): boolean {
	try {
		storage?.setItem(SAVE_KEY, serializeSave(data));
		return true;
	} catch {
		return false;
	}
}

export function clearStorage(storage: Storage | undefined = globalThis.localStorage): void {
	try {
		storage?.removeItem(SAVE_KEY);
	} catch {
		// rien à faire
	}
}
