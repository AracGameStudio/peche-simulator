import { describe, expect, it } from 'vitest';
import { newGame, parseSave } from './save';
import { AQUARIUM_ROOMS, aquariumCount, canDonate, donatable, donate, roomSpecies } from './aquarium';
import { SHOPS, catalog, shopOffers } from './shops';
import { BOATS, RODS, ZONE_IDS } from './data';
import { buy } from './progression';
import { speciesIn } from './species';

const river = speciesIn('riviere');

describe('grand aquarium', () => {
	it('has one room per zone', () => {
		expect(AQUARIUM_ROOMS).toEqual([...ZONE_IDS]);
		for (const zone of AQUARIUM_ROOMS) expect(roomSpecies(newGame(), zone)).toHaveLength(20);
	});

	it('takes a fish from the inventory instead of selling it, once per species', () => {
		const state = newGame();
		const id = river[0].id;
		state.inventory = { [id]: 2 };
		const money = state.money;
		expect(donate(state, id, false, 123)).toBe(true);
		expect(state.inventory[id]).toBe(1);
		expect(state.money).toBe(money);
		expect(state.aquarium[id]).toEqual({ runic: false, at: 123 });
		// Déjà dans l'aquarium : on ne le donne pas deux fois.
		expect(canDonate(state, id, false)).toBe(false);
		expect(donate(state, id, false)).toBe(false);
		expect(state.inventory[id]).toBe(1);
		expect(roomSpecies(state, 'riviere').find((f) => f.species.id === id)?.donation).not.toBeNull();
		expect(aquariumCount(state)).toBe(1);
		expect(aquariumCount(state, 'lac')).toBe(0);
	});

	it('lets a runic fish replace the plain one, and lists what can be given', () => {
		const state = newGame();
		const [a, b] = [river[0].id, river[1].id];
		state.inventory = { [a]: 1, [b]: 1 };
		state.runicInventory = { [a]: 1 };
		donate(state, a, false);
		expect(donatable(state).map((g) => `${g.species.id}:${g.runic}`).sort()).toEqual([`${a}:true`, `${b}:false`].sort());
		expect(donate(state, a, true)).toBe(true);
		expect(state.aquarium[a].runic).toBe(true);
		expect(state.runicInventory).toEqual({});
		expect(canDonate(state, 'inconnu', false)).toBe(false);
	});

	it('is saved, and old saves start with an empty aquarium', () => {
		const state = newGame();
		state.aquarium = { [river[3].id]: { runic: true, at: 5 }, 'poisson:inconnu': { runic: false, at: 1 } };
		const back = parseSave(JSON.stringify(state));
		expect(back.aquarium).toEqual({ [river[3].id]: { runic: true, at: 5 } });
		expect(parseSave(JSON.stringify({ ...state, aquarium: undefined })).aquarium).toEqual({});
	});
});

describe('boutiques de la ville des castors', () => {
	it('splits the upgrades between the three shops, without forgetting any', () => {
		const sold = [...SHOPS.bateaux.offers, ...SHOPS.casino.offers, ...SHOPS.boutique.offers].sort();
		expect(sold).toEqual(['addDie', 'bait', 'boat', 'compass', 'rod', 'upgradeDie']);
		expect(shopOffers(newGame(), 'casino').map((o) => o.id)).toEqual(['upgradeDie', 'addDie']);
	});

	it('lists every boat and rod with what is owned and what comes next', () => {
		const state = newGame();
		const boats = catalog(state, 'bateaux')[0].items;
		expect(boats).toHaveLength(BOATS.length);
		expect(boats.map((b) => b.status)).toEqual(['owned', 'next', 'locked', 'locked', 'locked']);
		state.money = 1e9;
		buy(state, 'rod');
		const rods = catalog(state, 'boutique').find((s) => s.title === 'Cannes')!.items;
		expect(rods).toHaveLength(RODS.length);
		expect(rods.slice(0, 3).map((r) => r.status)).toEqual(['owned', 'owned', 'next']);
	});
});
