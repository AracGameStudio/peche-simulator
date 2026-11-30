import type { Vec2 } from './movement';
import { spawnPoint } from './world';
import { migrateFishId } from './species';
import { LOG_LIMIT, type CatchEntry, type SpeciesStats } from './measures';
import { STARTING_DICE, ZONE_IDS, DIE_FACES, RODS, BAITS, BOATS, MAX_DICE, type ZoneId } from './data';

export const SAVE_KEY = 'peche-simulator:save';
export const SAVE_VERSION = 2;

/** Tout ce qui doit survivre à un rechargement de page. */
export interface SaveData {
	version: number;
	money: number;
	player: Vec2;
	/** Nombre de faces de chaque dé possédé. */
	dice: number[];
	rod: number;
	bait: number;
	boat: number;
	zone: ZoneId;
	/** Poissons pas encore vendus, par identifiant (zone:rareté). */
	inventory: Record<string, number>;
	/** Total pêché depuis le début, par poisson : sert de carnet de pêche. */
	journal: Record<string, number>;
	/** Records et nombre de mâles/femelles par poisson. */
	stats: Record<string, SpeciesStats>;
	/** Dernières prises détaillées (taille, poids, sexe, date) par poisson. */
	log: Record<string, CatchEntry[]>;
	savedAt: number;
}

export function newGame(): SaveData {
	return {
		version: SAVE_VERSION,
		money: 0,
		player: spawnPoint('riviere'),
		dice: [...STARTING_DICE],
		rod: 0,
		bait: 0,
		boat: 0,
		zone: 'riviere',
		inventory: {},
		journal: {},
		stats: {},
		log: {},
		savedAt: 0
	};
}

const isFiniteNumber = (value: unknown): value is number =>
	typeof value === 'number' && Number.isFinite(value);

const isLevel = (value: unknown, max: number): value is number =>
	Number.isInteger(value) && (value as number) >= 0 && (value as number) <= max;

/** Compte de poissons par identifiant ; les anciens identifiants sont convertis, les inconnus ignorés. */
function parseCounts(value: unknown): Record<string, number> {
	if (!value || typeof value !== 'object') return {};
	const result: Record<string, number> = {};
	for (const [key, count] of Object.entries(value)) {
		const id = migrateFishId(key);
		if (id && Number.isInteger(count) && count > 0) result[id] = (result[id] ?? 0) + count;
	}
	return result;
}

function parseDice(value: unknown): number[] {
	if (!Array.isArray(value) || value.length === 0 || value.length > MAX_DICE) return [...STARTING_DICE];
	if (!value.every((f) => (DIE_FACES as readonly number[]).includes(f))) return [...STARTING_DICE];
	return [...value];
}

const isPositive = (v: unknown): v is number => isFiniteNumber(v) && v > 0;

function parseStats(value: unknown): Record<string, SpeciesStats> {
	if (!value || typeof value !== 'object') return {};
	const result: Record<string, SpeciesStats> = {};
	for (const [key, raw] of Object.entries(value as Record<string, Partial<SpeciesStats>>)) {
		const id = migrateFishId(key);
		if (!id || !raw) continue;
		const { minLength, maxLength, minWeight, maxWeight, males, females } = raw;
		if (![minLength, maxLength, minWeight, maxWeight].every(isPositive)) continue;
		result[id] = {
			minLength: minLength!,
			maxLength: maxLength!,
			minWeight: minWeight!,
			maxWeight: maxWeight!,
			males: Number.isInteger(males) ? males! : 0,
			females: Number.isInteger(females) ? females! : 0
		};
	}
	return result;
}

function parseLog(value: unknown): Record<string, CatchEntry[]> {
	if (!value || typeof value !== 'object') return {};
	const result: Record<string, CatchEntry[]> = {};
	for (const [key, raw] of Object.entries(value)) {
		const id = migrateFishId(key);
		if (!id || !Array.isArray(raw)) continue;
		const entries = raw.filter(
			(e): e is CatchEntry =>
				e && isPositive(e.length) && isPositive(e.weight) && (e.sex === 'male' || e.sex === 'femelle') && isFiniteNumber(e.at)
		);
		if (entries.length) result[id] = entries.slice(-LOG_LIMIT);
	}
	return result;
}

/** Lit une sauvegarde brute ; renvoie une nouvelle partie si elle est absente ou corrompue. */
export function parseSave(raw: string | null): SaveData {
	if (!raw) return newGame();
	let data: Record<string, unknown>;
	try {
		data = JSON.parse(raw);
	} catch {
		return newGame();
	}
	if (!data || typeof data !== 'object') return newGame();
	if (data.version !== 1 && data.version !== SAVE_VERSION) return newGame();

	const player = data.player as Partial<Vec2> | undefined;
	if (!isFiniteNumber(data.money) || !isFiniteNumber(player?.x) || !isFiniteNumber(player?.z)) {
		return newGame();
	}

	// Les champs absents (sauvegarde v1) ou invalides reprennent leur valeur de départ.
	const fresh = newGame();
	const boat = isLevel(data.boat, BOATS.length - 1) ? data.boat : fresh.boat;
	const zone = (ZONE_IDS as readonly unknown[]).includes(data.zone) ? (data.zone as ZoneId) : fresh.zone;
	return {
		version: SAVE_VERSION,
		money: Math.max(0, data.money),
		player: { x: player.x, z: player.z },
		dice: parseDice(data.dice),
		rod: isLevel(data.rod, RODS.length - 1) ? data.rod : fresh.rod,
		bait: isLevel(data.bait, BAITS.length - 1) ? data.bait : fresh.bait,
		boat,
		zone,
		inventory: parseCounts(data.inventory),
		journal: parseCounts(data.journal),
		stats: parseStats(data.stats),
		log: parseLog(data.log),
		savedAt: isFiniteNumber(data.savedAt) ? data.savedAt : 0
	};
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
