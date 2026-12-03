import { ZONE_IDS, type ZoneId } from './data';
import { SPECIES_BY_ID, speciesIn, type Species } from './species';
import type { SaveData } from './save';

/**
 * Le grand aquarium de la ville des castors : une salle par zone du jeu. Au lieu
 * de vendre un poisson, on peut en faire don : il va nager dans le bassin de la
 * salle de sa zone. Un seul poisson par espèce ; un runique peut remplacer plus
 * tard un poisson normal de la même espèce (il brille alors dans le bassin).
 */

export interface Donation {
	runic: boolean;
	/** Date du don (ms). */
	at: number;
}

/** Les salles, dans l'ordre de la progression : une par zone. */
export const AQUARIUM_ROOMS: ZoneId[] = [...ZONE_IDS];

type AquariumState = Pick<SaveData, 'inventory' | 'runicInventory' | 'aquarium'>;

/** Peut-on donner ce poisson (on l'a, et l'aquarium ne l'a pas déjà, ou pas en runique) ? */
export function canDonate(state: AquariumState, id: string, runic: boolean): boolean {
	const stock = runic ? state.runicInventory : state.inventory;
	if (!SPECIES_BY_ID[id] || (stock[id] ?? 0) <= 0) return false;
	const given = state.aquarium[id];
	return !given || (runic && !given.runic);
}

/** Donne un poisson de l'inventaire à l'aquarium. */
export function donate(state: AquariumState, id: string, runic: boolean, now = Date.now()): boolean {
	if (!canDonate(state, id, runic)) return false;
	const stock = runic ? state.runicInventory : state.inventory;
	if (stock[id] === 1) delete stock[id];
	else stock[id] -= 1;
	state.aquarium[id] = { runic, at: now };
	return true;
}

/** Les poissons de l'inventaire qu'on peut donner. */
export function donatable(state: AquariumState): { species: Species; runic: boolean }[] {
	const list: { species: Species; runic: boolean }[] = [];
	for (const [runic, stock] of [
		[true, state.runicInventory],
		[false, state.inventory]
	] as const) {
		for (const id of Object.keys(stock)) if (canDonate(state, id, runic)) list.push({ species: SPECIES_BY_ID[id], runic });
	}
	return list.sort((a, b) => AQUARIUM_ROOMS.indexOf(a.species.zone) - AQUARIUM_ROOMS.indexOf(b.species.zone) || b.species.value - a.species.value);
}

/** Les poissons d'une salle, dans l'ordre de l'espèce (les espèces pas encore données restent vides). */
export function roomSpecies(state: Pick<SaveData, 'aquarium'>, zone: ZoneId): { species: Species; donation: Donation | null }[] {
	return speciesIn(zone).map((species) => ({ species, donation: state.aquarium[species.id] ?? null }));
}

export function aquariumCount(state: Pick<SaveData, 'aquarium'>, zone?: ZoneId): number {
	return Object.keys(state.aquarium).filter((id) => !zone || SPECIES_BY_ID[id]?.zone === zone).length;
}

/** Lit les dons sauvegardés ; ignore les espèces inconnues. */
export function parseAquarium(value: unknown): Record<string, Donation> {
	const out: Record<string, Donation> = {};
	if (!value || typeof value !== 'object') return out;
	for (const [id, d] of Object.entries(value as Record<string, unknown>)) {
		if (!SPECIES_BY_ID[id] || !d || typeof d !== 'object') continue;
		const { runic, at } = d as Partial<Donation>;
		out[id] = { runic: runic === true, at: typeof at === 'number' && Number.isFinite(at) ? at : 0 };
	}
	return out;
}
