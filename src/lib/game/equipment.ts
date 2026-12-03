import { BAITS, MAX_DICE, RODS } from './data';
import type { SaveData } from './save';

/**
 * Équiper et déséquiper ce qu'on possède, depuis l'inventaire.
 *
 * Cannes et appâts s'achètent dans l'ordre : posséder un niveau, c'est posséder
 * tous ceux d'avant. On retient donc seulement le meilleur possédé (`bestRod`,
 * `bestBait`) et celui qu'on a en main (`rod`, `bait`). Déséquiper revient à la
 * canne en bambou ou au pain, qu'on a toujours sur soi.
 *
 * Les dés : `dice` sont ceux qu'on lance, `spareDice` ceux rangés dans le sac.
 * Il faut au moins un dé pour pêcher.
 */

export type EquipState = Pick<SaveData, 'rod' | 'bait' | 'bestRod' | 'bestBait' | 'dice' | 'spareDice'>;

export function equipRod(state: EquipState, level: number): boolean {
	if (!Number.isInteger(level) || level < 0 || level > state.bestRod || level >= RODS.length) return false;
	state.rod = level;
	return true;
}

export function unequipRod(state: EquipState): boolean {
	if (state.rod === 0) return false;
	state.rod = 0;
	return true;
}

export function equipBait(state: EquipState, level: number): boolean {
	if (!Number.isInteger(level) || level < 0 || level > state.bestBait || level >= BAITS.length) return false;
	state.bait = level;
	return true;
}

export function unequipBait(state: EquipState): boolean {
	if (state.bait === 0) return false;
	state.bait = 0;
	return true;
}

/** Sort un dé du sac pour le lancer avec les autres. */
export function equipDie(state: EquipState, spareIndex: number): boolean {
	if (spareIndex < 0 || spareIndex >= state.spareDice.length || state.dice.length >= MAX_DICE) return false;
	const [faces] = state.spareDice.splice(spareIndex, 1);
	state.dice.push(faces);
	return true;
}

/** Range un dé dans le sac (il en reste toujours au moins un à lancer). */
export function unequipDie(state: EquipState, index: number): boolean {
	if (index < 0 || index >= state.dice.length || state.dice.length <= 1) return false;
	const [faces] = state.dice.splice(index, 1);
	state.spareDice.push(faces);
	return true;
}

/** Tous les dés possédés, lancés ou rangés. */
export function ownedDice(state: Pick<SaveData, 'dice' | 'spareDice'>): number[] {
	return [...state.dice, ...state.spareDice];
}
