import { OPEN_ZONE_IDS, BOATS, RODS, BAITS, type ZoneId } from './data';
import { rarityOdds, type Rng } from './dice';
import { dieName } from './gear';
import { buy, canEnter, castLine, sellAll, upgradeOffers, teleport } from './progression';
import { newGame, type SaveData } from './save';

export interface Milestone {
	cast: number;
	event: string;
}

/** Zone qui rapporte le plus en moyenne avec l'équipement actuel. */
export function bestZone(state: SaveData, samples = 2000, rng?: Rng): ZoneId {
	let best: ZoneId = 'riviere';
	let bestValue = -1;
	for (const zone of OPEN_ZONE_IDS) {
		if (!canEnter(state, zone)) continue;
		const { averageValue } = rarityOdds(state, zone, samples, rng);
		if (averageValue > bestValue) {
			best = zone;
			bestValue = averageValue;
		}
	}
	return best;
}

/**
 * Joueur automatique simple : pêche, vend tout, achète l'amélioration la moins chère,
 * se téléporte dans la zone la plus rentable (sans naviguer). Sert à mesurer le rythme de la progression.
 */
export function simulate(casts: number, rng: Rng = Math.random): { state: SaveData; milestones: Milestone[] } {
	const state = newGame();
	const milestones: Milestone[] = [];
	for (let cast = 1; cast <= casts; cast++) {
		castLine(state, rng);
		sellAll(state);
		let bought = true;
		while (bought) {
			const offers = upgradeOffers(state)
				// Le joueur automatique ne navigue pas jusqu'aux bancs : la boussole ne lui servirait à rien.
				.filter((o) => o.id !== 'compass' && o.cost !== null && o.cost <= state.money)
				.sort((a, b) => (a.cost ?? 0) - (b.cost ?? 0));
			bought = offers.length > 0 && buy(state, offers[0].id);
			if (bought) {
				const o = offers[0];
				const detail =
					o.id === 'rod'
						? RODS[state.rod].label
						: o.id === 'bait'
							? BAITS[state.bait].label
							: o.id === 'boat'
								? BOATS[state.boat].label
								: `dés [${state.dice.map(dieName).join(' ')}]`;
				milestones.push({ cast, event: detail });
				const zone = bestZone(state, 500, rng);
				if (zone !== state.zone) {
					teleport(state, zone);
					milestones.push({ cast, event: `→ ${zone}` });
				}
			}
		}
	}
	return { state, milestones };
}
