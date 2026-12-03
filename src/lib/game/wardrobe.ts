/**
 * Garde-robe du pingouin : des habits à mettre et à enlever depuis
 * l'inventaire. Purement décoratifs pour l'instant (aucun effet sur la pêche).
 * Trois emplacements : la tête, le corps, le cou. Un emplacement peut rester vide.
 */

export type ClothingSlot = 'head' | 'body' | 'neck';

export interface Clothing {
	id: string;
	slot: ClothingSlot;
	label: string;
	icon: string;
}

export const SLOT_LABELS: Record<ClothingSlot, string> = { head: 'Tête', body: 'Corps', neck: 'Cou' };

export const CLOTHES: Clothing[] = [
	{ id: 'chapeau-marin', slot: 'head', label: 'Chapeau de marin', icon: '🟡' },
	{ id: 'bonnet', slot: 'head', label: 'Bonnet de laine', icon: '🧶' },
	{ id: 'casquette', slot: 'head', label: 'Casquette', icon: '🧢' },
	{ id: 'chapeau-paille', slot: 'head', label: 'Chapeau de paille', icon: '👒' },
	{ id: 'cire', slot: 'body', label: 'Ciré jaune', icon: '🧥' },
	{ id: 'mariniere', slot: 'body', label: 'Marinière', icon: '👕' },
	{ id: 'gilet', slot: 'body', label: 'Gilet de sauvetage', icon: '🦺' },
	{ id: 'pull', slot: 'body', label: 'Pull de pêcheur', icon: '🧥' },
	{ id: 'echarpe', slot: 'neck', label: 'Écharpe', icon: '🧣' },
	{ id: 'noeud', slot: 'neck', label: 'Nœud papillon', icon: '🎀' }
];

export const CLOTHES_BY_ID: Record<string, Clothing> = Object.fromEntries(CLOTHES.map((c) => [c.id, c]));

/** Ce que porte le pingouin (null = rien à cet emplacement). */
export type Outfit = Record<ClothingSlot, string | null>;

export interface Wardrobe {
	owned: string[];
	worn: Outfit;
}

/** La tenue de départ : ciré et chapeau de marin jaunes. */
export const DEFAULT_OUTFIT: Outfit = { head: 'chapeau-marin', body: 'cire', neck: null };

/**
 * Habits possédés au départ. Il n'y a pas encore de boutique d'habits : toute la
 * garde-robe est offerte pour l'instant (à changer quand le port vendra des habits).
 */
export const STARTER_CLOTHES = CLOTHES.map((c) => c.id);

export function newWardrobe(): Wardrobe {
	return { owned: [...STARTER_CLOTHES], worn: { ...DEFAULT_OUTFIT } };
}

/** Mettre un habit possédé (il remplace ce qu'il y avait à cet emplacement). */
export function wear(wardrobe: Wardrobe, id: string): boolean {
	const item = CLOTHES_BY_ID[id];
	if (!item || !wardrobe.owned.includes(id)) return false;
	wardrobe.worn[item.slot] = id;
	return true;
}

/** Enlever ce qu'on porte à un emplacement. */
export function takeOff(wardrobe: Wardrobe, slot: ClothingSlot): boolean {
	if (!wardrobe.worn[slot]) return false;
	wardrobe.worn[slot] = null;
	return true;
}

/** Lit une garde-robe sauvegardée ; tout ce qui est inconnu ou invalide est ignoré. */
export function parseWardrobe(value: unknown): Wardrobe {
	const fresh = newWardrobe();
	const raw = value as Partial<Wardrobe> | undefined;
	if (!raw || typeof raw !== 'object') return fresh;
	const owned = Array.isArray(raw.owned) ? raw.owned.filter((id): id is string => typeof id === 'string' && !!CLOTHES_BY_ID[id]) : fresh.owned;
	// Tout ce qui est offert au départ reste possédé.
	for (const id of STARTER_CLOTHES) if (!owned.includes(id)) owned.push(id);
	const worn = { ...fresh.worn };
	if (raw.worn && typeof raw.worn === 'object') {
		for (const slot of ['head', 'body', 'neck'] as ClothingSlot[]) {
			const id = (raw.worn as Partial<Outfit>)[slot];
			if (id === null) worn[slot] = null;
			else if (typeof id === 'string' && CLOTHES_BY_ID[id]?.slot === slot && owned.includes(id)) worn[slot] = id;
		}
	}
	return { owned, worn };
}
