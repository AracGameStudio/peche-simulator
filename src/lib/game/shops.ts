import { BAITS, BOATS, COMPASSES, RODS, ZONES } from './data';
import { upgradeOffers, zonesUnlockedBy, type UpgradeId, type UpgradeOffer } from './progression';
import type { SaveData } from './save';

/**
 * Les boutiques de la ville des castors. Chacune a son castor qui vend une
 * partie des améliorations (les achats eux-mêmes passent par `buy`, dans
 * progression.ts, comme avant dans le Labo).
 */

export type ShopKind = 'bateaux' | 'casino' | 'boutique';

export interface Shop {
	/** Le castor qui tient la boutique. */
	keeper: string;
	greeting: string;
	/** Ce qu'il dit après un achat. */
	thanks: string;
	/** Les améliorations vendues ici, dans l'ordre d'affichage. */
	offers: UpgradeId[];
}

export const SHOPS: Record<ShopKind, Shop> = {
	bateaux: {
		keeper: 'Barnabé',
		greeting: 'Bienvenue au chantier ! Un plus gros bateau, c’est de nouvelles eaux à pêcher.',
		thanks: 'Il est à toi ! Il t’attend à quai, bon vent !',
		offers: ['boat']
	},
	casino: {
		keeper: 'Rosalie',
		greeting: 'Des pièces, des dés, et de quoi les faire grandir… Ici, la chance s’achète !',
		thanks: 'Et voilà ! Que tes lancers soient légendaires.',
		offers: ['upgradeDie', 'addDie']
	},
	boutique: {
		keeper: 'Gaston',
		greeting: 'Cannes, appâts, boussoles : tout pour le pêcheur qui voit grand !',
		thanks: 'Merci ! Reviens me montrer tes prises.',
		offers: ['rod', 'bait', 'compass']
	}
};

export function shopOffers(state: SaveData, kind: ShopKind): UpgradeOffer[] {
	const offers = upgradeOffers(state);
	return SHOPS[kind].offers.map((id) => offers.find((o) => o.id === id)!).filter(Boolean);
}

export type ItemStatus = 'owned' | 'next' | 'locked';

export interface CatalogItem {
	label: string;
	detail: string;
	cost: number;
	status: ItemStatus;
	/** L'amélioration à acheter quand c'est le prochain niveau. */
	offer: UpgradeId;
}

export interface CatalogSection {
	title: string;
	items: CatalogItem[];
}

const statusOf = (level: number, owned: number): ItemStatus => (level <= owned ? 'owned' : level === owned + 1 ? 'next' : 'locked');

/** Tout ce que vend la boutique, avec ce qu'on possède déjà et ce qui vient ensuite. */
export function catalog(state: SaveData, kind: ShopKind): CatalogSection[] {
	switch (kind) {
		case 'bateaux':
			return [
				{
					title: 'Bateaux',
					items: BOATS.map((boat, level) => ({
						label: boat.label,
						detail: zonesUnlockedBy(level)
							.map((z) => ZONES[z].label)
							.join(', '),
						cost: boat.cost,
						status: statusOf(level, state.boat),
						offer: 'boat'
					}))
				}
			];
		case 'boutique':
			return [
				{
					title: 'Cannes',
					items: RODS.map((rod, level) => ({ label: rod.label, detail: `+${rod.bonus} au score`, cost: rod.cost, status: statusOf(level, state.bestRod), offer: 'rod' }))
				},
				{
					title: 'Appâts',
					items: BAITS.map((bait, level) => ({
						label: bait.label,
						detail: bait.rerolls ? `${bait.rerolls} relance${bait.rerolls > 1 ? 's' : ''}` : 'aucune relance',
						cost: bait.cost,
						status: statusOf(level, state.bestBait),
						offer: 'bait'
					}))
				},
				{
					title: 'Boussoles',
					items: COMPASSES.slice(1).map((c, i) => ({ label: c.label, detail: c.reveals, cost: c.cost, status: statusOf(i + 1, state.compass), offer: 'compass' }))
				}
			];
		case 'casino':
			// Les dés n'ont pas de liste fixe : on montre les deux offres du moment.
			return [];
	}
}
