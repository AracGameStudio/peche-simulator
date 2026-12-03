import {
	BAITS,
	BOATS,
	COMPASSES,
	DIE_FACES,
	INVENTORY,
	MAX_DICE,
	RODS,
	ZONES,
	ZONE_IDS,
	addDieCost,
	boatCanEnter,
	upgradeDieCost,
	type ZoneId
} from './data';
import { fish, fishValue, type Catch, type FishOptions, type Rng } from './dice';
import { SPECIES_BY_ID } from './species';
import { LOG_LIMIT, recordsBroken, updateStats, type RecordKind } from './measures';
import type { SaveData } from './save';
import { fishingSpot } from './world';
import { shipAtPort } from './navigation';
import { ownedDice } from './equipment';
import { dieName } from './gear';

/**
 * Actions du joueur sur la partie. Toutes modifient `state` en place et
 * renvoient un résultat : l'UI n'a jamais à recalculer les règles.
 */

/** A-t-on le bateau pour entrer dans cette zone (et est-elle ouverte) ? */
export function canEnter(state: SaveData, zone: ZoneId): boolean {
	return boatCanEnter(state.boat, zone);
}

/** Zones qu'un niveau de bateau ouvre (celles qui demandent exactement ce niveau). */
export function zonesUnlockedBy(boat: number): ZoneId[] {
	return ZONE_IDS.filter((z) => ZONES[z].requiredBoat === boat);
}

/**
 * Se téléporter depuis un port : le bateau réapparaît amarré au ponton de la
 * zone choisie, et devient le bateau de cette zone.
 */
export function teleport(state: SaveData, zone: ZoneId): boolean {
	if (!canEnter(state, zone)) return false;
	state.zone = zone;
	state.ship = shipAtPort(zone);
	state.moored = zone;
	state.player = fishingSpot(zone);
	return true;
}

export interface CatchOutcome {
	/** Premier poisson de cette espèce. */
	isNew: boolean;
	/** Records personnels battus par cette prise. */
	records: RecordKind[];
}

/** Ajoute une prise à l'inventaire et au carnet (mensurations, records, historique). */
export function recordCatch(state: SaveData, result: Catch, now = Date.now()): CatchOutcome {
	const id = result.fishId;
	const records = recordsBroken(state.stats[id], result.measure);
	// Un runique va dans son propre stock : il se vend plus cher.
	const stock = result.runic ? state.runicInventory : state.inventory;
	stock[id] = (stock[id] ?? 0) + 1;
	state.journal[id] = (state.journal[id] ?? 0) + 1;
	if (result.runic) state.runics[id] = (state.runics[id] ?? 0) + 1;
	state.stats[id] = updateStats(state.stats[id], result.measure);
	const entry = result.runic ? { ...result.measure, at: now, runic: true as const } : { ...result.measure, at: now };
	state.log[id] = [...(state.log[id] ?? []), entry].slice(-LOG_LIMIT);
	return { isNew: state.journal[id] === 1, records };
}

/** Pêche et range la prise ; null si l'inventaire est plein. */
export function castLine(state: SaveData, rng: Rng = Math.random, options: FishOptions = {}): Catch | null {
	if (inventoryFull(state)) return null;
	const result = fish(state, state.zone, rng, options);
	recordCatch(state, result);
	return result;
}

/** Valeur des poissons pas encore vendus (les runiques valent RUNIC.valueMultiplier fois plus). */
export function inventoryValue(inventory: Record<string, number>, runicInventory: Record<string, number> = {}): number {
	let total = 0;
	for (const [id, count] of Object.entries(inventory)) {
		total += fishValue(SPECIES_BY_ID[id]?.value ?? 0, false) * count;
	}
	for (const [id, count] of Object.entries(runicInventory)) {
		total += fishValue(SPECIES_BY_ID[id]?.value ?? 0, true) * count;
	}
	return total;
}

/** Nombre de poissons pas encore vendus, runiques compris. */
export function inventoryCount(state: Pick<SaveData, 'inventory' | 'runicInventory'>): number {
	const sum = (stock: Record<string, number>) => Object.values(stock).reduce((a, b) => a + b, 0);
	return sum(state.inventory) + sum(state.runicInventory);
}

/** Nombre de places de l'inventaire (un poisson = une place, runique ou non). */
export function inventoryCapacity(_state?: SaveData): number {
	return INVENTORY.capacity;
}

/** Plus de place : on ne peut plus pêcher avant d'avoir vendu. */
export function inventoryFull(state: Pick<SaveData, 'inventory' | 'runicInventory'>): boolean {
	return inventoryCount(state) >= inventoryCapacity();
}

/**
 * Peut-on vendre ici ? Pour l'instant, on vend depuis l'inventaire n'importe où.
 * C'est le seul endroit à changer pour réserver la vente à un service du port.
 */
export function canSell(_state: SaveData): boolean {
	return true;
}

/** Vend `count` poissons d'une espèce (runiques ou non) et renvoie l'argent gagné. */
export function sellFish(state: SaveData, id: string, runic: boolean, count = 1): number {
	if (!canSell(state)) return 0;
	const stock = runic ? state.runicInventory : state.inventory;
	const n = Math.min(Math.max(0, Math.floor(count)), stock[id] ?? 0);
	if (n === 0) return 0;
	const earned = fishValue(SPECIES_BY_ID[id]?.value ?? 0, runic) * n;
	if (stock[id] === n) delete stock[id];
	else stock[id] -= n;
	state.money += earned;
	return earned;
}

