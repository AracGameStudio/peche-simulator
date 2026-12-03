import type { Vec2 } from './movement';
import { fishingSpot } from './world';
import { shipAtPort, shipFits, type Ship } from './navigation';
import { atBerth } from './mooring';
import { migrateFishId } from './species';
import { LOG_LIMIT, type CatchEntry, type SpeciesStats } from './measures';
import { parseAquarium, type Donation } from './aquarium';
import { newWardrobe, parseWardrobe, type Wardrobe } from './wardrobe';
import { STARTING_DICE, ZONE_IDS, DIE_FACES, RODS, BAITS, BOATS, MAX_DICE, boatCanEnter, COMPASSES, type ZoneId } from './data';

export const SAVE_KEY = 'peche-simulator:save';
/** v3 : monde ouvert, on retient la position du bateau sur la carte. */
export const SAVE_VERSION = 3;

/** Tout ce qui doit survivre à un rechargement de page. */
export interface SaveData {
	version: number;
	money: number;
	/** Place du pingouin sur le pont (repère du bateau). */
	player: Vec2;
	/** Position et cap du bateau sur la carte du monde. */
	ship: Ship;
	/** Ponton (zone du port) auquel le bateau est amarré, ou null s'il navigue librement. */
	moored: ZoneId | null;
	/** Nombre de faces de chaque dé possédé. */
	dice: number[];
	/** Dés possédés mais rangés dans le sac (pas lancés). */
	spareDice: number[];
	/** Canne et appât équipés. */
	rod: number;
	bait: number;
	/** Meilleure canne et meilleur appât possédés (on possède aussi tous ceux d'avant). */
	bestRod: number;
	bestBait: number;
	/** Niveau de la boussole (0 = pas de boussole), voir COMPASSES. */
	compass: number;
	/** Habits du pingouin. */
	wardrobe: Wardrobe;
	boat: number;
	/** Zone où se trouve le bateau : elle décide du modèle de bateau et des poissons. */
	zone: ZoneId;
	/** Poissons pas encore vendus, par identifiant (zone:rareté). */
	inventory: Record<string, number>;
	/** Poissons runiques pas encore vendus (à part : ils valent plus). Absent des vieilles sauvegardes. */
	runicInventory: Record<string, number>;
	/** Total pêché depuis le début, par poisson : sert de carnet de pêche. */
	journal: Record<string, number>;
	/** Nombre de poissons runiques pêchés par espèce (pour le carnet). */
	runics: Record<string, number>;
	/** Poissons donnés au grand aquarium (un par espèce). Absent des vieilles sauvegardes = aucun. */
	aquarium: Record<string, Donation>;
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
		player: fishingSpot('riviere'),
		ship: shipAtPort('riviere'),
		moored: 'riviere',
		dice: [...STARTING_DICE],
		spareDice: [],
		rod: 0,
		bait: 0,
		bestRod: 0,
		bestBait: 0,
		compass: 0,
		wardrobe: newWardrobe(),
		boat: 0,
		zone: 'riviere',
		inventory: {},
		runicInventory: {},
		journal: {},
		runics: {},
		aquarium: {},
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
		// Le drapeau runique n'est gardé que s'il est vrai (vieilles prises : pas runiques).
		if (entries.length) result[id] = entries.slice(-LOG_LIMIT).map(({ runic, ...e }) => (runic === true ? { ...e, runic } : e));
	}
	return result;
}

/**
 * Dés, cannes et appâts. Avant l'inventaire, on n'avait que l'équipement en main :
 * il devient le meilleur possédé, et le sac de dés est vide.
 */
function parseGear(data: Record<string, unknown>) {
	const dice = parseDice(data.dice);
	let spareDice = Array.isArray(data.spareDice)
		? data.spareDice.filter((f) => (DIE_FACES as readonly number[]).includes(f))
		: [];
	spareDice = spareDice.slice(0, Math.max(0, MAX_DICE - dice.length));
	const rod = isLevel(data.rod, RODS.length - 1) ? data.rod : 0;
	const bait = isLevel(data.bait, BAITS.length - 1) ? data.bait : 0;
	const bestRod = isLevel(data.bestRod, RODS.length - 1) ? Math.max(data.bestRod, rod) : rod;
	const bestBait = isLevel(data.bestBait, BAITS.length - 1) ? Math.max(data.bestBait, bait) : bait;
	const compass = isLevel(data.compass, COMPASSES.length - 1) ? data.compass : 0;
	return { dice, spareDice, rod, bait, bestRod, bestBait, compass, wardrobe: parseWardrobe(data.wardrobe) };
}

function parseShip(value: unknown): Ship | null {
	const ship = value as Partial<Ship> | undefined;
	if (!ship || !isFiniteNumber(ship.x) || !isFiniteNumber(ship.z) || !isFiniteNumber(ship.heading)) return null;
	return { x: ship.x, z: ship.z, heading: ship.heading };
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
	if (data.version !== 1 && data.version !== 2 && data.version !== SAVE_VERSION) return newGame();

	const player = data.player as Partial<Vec2> | undefined;
	if (!isFiniteNumber(data.money) || !isFiniteNumber(player?.x) || !isFiniteNumber(player?.z)) {
		return newGame();
	}

	// Les champs absents (sauvegarde v1) ou invalides reprennent leur valeur de départ.
	const fresh = newGame();
	const boat = isLevel(data.boat, BOATS.length - 1) ? data.boat : fresh.boat;
	const savedZone = (ZONE_IDS as readonly unknown[]).includes(data.zone) ? (data.zone as ZoneId) : fresh.zone;
	const zone = boatCanEnter(boat, savedZone) ? savedZone : fresh.zone;
	// Avant la v3, il n'y avait pas de carte : on met le bateau à quai dans le port de sa zone.
	// Un bateau sur la terre ou dans une zone interdite y retourne aussi.
	const savedShip = parseShip(data.ship);
	const fits = !!savedShip && shipFits(savedShip, zone, (z) => boatCanEnter(boat, z));
	// Amarré : on se remet exactement à sa place le long du ponton. Un bateau remis au port
	// (ancienne sauvegarde, bateau sur la terre ou sur un ponton) y arrive amarré.
	const moored: ZoneId | null = data.moored === zone || !fits ? zone : null;
	// Amarré proue d'un côté ou de l'autre : on garde le sens dans lequel on s'était amarré.
	const ship = moored ? (fits && atBerth(savedShip!, zone) ? savedShip! : shipAtPort(zone)) : savedShip!;
	return {
		version: SAVE_VERSION,
		money: Math.max(0, data.money),
		player: fishingSpot(zone),
		ship,
		moored,
		...parseGear(data),
		boat,
		zone,
		inventory: parseCounts(data.inventory),
		// Avant les poissons runiques : aucun runique en stock ni dans le carnet.
		runicInventory: parseCounts(data.runicInventory),
		journal: parseCounts(data.journal),
		runics: parseCounts(data.runics),
		aquarium: parseAquarium(data.aquarium),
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