/** Vend tout l'inventaire (runiques compris) et renvoie l'argent gagné. */
export function sellAll(state: SaveData): number {
	if (!canSell(state)) return 0;
	const earned = inventoryValue(state.inventory, state.runicInventory);
	state.money += earned;
	state.inventory = {};
	state.runicInventory = {};
	return earned;
}

/** Nombre total de crans d'amélioration des dés depuis la pièce (pièce = 0, d4 = 1, d6 = 2...). */
export function faceSteps(dice: number[]): number {
	return dice.reduce((sum, f) => sum + (DIE_FACES as readonly number[]).indexOf(f), 0);
}

export type UpgradeId = 'rod' | 'bait' | 'boat' | 'addDie' | 'upgradeDie' | 'compass';

export interface UpgradeOffer {
	id: UpgradeId;
	label: string;
	description: string;
	/** null si l'amélioration est déjà au maximum. */
	cost: number | null;
}

function nextTier<T extends { label: string; cost: number }>(tiers: T[], level: number) {
	return level + 1 < tiers.length ? tiers[level + 1] : null;
}

/** Index du dé qu'on améliore : le plus petit qui n'est pas déjà au maximum. */
function dieToUpgrade(dice: number[]): number {
	let index = -1;
	for (let i = 0; i < dice.length; i++) {
		if (dice[i] === DIE_FACES[DIE_FACES.length - 1]) continue;
		if (index === -1 || dice[i] < dice[index]) index = i;
	}
	return index;
}

/** Dé à améliorer : le plus petit de ceux qu'on lance, sinon le plus petit du sac. */
function dieTarget(state: SaveData): { list: 'dice' | 'spareDice'; index: number } | null {
	for (const list of ['dice', 'spareDice'] as const) {
		const index = dieToUpgrade(state[list]);
		if (index !== -1) return { list, index };
	}
	return null;
}

export function upgradeOffers(state: SaveData): UpgradeOffer[] {
	const rod = nextTier(RODS, state.bestRod);
	const bait = nextTier(BAITS, state.bestBait);
	const boat = nextTier(BOATS, state.boat);
	const compass = nextTier(COMPASSES, state.compass);
	const unlocked = boat
		? zonesUnlockedBy(state.boat + 1).map((z) => ZONES[z].label + (ZONES[z].comingSoon ? ' (bientôt)' : ''))
		: [];
	const target = dieTarget(state);
	const die = target ? target.index : -1;
	const dieFaces = target ? state[target.list][target.index] : null;
	const nextFaces = dieFaces === null ? null : DIE_FACES[DIE_FACES.indexOf(dieFaces as never) + 1];

	return [
		{
			id: 'upgradeDie',
			label: dieFaces ? `Améliorer un dé (${dieName(dieFaces)} → ${dieName(nextFaces!)})` : 'Améliorer un dé',
			description: 'Le plus petit dé gagne des faces.',
			cost: die === -1 ? null : upgradeDieCost(faceSteps(ownedDice(state)))
		},
		{
			id: 'addDie',
			label: 'Ajouter un dé (une pièce)',
			description: `Une pièce de plus à chaque lancer, à améliorer jusqu'au d20 (max ${MAX_DICE} dés).`,
			cost: ownedDice(state).length >= MAX_DICE ? null : addDieCost(ownedDice(state).length)
		},
		{
			id: 'rod',
			label: rod?.label ?? 'Canne au maximum',
			description: rod ? `+${rod.bonus} au score.` : '',
			cost: rod?.cost ?? null
		},
		{
			id: 'bait',
			label: bait?.label ?? 'Appât au maximum',
			description: bait ? `Relance ${bait.rerolls}× le plus mauvais dé.` : '',
			cost: bait?.cost ?? null
		},
		{
			id: 'compass',
			label: compass ? (state.compass === 0 ? compass.label : `${compass.label} (amélioration)`) : 'Boussole au maximum',
			description: compass?.reveals ?? '',
			cost: compass?.cost ?? null
		},
		{
			id: 'boat',
			label: boat?.label ?? 'Bateau au maximum',
			description: unlocked.length ? `Débloque : ${unlocked.join(', ')}.` : '',
			cost: boat?.cost ?? null
		}
	];
}

/** Achète une amélioration si on en a les moyens. */
export function buy(state: SaveData, id: UpgradeId): boolean {
	const offer = upgradeOffers(state).find((o) => o.id === id);
	if (!offer || offer.cost === null || state.money < offer.cost) return false;
	state.money -= offer.cost;
	switch (id) {
		// Une canne ou un appât neuf s'équipe tout de suite (on peut changer depuis l'inventaire).
		case 'rod':
			state.rod = ++state.bestRod;
			break;
		case 'bait':
			state.bait = ++state.bestBait;
			break;
		case 'compass':
			state.compass++;
			break;
		case 'boat':
			// On reste où l'on est : la nouvelle zone s'atteint en naviguant ou depuis un port.
			state.boat++;
			break;
		case 'addDie':
			state.dice.push(DIE_FACES[0]);
			break;
		case 'upgradeDie': {
			const { list, index } = dieTarget(state)!;
			state[list][index] = DIE_FACES[DIE_FACES.indexOf(state[list][index] as never) + 1];
			break;
		}
	}
	return true;
}
